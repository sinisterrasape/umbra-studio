import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';
import { CERRADA, parado, vigilar } from '../programas.js';
import { ejecutar } from '../util.js';
import type { Lectura, Motor, OpcionesTurno, Programa, ResultadoIA, SesionIA } from './tipos.js';

const WIN = process.platform === 'win32';
export const CASA = os.homedir();
export const LOCAL = process.env.LOCALAPPDATA ?? path.join(CASA, 'AppData', 'Local');

/**
 * Busca un programa en el PATH y en las carpetas donde lo deja su instalador: recién instalado, Umbra todavía no ve el
 * PATH nuevo. En Windows, los de npm son un .cmd que no se puede lanzar sin consola: se abre su archivo con Node.
 */
export function buscarPrograma(id: string, nombre: string, carpetas: string[], npm?: string): Programa | null {
  const falso = process.env[`PLATAFORMA_${id.toUpperCase()}_FAKE`];
  if (falso) return { cmd: process.execPath, previos: [falso] };
  // En las pruebas con simuladores, nunca pasar a un programa real: gastaría la cuenta de alguien.
  if (Object.keys(process.env).some((k) => /^PLATAFORMA_\w+_FAKE$/.test(k))) return null;
  const fijo = process.env[`PLATAFORMA_${id.toUpperCase()}_BIN`];
  if (fijo) return { cmd: fijo, previos: [] };
  for (const d of [...(process.env.PATH ?? '').split(path.delimiter), ...carpetas].filter(Boolean)) {
    const f = path.join(d, WIN ? `${nombre}.exe` : nombre);
    if (fs.existsSync(f)) return { cmd: f, previos: [] };
    const js = npm && WIN && fs.existsSync(path.join(d, `${nombre}.cmd`)) ? path.join(d, 'node_modules', npm) : '';
    if (js && fs.existsSync(js)) return { cmd: process.execPath, previos: [js] };
  }
  return null;
}

/** Ejecuta una orden corta del programa del motor (versión, estado de la sesión). */
export async function consultar(m: Pick<Motor, 'programa' | 'entorno'>, args: string[]) {
  const p = m.programa();
  return p ? ejecutar(p.cmd, [...p.previos, ...args], { timeoutMs: 20000, env: { ...process.env, ...m.entorno?.() } }) : null;
}

/** Estado de una sesión que el programa responde con su código de salida (0 = conectado). */
export async function estadoPorCodigo(m: Pick<Motor, 'programa' | 'entorno' | 'nombre'>, args: string[]): Promise<SesionIA> {
  const r = await consultar(m, args);
  if (!r) return { instalado: false, sesion: false, detalle: `${m.nombre} no está instalado` };
  return r.codigo === 0 ? { instalado: true, sesion: true, detalle: 'Sesión iniciada' } : { instalado: true, sesion: false, detalle: 'Sin sesión iniciada' };
}

/** Órdenes de consola que permite el estilo: «Bash(npm run *)» → { orden: 'npm run', resto: true }. */
export function ordenesPermitidas(herramientas: string[] = []) {
  return herramientas.flatMap((h) => {
    const m = h.match(/^Bash\((.+?)( \*)?\)$/);
    return m ? [{ orden: m[1], resto: !!m[2] }] : [];
  });
}
export const permiteWeb = (h: string[] = []) => h.includes('WebSearch') || h.includes('WebFetch');

/** Resumen corto de lo que hace una herramienta, para el chat. */
export function detalleDe(x: unknown): string {
  if (!x || typeof x !== 'object') return '';
  const v = x as Record<string, unknown>;
  const claves = ['file_path', 'command', 'CommandLine', 'TargetFile', 'AbsolutePath', 'pattern', 'path', 'dir_path', 'query', 'description', 'url', 'prompt'];
  return String(claves.map((k) => v[k]).find((s) => typeof s === 'string') ?? Object.values(v).find((s) => typeof s === 'string') ?? '').slice(0, 200);
}

/**
 * Lanza un turno del motor y traduce su salida. La instrucción va por stdin para evitar los límites y comillas de la
 * línea de órdenes de Windows.
 */
export function lanzarTurno(motor: Motor, o: OpcionesTurno): { proceso: ChildProcess | null; resultado: Promise<ResultadoIA> } {
  const res: ResultadoIA = { ok: false, texto: '', limite: false, sinSesion: false, cancelado: false };
  if (parado()) return { proceso: null, resultado: Promise.resolve({ ...res, cancelado: true, texto: CERRADA }) };
  const programa = motor.programa();
  if (!programa) return { proceso: null, resultado: Promise.resolve({ ...res, sinSesion: true, texto: `${motor.nombre} no está instalado` }) };
  const args = motor.argumentos(o);
  const log = o.logFile ? fs.createWriteStream(o.logFile, { flags: 'a' }) : null;
  log?.write(`\n### ${new Date().toISOString()} ${motor.id} ${args.join(' ')}\n`);
  motor.antes?.(o.cwd);
  // Los estilos que solo usan el motor de Umbra: Python no carga módulos que aparezcan en la carpeta del vídeo.
  const seguro = o.herramientas?.some((h) => h.startsWith('Bash(python motor/motor.py')) ? { PYTHONSAFEPATH: '1' } : {};
  const proceso = spawn(programa.cmd, [...programa.previos, ...args], { cwd: o.cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', ...seguro, ...motor.entorno?.() } });
  vigilar(proceso);
  let resto = '', stderr = '';
  const lectura: Lectura = {
    res, terminado: false,
    evento: (ev) => o.onEvento?.(ev),
    fallo: (texto, estado) => {
      lectura.terminado = true;
      res.ok = false;
      if (texto) res.texto = texto;
      res.limite = estado === 429 || motor.limite.test(texto);
      res.sinSesion = !res.limite && (estado === 401 || motor.sinSesion.test(texto));
    },
  };
  const leer = motor.lector(lectura);
  const procesarLinea = (linea: string) => {
    if (!linea.trim()) return;
    log?.write(linea + '\n');
    let m: unknown;
    try { m = JSON.parse(linea); } catch { return; }
    if (m && typeof m === 'object') leer(m);
  };
  proceso.stdout!.setEncoding('utf8');
  proceso.stdout!.on('data', (d: string) => {
    resto += d;
    const lineas = resto.split(/\r?\n/);
    resto = lineas.pop() ?? '';
    lineas.forEach(procesarLinea);
  });
  proceso.stderr!.setEncoding('utf8');
  proceso.stderr!.on('data', (d: string) => { stderr = (stderr + d).slice(-20000); log?.write(`[stderr] ${d}`); });
  proceso.stdin!.on('error', () => { /* el proceso pudo cerrar antes de leer */ });
  proceso.stdin!.end(motor.entrada ? motor.entrada(o.prompt) : o.prompt, 'utf8');

  const resultado = new Promise<ResultadoIA>((resolve) => {
    const fin = (codigo: number | null, err?: Error) => {
      procesarLinea(resto);
      if (err) res.texto = `No se pudo lanzar ${motor.nombre}: ${err.message}`;
      else if (!lectura.terminado) {
        res.cancelado = proceso.killed || parado();
        if (res.cancelado) res.texto = 'Cancelado por el usuario.';
        else lectura.fallo(stderr.trim().slice(-1500) || `${motor.nombre} terminó con código ${codigo} sin resultado`);
      }
      log?.end();
      resolve(res);
    };
    proceso.on('error', (e) => fin(null, e));
    proceso.on('close', (c) => fin(c));
  });
  return { proceso, resultado };
}

const ultimas = new Map<string, number>();

/** Abre una ventana de terminal visible con una orden oficial (iniciar sesión o instalar). Umbra no ve lo que se escribe en ella. */
export function abrirVentana(nombre: string, aviso: string, orden: string): void {
  if (Date.now() - (ultimas.get(nombre) ?? 0) < 5000) return; // evita abrir varias ventanas por doble clic
  ultimas.set(nombre, Date.now());
  const f = path.join(DATOS_DIR, `${nombre}.${WIN ? 'cmd' : 'command'}`);
  if (WIN) {
    fs.writeFileSync(f, ['@echo off', 'chcp 65001 >nul', `echo ${aviso}`, 'echo.', orden, 'echo.', 'echo Ya puedes cerrar esta ventana y volver a Umbra.', 'pause', 'exit', ''].join('\r\n'), 'utf8');
    spawn('cmd.exe', ['/d', '/c', 'start', '"Umbra Studio"', `"${f}"`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref();
    return;
  }
  // Un .command se abre en Terminal sin pedir permiso para controlarla. La ventana nueva no hereda el PATH.
  const texto = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;
  fs.writeFileSync(f, `#!/bin/bash\nexport PATH=${texto(process.env.PATH ?? '')}\nclear\necho ${texto(aviso)}\necho\n${orden}\necho\necho 'Ya puedes cerrar esta ventana y volver a Umbra.'\n`, { mode: 0o755 });
  spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [f], { detached: true, stdio: 'ignore' }).unref();
}
export function ordenDe(p: Programa, args: string[]): string {
  const c = (s: string) => (/^[\w./:\\-]+$/.test(s) ? s : WIN ? `"${s}"` : `'${s.replaceAll("'", `'\\''`)}'`);
  return `${WIN ? 'call ' : ''}${[p.cmd, ...p.previos, ...args].map(c).join(' ')}`;
}
