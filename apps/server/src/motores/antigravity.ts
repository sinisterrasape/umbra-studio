import path from 'node:path';
import { buscarPrograma, CASA, detalleDe, estadoPorCodigo, LOCAL, ordenesPermitidas, permiteWeb } from './comun.js';
import type { Motor, OpcionesTurno } from './tipos.js';

/**
 * Permisos solo para esta ejecución (`--settings` no se guarda). En Windows, Antigravity exige que la regla describa la
 * línea entera: el resto de la orden admite solo caracteres normales, para que no se pueda encadenar otra detrás.
 */
export function permisosAntigravity(o: Pick<OpcionesTurno, 'herramientas' | 'carpetasExtra'>, windows = process.platform === 'win32') {
  const literal = (s: string) => s.replace(/[.*+?^$|\\[\]{}()]/g, '\\$&');
  return [
    ...(o.carpetasExtra ?? []).map((c) => `read_file(${c})`),
    ...(permiteWeb(o.herramientas) ? ['read_url(*)'] : []),
    ...ordenesPermitidas(o.herramientas).map(({ orden, resto }) => windows ? `command(regex:${literal(orden)}${resto ? `( [A-Za-z0-9_ .,:/\\\\="'-]*)?` : ''})` : `command(${orden})`),
  ];
}

export function argumentosAntigravity(o: Omit<OpcionesTurno, 'prompt' | 'cwd'>): string[] {
  return ['--input-format', 'stream-json', '--output-format', 'stream-json', '--mode', 'accept-edits',
    '--effort', ['xhigh', 'max'].includes(o.esfuerzo) ? 'high' : o.esfuerzo,
    '--settings', JSON.stringify({ permissions: { allow: permisosAntigravity(o) } }),
    ...(o.resume ? ['--conversation', o.resume] : [])];
}

/**
 * Antigravity, el programa oficial de Google, con la cuenta de Google del usuario. Se lanza sin modificar y por su modo
 * sin pantalla, que es lo que permiten sus condiciones. La sesión se consulta con `agy login --status`.
 */
export const antigravity: Motor = {
  id: 'antigravity', nombre: 'Google Antigravity', cuenta: 'Cuenta de Google', coste: 'Gratis, con una cuota semanal que Google no publica',
  aviso: 'Google usa lo que se escribe para mejorar sus productos y su personal puede leerlo. Se desactiva en los ajustes de Antigravity.',
  programa: () => buscarPrograma('antigravity', 'agy', [path.join(LOCAL, 'agy', 'bin'), path.join(CASA, '.local', 'bin')]),
  argumentos: argumentosAntigravity,
  entrada: (prompt) => `${JSON.stringify({ event: 'user', message: { content: prompt } })}\n`,
  lector: (l) => {
    const textos = new Map<number, string>(), vistos = new Set<number>();
    return (m) => {
      if (m.event === 'init') {
        l.res.sesionId = m.conversation_id;
        l.evento({ tipo: 'inicio', sesionId: m.conversation_id, modelo: m.init?.model });
      } else if (m.event === 'step_update') {
        const s = m.step_update ?? {};
        if (s.step_type === 'agent_response') {
          const t = (textos.get(s.step_index) ?? '') + (s.text_delta ?? '');
          textos.set(s.step_index, t);
          if (s.state === 'DONE') { textos.delete(s.step_index); if (t.trim()) l.evento({ tipo: 'texto', texto: t }); }
        } else if (s.step_type === 'tool' && s.tool_info?.parameters && !vistos.has(s.step_index)) {
          vistos.add(s.step_index);
          l.evento({ tipo: 'herramienta', nombre: s.tool_name ?? s.tool_info.name ?? '', detalle: detalleDe(s.tool_info.parameters) });
        }
        if (s.step_type === 'tool' && s.state === 'ERROR' && /denied permission|permission check failed/i.test(s.tool_info?.error?.message ?? '')) (l.res.negado ??= []).push(detalleDe(s.tool_info.parameters ?? {}));
      } else if (m.event === 'result') {
        const r = m.result ?? {};
        Object.assign(l.res, { sesionId: r.conversation_id || l.res.sesionId, duracionMs: Math.round((r.duration_seconds ?? 0) * 1000), turnos: r.num_turns, negadas: r.denied_actions?.length });
        const u = r.usage;
        if (u) l.res.uso = { nuevos: u.input_tokens ?? 0, releidos: u.cache_read_tokens ?? 0, salida: u.output_tokens ?? 0, pensado: u.thinking_tokens, acumulado: true };
        if (r.status === 'SUCCESS') { l.terminado = true; l.res.ok = true; l.res.texto = String(r.response ?? '').trim(); }
        else l.fallo(String(r.error || r.response || `Antigravity terminó con estado ${r.status}`));
      }
    };
  },
  limite: /quota|rate.?limit|usage limit|limit reached|resource.?exhausted|too many requests|\b429\b/i,
  sinSesion: /authentication required|not (logged|signed) in|sign in|unauthenticated|\b401\b/i,
  sesionPerdida: /conversation.*(not found|does not exist)|no conversation/i,
  estado: () => estadoPorCodigo(antigravity, ['login', '--status']),
  login: ['login'],
  instalar: { win32: 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://antigravity.google/cli/install.ps1 | iex"', darwin: 'curl -fsSL https://antigravity.google/cli/install.sh | bash' },
};
