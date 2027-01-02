import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { leerClaves, ponerClave } from '../claves.js';
import { DATOS_DIR } from '../config.js';
import { buscarPrograma, detalleDe, ordenesPermitidas, permiteWeb } from './comun.js';
import type { Motor, OpcionesTurno } from './tipos.js';

/** Carpeta propia: Umbra no toca ni usa los ajustes de Gemini CLI que ya tenga el usuario. */
export const CASA_GEMINI = path.join(DATOS_DIR, 'gemini');
const API = () => (process.env.PLATAFORMA_GEMINI_URL ?? 'https://generativelanguage.googleapis.com').replace(/\/$/, '');

/** Reglas de permisos del estilo para Gemini CLI. Lo que no se permite aquí se rechaza: sin pantalla no hay a quién preguntar. */
export function politicaGemini(herramientas?: string[]): string {
  const regla = (campos: string) => `[[rule]]\n${campos}\ndecision = "allow"\npriority = 500\n`;
  const ordenes = ordenesPermitidas(herramientas).map((x) => x.orden);
  return [
    ...(permiteWeb(herramientas) ? [regla('toolName = ["google_web_search", "web_fetch"]')] : []),
    ...(ordenes.length ? [regla(`toolName = "run_shell_command"\ncommandPrefix = ${JSON.stringify(ordenes)}`)] : []),
  ].join('\n');
}

/** En la clave gratis, el modelo más nuevo se satura a menudo (error 503) y solo da 20 peticiones al día. */
const RESERVA = ['gemini-3-flash-preview', 'flash-lite'];

function escribirSiCambia(f: string, texto: string) {
  if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === texto) return;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, texto, 'utf8');
}

export function argumentosGemini(o: Omit<OpcionesTurno, 'prompt' | 'cwd'>): string[] {
  escribirSiCambia(path.join(CASA_GEMINI, '.gemini', 'settings.json'), JSON.stringify({ security: { auth: { selectedType: 'gemini-api-key' } }, privacy: { usageStatisticsEnabled: false } }, null, 2));
  const texto = politicaGemini(o.herramientas);
  const politica = path.join(CASA_GEMINI, 'politicas', `${createHash('sha1').update(texto).digest('hex').slice(0, 12)}.toml`);
  if (texto) escribirSiCambia(politica, texto);
  return ['--output-format', 'stream-json', '--approval-mode', 'auto_edit', '--skip-trust',
    // La clave gratis solo incluye los modelos Flash.
    '--model', o.reserva === undefined ? process.env.PLATAFORMA_GEMINI_MODELO ?? 'flash' : RESERVA[o.reserva],
    ...(texto ? ['--policy', politica] : []),
    ...(o.carpetasExtra ?? []).flatMap((c) => ['--include-directories', c]),
    ...(o.resume ? ['--resume', o.resume] : [])];
}

/** Comprueba la clave con una consulta que no gasta cuota y la guarda. Lanza con un mensaje para el usuario. */
export async function guardarClaveGemini(nueva: string) {
  const k = nueva.trim();
  if (!/^[\w.-]{20,200}$/.test(k)) throw new Error('Eso no parece una clave de Gemini: cópiala entera, sin espacios');
  const r = await fetch(`${API()}/v1beta/models?pageSize=1`, { headers: { 'x-goog-api-key': k }, signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r) throw new Error('No se pudo conectar con Google: revisa la conexión');
  if ([400, 401, 403].includes(r.status)) throw new Error('Google rechaza la clave: cópiala de nuevo en Google AI Studio');
  if (!r.ok) throw new Error(`Google respondió ${r.status}: inténtalo más tarde`);
  ponerClave('gemini', k);
}

/** Gemini CLI, el programa oficial de Google, con la clave gratis de Google AI Studio de cada usuario. */
export const gemini: Motor = {
  id: 'gemini', nombre: 'Gemini (clave gratis)', cuenta: 'Clave de Google AI Studio', coste: 'Gratis, pero con muy pocas peticiones al día y vídeos más sencillos',
  aviso: 'En la versión gratis, Google usa lo que se escribe para mejorar sus productos y su personal puede leerlo. Es para mayores de 18 años y, en Europa, sus condiciones piden la versión de pago. Si tu clave tiene la facturación activada, se cobra.',
  conClave: { url: 'https://aistudio.google.com/app/apikey' },
  programa: () => buscarPrograma('gemini', 'gemini', [path.join(process.env.APPDATA ?? '', 'npm')], '@google/gemini-cli/bundle/gemini.js'),
  argumentos: argumentosGemini,
  // Unos ajustes de Gemini CLI en la carpeta del vídeo podrían abrir programas: Umbra no los pone nunca.
  antes: (cwd) => fs.rmSync(path.join(cwd, '.gemini'), { recursive: true, force: true }),
  entorno: () => ({ GEMINI_API_KEY: leerClaves().gemini, GOOGLE_API_KEY: undefined, GOOGLE_GENAI_USE_VERTEXAI: undefined, GOOGLE_GENAI_USE_GCA: undefined, GEMINI_CLI_HOME: CASA_GEMINI }),
  lector: (l) => {
    let texto = '', error = '';
    const soltar = () => { if (texto.trim()) { l.res.texto = texto.trim(); l.evento({ tipo: 'texto', texto }); } texto = ''; };
    return (m) => {
      if (m.type === 'init') {
        l.res.sesionId = m.session_id;
        l.evento({ tipo: 'inicio', sesionId: m.session_id, modelo: m.model });
      } else if (m.type === 'message' && m.role === 'assistant') texto += m.content ?? '';
      else if (m.type === 'tool_use') { soltar(); l.evento({ tipo: 'herramienta', nombre: m.tool_name, detalle: detalleDe(m.parameters) }); }
      else if (m.type === 'error') { if (m.severity === 'error') error = String(m.message ?? ''); }
      else if (m.type === 'result') {
        soltar();
        l.res.duracionMs = m.stats?.duration_ms;
        const u = m.stats; // «input_tokens» ya incluye lo que vuelve a leer; el total trae además lo que piensa
        if (u?.input_tokens) l.res.uso = { nuevos: Math.max(0, u.input_tokens - (u.cached ?? 0)), releidos: u.cached ?? 0, salida: Math.max(u.output_tokens ?? 0, (u.total_tokens ?? 0) - u.input_tokens) };
        if (m.status === 'success') { l.terminado = true; l.res.ok = true; }
        else l.fallo(String(m.error?.message ?? '') || error || 'Gemini no pudo terminar');
      }
    };
  },
  limite: /quota|rate.?limit|resource.?exhausted|too many requests|\b429\b/i,
  sinSesion: /api key|auth method|unauthenticated|permission.?denied|\b40[13]\b/i,
  sesionPerdida: /invalid session identifier|no previous sessions|session.*not found/i,
  reserva: RESERVA,
  saturado: /quota on this model|high demand|unavailable|overloaded|fetch failed|\b503\b/i,
  espera: /retry in (?:(\d+)m)?([\d.]+)s/i,
  async estado() {
    if (!gemini.programa()) return { instalado: false, sesion: false, detalle: 'Gemini CLI no está instalado' };
    return leerClaves().gemini ? { instalado: true, sesion: true, metodo: 'clave propia', detalle: 'Clave guardada en este equipo' } : { instalado: true, sesion: false, detalle: 'Falta la clave' };
  },
  historial: (sesion) => ({ base: path.join(CASA_GEMINI, '.gemini', 'tmp'), parte: sesion.slice(0, 8) }),
  instalar: { win32: 'call npm install -g @google/gemini-cli', darwin: 'npm install -g @google/gemini-cli' },
};
