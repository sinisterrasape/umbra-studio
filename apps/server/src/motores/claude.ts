import path from 'node:path';
import { DATOS_DIR, ESTILOS_DIR, ROOT } from '../config.js';
import { buscarPrograma, CASA, consultar, detalleDe } from './comun.js';
import type { Motor, OpcionesTurno } from './tipos.js';

/** Herramientas propias de Claude Code que nombran los permisos: «Bash(npm run *)» → Bash. Con leer van buscar por nombre y por texto. */
export function integradas(herramientas: string[]): string[] {
  const n = herramientas.filter((h) => !h.startsWith('mcp__')).map((h) => h.replace(/\(.*$/s, ''));
  return [...new Set([...n, ...(n.includes('Read') ? ['Glob', 'Grep'] : [])])];
}

/** Una ruta como la escriben los permisos de Claude Code: «//c/Users/…» o «//Users/…». */
const regla = (r: string) => `/${r.replace(/^([A-Za-z]):/, (_, d: string) => `/${d.toLowerCase()}`).replaceAll('\\', '/')}`;
/** Lo que ningún trabajo necesita: cambiar Umbra o sus estilos, y abrir claves. Manda sobre los permisos del estilo. */
export function prohibidoClaude(intocables: string[] = []): string[] {
  const claves = [...['claves.json', 'nube.json', 'youtube-app.json', 'publisher.llave', 'plataforma.db*'].map((f) => path.join(DATOS_DIR, f)), ...['.ssh/**', '.claude/.credentials.json', '.codex/auth.json'].map((f) => path.join(CASA, f))];
  const suyo = [...[ESTILOS_DIR, ...['apps', 'scripts', 'node_modules', '.git'].map((d) => path.join(ROOT, d)), ...['skills', 'motores', 'gemini', 'typst'].map((d) => path.join(DATOS_DIR, d)), ...intocables].map((d) => path.join(d, '**')), ...claves];
  return [...claves.map((r) => `Read(${regla(r)})`), ...suyo.map((r) => `Edit(${regla(r)})`)];
}

export function argumentosClaude(o: Omit<OpcionesTurno, 'prompt' | 'cwd'>): string[] {
  const a = ['-p', '--output-format', 'stream-json', '--verbose', '--model', o.modelo, '--effort', o.esfuerzo,
    '--permission-mode', 'acceptEdits',
    // Solo los ajustes del usuario: así el CLAUDE.md de la plataforma (carpeta padre de proyectos/) no entra en las fases.
    '--setting-sources', 'user'];
  // Solo lo que usa el paso: las skills, complementos y conectores de la persona se releerían en cada llamada.
  a.push('--disable-slash-commands');
  if (o.herramientas) a.push('--tools', integradas(o.herramientas).join(','));
  // Un estilo que pide un conector suyo (Animatomía, Blender) los carga todos: Claude no deja elegir uno sin leer su configuración.
  if (!o.herramientas?.some((h) => h.startsWith('mcp__'))) a.push('--strict-mcp-config');
  if (o.herramientas?.length) a.push('--allowedTools', ...o.herramientas);
  if (o.herramientas?.length) a.push('--disallowedTools', ...prohibidoClaude(o.intocables));
  if (o.carpetasExtra?.length) a.push('--add-dir', ...o.carpetasExtra);
  if (o.resume) a.push('--resume', o.resume);
  return a;
}

const leido = (u: any) => (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
const sumar = (us: any[]) => us.reduce((s, u) => ({
  nuevos: s.nuevos + (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), releidos: s.releidos + (u.cache_read_input_tokens ?? 0),
  salida: s.salida + (u.output_tokens ?? 0), pensado: s.pensado + (u.output_tokens_details?.thinking_tokens ?? 0),
}), { nuevos: 0, releidos: 0, salida: 0, pensado: 0 });

/** Claude Code (`claude -p`) con la suscripción del usuario. La sesión solo se consulta con `claude auth status`. */
export const claude: Motor = {
  id: 'claude', nombre: 'Claude', cuenta: 'Cuenta de Claude', coste: 'Suscripción de pago (Pro o superior)', mcp: true,
  programa: () => buscarPrograma('claude', 'claude', [path.join(CASA, '.local', 'bin')]),
  argumentos: argumentosClaude,
  // Sus notas de otros trabajos tampoco entran en el vídeo.
  entorno: () => ({ CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' }),
  lector: (l) => { const cuenta = new Map<string, any>(); return (m) => {
    if (m.type === 'system' && m.subtype === 'init') {
      l.res.sesionId = m.session_id;
      l.evento({ tipo: 'inicio', sesionId: m.session_id, modelo: m.model });
    } else if (m.type === 'assistant' && Array.isArray(m.message?.content)) {
      // Suma por llamada, por si el turno se corta antes del resultado. La primera dice cuánto trae ya cargado.
      if (m.message.usage && leido(m.message.usage) && m.message.id && !m.parent_tool_use_id) { cuenta.set(m.message.id, m.message.usage); l.res.uso = { ...sumar([...cuenta.values()]), arranque: leido([...cuenta.values()][0]), llamadas: cuenta.size, parcial: true }; }
      for (const b of m.message.content) {
        if (b.type === 'text' && b.text?.trim()) l.evento({ tipo: 'texto', texto: b.text });
        else if (b.type === 'tool_use') l.evento({ tipo: 'herramienta', nombre: b.name, detalle: detalleDe(b.input) });
      }
    } else if (m.type === 'result') {
      const texto = typeof m.result === 'string' ? m.result : '';
      Object.assign(l.res, { sesionId: m.session_id ?? l.res.sesionId, costeUsd: m.total_cost_usd, duracionMs: m.duration_ms, turnos: m.num_turns, negadas: m.permission_denials?.length });
      const u = m.usage && sumar([m.usage]);
      if (u && (u.nuevos || u.releidos || u.salida)) l.res.uso = { ...l.res.uso, ...u, parcial: undefined };
      if (m.is_error) l.fallo(`${texto} ${m.subtype ?? ''} ${m.terminal_reason ?? ''}`.trim(), m.api_error_status);
      else l.res.ok = true;
      l.res.texto = texto;
      l.terminado = true;
    }
  }; },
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
