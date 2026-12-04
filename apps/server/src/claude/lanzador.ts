import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { CLAUDE_BIN, CLAUDE_FAKE } from '../config.js';

export type Modelo = 'opus' | 'sonnet' | 'haiku' | string;
export type Esfuerzo = 'low' | 'medium' | 'high' | 'xhigh' | 'max' | string;

export interface OpcionesClaude {
  cwd: string;
  prompt: string;
  modelo: Modelo;
  esfuerzo: Esfuerzo;
  /** Sesión previa de la misma fase (correcciones del usuario). */
  resume?: string;
  herramientas?: string[];
  carpetasExtra?: string[];
  /** Fichero donde se guarda el stream-json completo. */
  logFile?: string;
  onEvento?: (ev: EventoClaude) => void;
}

/** Evento simplificado para la interfaz (chat de progreso). */
export type EventoClaude =
  | { tipo: 'inicio'; sesionId: string; modelo?: string }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'herramienta'; nombre: string; detalle: string }
  | { tipo: 'aviso'; texto: string };

export interface ResultadoClaude {
  ok: boolean;
  sesionId?: string;
  texto: string;
  /** Se alcanzó el límite de uso de la suscripción: la fase queda en pausa para reintentar. */
  limite: boolean;
  /** Falta iniciar sesión en Claude Code. */
  sinSesion: boolean;
  cancelado: boolean;
  costeUsd?: number;
  duracionMs?: number;
  turnos?: number;
}

const RE_LIMITE = /usage limit|limit reached|hit your limit|rate.?limit|out of (extra )?usage|l[ií]mite de uso/i;
const RE_SESION = /failed to authenticate|oauth|not logged in|please run \/login|invalid api key|authentication/i;

export function argumentosClaude(o: Omit<OpcionesClaude, 'prompt' | 'cwd'>): string[] {
  const a = ['-p', '--output-format', 'stream-json', '--verbose', '--model', o.modelo, '--effort', o.esfuerzo,
    '--permission-mode', 'acceptEdits',
    // Solo los ajustes del usuario: así el CLAUDE.md de la plataforma (carpeta padre de proyectos/) no entra en las fases.
    '--setting-sources', 'user'];
  if (o.herramientas?.length) a.push('--allowedTools', ...o.herramientas);
  if (o.carpetasExtra?.length) a.push('--add-dir', ...o.carpetasExtra);
  if (o.resume) a.push('--resume', o.resume);
  return a;
}

/** Resumen corto de la entrada de una herramienta para mostrarlo en el chat. */
function detalleHerramienta(input: Record<string, unknown> | undefined): string {
  if (!input) return '';
  const v = input.file_path ?? input.command ?? input.pattern ?? input.path ?? input.description ?? input.url ?? '';
  return String(v).slice(0, 200);
}

/**
 * Lanza `claude -p` (el CLI oficial, con la sesión del usuario) y traduce su stream-json.
 * La instrucción va por stdin para evitar los límites y comillas de la línea de órdenes de Windows.
 */
export function lanzarClaude(o: OpcionesClaude): { proceso: ChildProcess; resultado: Promise<ResultadoClaude> } {
  const args = argumentosClaude(o);
  const [cmd, cmdArgs] = CLAUDE_FAKE ? [process.execPath, [CLAUDE_FAKE, ...args]] : [CLAUDE_BIN, args];
  const log = o.logFile ? fs.createWriteStream(o.logFile, { flags: 'a' }) : null;
  log?.write(`\n### ${new Date().toISOString()} claude ${args.join(' ')}\n`);
  const proceso = spawn(cmd, cmdArgs, { cwd: o.cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  const res: ResultadoClaude = { ok: false, texto: '', limite: false, sinSesion: false, cancelado: false };
  let resto = '';
  let stderr = '';
  let vioResultado = false;

  const procesarLinea = (linea: string) => {
    if (!linea.trim()) return;
    log?.write(linea + '\n');
    let m: any;
    try { m = JSON.parse(linea); } catch { return; }
    if (m.type === 'system' && m.subtype === 'init') {
      res.sesionId = m.session_id;
      o.onEvento?.({ tipo: 'inicio', sesionId: m.session_id, modelo: m.model });
    } else if (m.type === 'assistant' && Array.isArray(m.message?.content)) {
      for (const b of m.message.content) {
        if (b.type === 'text' && b.text?.trim()) o.onEvento?.({ tipo: 'texto', texto: b.text });
        else if (b.type === 'tool_use') o.onEvento?.({ tipo: 'herramienta', nombre: b.name, detalle: detalleHerramienta(b.input) });
      }
    } else if (m.type === 'result') {
      vioResultado = true;
      res.sesionId = m.session_id ?? res.sesionId;
      res.texto = typeof m.result === 'string' ? m.result : '';
      res.costeUsd = m.total_cost_usd;
      res.duracionMs = m.duration_ms;
      res.turnos = m.num_turns;
      res.ok = !m.is_error;
      if (m.is_error) {
        const t = `${res.texto} ${m.subtype ?? ''} ${m.terminal_reason ?? ''}`;
        res.limite = m.api_error_status === 429 || RE_LIMITE.test(t);
        res.sinSesion = !res.limite && (m.api_error_status === 401 || RE_SESION.test(t));
      }
    }
  };

  proceso.stdout!.setEncoding('utf8');
  proceso.stdout!.on('data', (d: string) => {
    resto += d;
    const lineas = resto.split(/\r?\n/);
    resto = lineas.pop() ?? '';
    lineas.forEach(procesarLinea);
  });
  proceso.stderr!.setEncoding('utf8');
  proceso.stderr!.on('data', (d: string) => { stderr += d; log?.write(`[stderr] ${d}`); });
  proceso.stdin!.on('error', () => { /* el proceso pudo cerrar antes de leer */ });
  proceso.stdin!.end(o.prompt, 'utf8');

  const resultado = new Promise<ResultadoClaude>((resolve) => {
    const fin = (codigo: number | null, err?: Error) => {
      procesarLinea(resto);
      if (err) res.texto = `No se pudo lanzar Claude Code: ${err.message}`;
      else if (!vioResultado) {
        res.cancelado = proceso.killed;
        const t = stderr.trim();
        res.texto = res.cancelado ? 'Cancelado por el usuario.' : (t || `claude terminó con código ${codigo} sin resultado`);
        res.limite = RE_LIMITE.test(t);
        res.sinSesion = !res.limite && RE_SESION.test(t);
      }
      log?.end();
      resolve(res);
    };
    proceso.on('error', (e) => fin(null, e));
    proceso.on('close', (c) => fin(c));
  });
  return { proceso, resultado };
}
