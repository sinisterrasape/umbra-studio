import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buscarPrograma, CASA, detalleDe, estadoPorCodigo, LOCAL, ordenesPermitidas, permiteWeb } from './comun.js';
import type { Motor, OpcionesTurno } from './tipos.js';

const ORDENES = fileURLToPath(new URL('./ordenes-mcp.mjs', import.meta.url));

/**
 * `codex exec` trabaja en una zona aislada: escribe solo en la carpeta de trabajo, lee el resto y no tiene red. No admite una
 * lista de comandos permitidos como Claude Code, así que las órdenes del estilo van por una herramienta propia (ordenes-mcp).
 * Sin la configuración personal del usuario: sus complementos (navegador, control del equipo…) no pintan nada aquí.
 */
export function argumentosCodex(o: Omit<OpcionesTurno, 'prompt' | 'cwd'>): string[] {
  const ordenes = ordenesPermitidas(o.herramientas), c = (clave: string, valor: unknown) => ['-c', `mcp_servers.umbra.${clave}=${JSON.stringify(valor)}`];
  return ['exec', '--json', '--skip-git-repo-check', '--ignore-user-config', '--sandbox', 'workspace-write', '-c', 'approval_policy="never"',
    // En Windows, sin elegir el tipo de zona aislada se queda en solo lectura.
    ...(process.platform === 'win32' ? ['-c', 'windows.sandbox="elevated"'] : []),
    '--effort', o.esfuerzo === 'max' ? 'xhigh' : o.esfuerzo,
    // Los conectores y programas de la cuenta (correo, navegador, control del equipo) no se ofrecen a los vídeos.
    ...['apps', 'browser_use', 'browser_use_external', 'computer_use'].flatMap((f) => ['-c', `features.${f}=false`]),
    '--web-search', permiteWeb(o.herramientas) ? 'live' : 'disabled',
    ...(ordenes.length ? [
      ...c('command', process.execPath), ...c('args', [ORDENES, Buffer.from(JSON.stringify(ordenes)).toString('base64')]),
      ...c('env_vars', ['PATH', 'LOCALAPPDATA', 'APPDATA', 'USERPROFILE', 'HOME', 'TEMP', 'TMPDIR', 'BLENDER', 'PYTHONSAFEPATH', 'NoDefaultCurrentDirectoryInExePath']),
      ...c('default_tools_approval_mode', 'approve'), ...c('tool_timeout_sec', 600),
    ] : []),
    ...(o.resume ? ['resume', o.resume] : []), '-'];
}

/** Codex, el programa oficial de OpenAI, con la cuenta de ChatGPT del usuario. La sesión se consulta con `codex login status`. */
export const chatgpt: Motor = {
  id: 'chatgpt', nombre: 'ChatGPT', cuenta: 'Cuenta de ChatGPT (Codex)', coste: 'Plus o superior; en el plan gratis puede no funcionar',
  programa: () => buscarPrograma('chatgpt', 'codex', [path.join(LOCAL, 'Programs', 'OpenAI', 'Codex', 'bin'), path.join(CASA, '.local', 'bin')], '@openai/codex/bin/codex.js'),
  argumentos: argumentosCodex,
  consola: (ordenes) => `Lee, busca y escribe archivos con normalidad, con tu consola (exec_command) y apply_patch. Solo estas órdenes van aparte, por la herramienta\n«ejecutar» de «umbra», porque tu consola no puede abrir Python ni el navegador: ${ordenes}.`,
  // Siempre la cuenta de ChatGPT: una clave de la API en el equipo cobraría aparte.
  entorno: () => ({ OPENAI_API_KEY: undefined, CODEX_API_KEY: undefined }),
  lector: (l) => {
    const t0 = Date.now();
    let error = '';
    return (m) => {
      const x = m.item ?? {};
      if (m.type === 'thread.started') {
        l.res.sesionId = m.thread_id;
        l.evento({ tipo: 'inicio', sesionId: m.thread_id });
      } else if (m.type === 'item.started' && x.type === 'command_execution') l.evento({ tipo: 'herramienta', nombre: 'Consola', detalle: detalleDe(x) });
      else if (m.type === 'item.completed') {
        if (x.type === 'agent_message' && x.text?.trim()) { l.res.texto = x.text; l.evento({ tipo: 'texto', texto: x.text }); }
        else if (x.type === 'file_change') for (const c of x.changes ?? []) l.evento({ tipo: 'herramienta', nombre: 'Escribir', detalle: String(c.path ?? '') });
        else if (x.type === 'mcp_tool_call' && x.server === 'umbra') l.evento({ tipo: 'herramienta', nombre: 'Consola', detalle: String(x.arguments?.orden ?? '') });
        else if (x.type === 'web_search') l.evento({ tipo: 'herramienta', nombre: 'Buscar', detalle: detalleDe(x) });
      } else if (m.type === 'turn.completed') { l.terminado = true; l.res.ok = true; l.res.duracionMs = Date.now() - t0;
        const u = m.usage; // «input_tokens» ya incluye lo que vuelve a leer
        if (u) l.res.uso = { nuevos: Math.max(0, (u.input_tokens ?? 0) - (u.cached_input_tokens ?? 0)), releidos: u.cached_input_tokens ?? 0, salida: u.output_tokens ?? 0, pensado: u.reasoning_output_tokens };
      }
      else if (m.type === 'error') error = String(m.message ?? '');
      else if (m.type === 'turn.failed') l.fallo(String(m.error?.message ?? error) || 'Codex no pudo terminar');
    };
  },
  limite: /usage limit|limit reached|hit your|rate.?limit|too many requests|\b429\b|quota/i,
  sinSesion: /not logged in|codex login|unauthorized|\b401\b|sign in again|refresh token|authentication/i,
  sesionPerdida: /no (rollout|session|thread|conversation).*found|(session|thread|conversation).*not found/i,
  estado: () => estadoPorCodigo(chatgpt, ['login', 'status']),
  historial: (sesion) => ({ base: path.join(process.env.CODEX_HOME ?? path.join(CASA, '.codex'), 'sessions'), parte: sesion }),
  login: ['login'],
  instalar: { win32: 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://chatgpt.com/codex/install.ps1 | iex"', darwin: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh' },
};
