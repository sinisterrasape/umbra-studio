import path from 'node:path';
import { buscarPrograma, CASA, consultar, detalleDe } from './comun.js';
import type { Motor, OpcionesTurno } from './tipos.js';

export function argumentosClaude(o: Omit<OpcionesTurno, 'prompt' | 'cwd'>): string[] {
  const a = ['-p', '--output-format', 'stream-json', '--verbose', '--model', o.modelo, '--effort', o.esfuerzo,
    '--permission-mode', 'acceptEdits',
    // Solo los ajustes del usuario: así el CLAUDE.md de la plataforma (carpeta padre de proyectos/) no entra en las fases.
    '--setting-sources', 'user'];
  if (o.herramientas?.length) a.push('--allowedTools', ...o.herramientas);
  if (o.carpetasExtra?.length) a.push('--add-dir', ...o.carpetasExtra);
  if (o.resume) a.push('--resume', o.resume);
  return a;
}

/** Claude Code (`claude -p`) con la suscripción del usuario. La sesión solo se consulta con `claude auth status`. */
export const claude: Motor = {
  id: 'claude', nombre: 'Claude', cuenta: 'Cuenta de Claude', coste: 'Suscripción de pago (Pro o superior)', mcp: true,
  programa: () => buscarPrograma('claude', 'claude', [path.join(CASA, '.local', 'bin')]),
  argumentos: argumentosClaude,
  lector: (l) => (m) => {
    if (m.type === 'system' && m.subtype === 'init') {
      l.res.sesionId = m.session_id;
      l.evento({ tipo: 'inicio', sesionId: m.session_id, modelo: m.model });
    } else if (m.type === 'assistant' && Array.isArray(m.message?.content)) {
      for (const b of m.message.content) {
        if (b.type === 'text' && b.text?.trim()) l.evento({ tipo: 'texto', texto: b.text });
        else if (b.type === 'tool_use') l.evento({ tipo: 'herramienta', nombre: b.name, detalle: detalleDe(b.input) });
      }
    } else if (m.type === 'result') {
      const texto = typeof m.result === 'string' ? m.result : '';
      Object.assign(l.res, { sesionId: m.session_id ?? l.res.sesionId, costeUsd: m.total_cost_usd, duracionMs: m.duration_ms, turnos: m.num_turns });
      if (m.is_error) l.fallo(`${texto} ${m.subtype ?? ''} ${m.terminal_reason ?? ''}`.trim(), m.api_error_status);
      else l.res.ok = true;
      l.res.texto = texto;
      l.terminado = true;
    }
  },
  limite: /usage limit|limit reached|hit your limit|rate.?limit|out of (extra )?usage|l[ií]mite de uso/i,
  sinSesion: /failed to authenticate|oauth|not logged in|please run \/login|invalid api key|authentication/i,
  sesionPerdida: /no conversation found|session.*not found/i,
  async estado() {
    const a = await consultar(claude, ['auth', 'status']);
    if (!a) return { instalado: false, sesion: false, detalle: 'Claude Code no está instalado' };
    try {
      const j = JSON.parse(a.salida);
      return j.loggedIn
        ? { instalado: true, sesion: true, metodo: j.authMethod, detalle: `Sesión iniciada (${j.authMethod})` }
        : { instalado: true, sesion: false, detalle: 'Sin sesión iniciada' };
    } catch {
      return { instalado: true, sesion: false, detalle: (a.salida || a.error).trim().slice(0, 300) || 'No se pudo leer el estado de la sesión' };
    }
  },
  login: ['auth', 'login', '--claudeai'],
  instalar: { win32: 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"', darwin: 'curl -fsSL https://claude.ai/install.sh | bash' },
};
