// NexLev y vidIQ: cada persona conecta su cuenta con el permiso oficial (OAuth con PKCE, alta automática de Umbra). NexLev suma
// candidatos a las búsquedas; vidIQ, que gasta créditos, solo analiza el canal que la persona elige (analisis.ts). El permiso se guarda cifrado en este PC (publisher/cofre.ts), solo se envía a su servicio y nunca a la
// interfaz ni a los registros. Cuánto destaca cada canal lo mide siempre Umbra, igual para todos.
import crypto from 'node:crypto';
import { PORT } from '../config.js';
import { db } from '../db.js';
import { abrirVentana, ordenDe } from '../motores/comun.js';
import { motorDe } from '../motores/index.js';
import { cifrar, descifrar } from '../publisher/cofre.js';
import { ahora } from '../util.js';
import { IDIOMAS_YT } from './idiomas.js';

db.exec('CREATE TABLE IF NOT EXISTS tendencias_fuentes (id TEXT PRIMARY KEY, estado TEXT NOT NULL, desde TEXT NOT NULL, permiso TEXT NOT NULL)');
// NexLev no dice cuántas consultas quedan: se cuentan aquí las que hace Umbra. «dia» es el de Londres (UTC), que es cuando se renuevan.
db.exec('CREATE TABLE IF NOT EXISTS tendencias_cuota (id TEXT PRIMARY KEY, dia TEXT NOT NULL, usadas INTEGER NOT NULL, plan TEXT NOT NULL)');

export interface Fuente {
  id: string; nombre: string; web: string; coste: string;
  emisor: string; mcp: string; permiso: string; token: string; alta: string; alcance: string;
  /** El servicio promete decir quién es al volver: si no lo dice, no vale. */
  firma: boolean;
  /** Únicas herramientas que usa Umbra; la primera tiene que existir para poder conectar. */
  herramientas: string[];
  /** Dirección para el conector de cada IA. */
  conector: Record<string, string>;
}
/** UMBRA_FUENTES: servicios simulados (pruebas). */
const FALSO = process.env.UMBRA_FUENTES;
const NL = FALSO ? `${FALSO}/nexlev` : 'https://prod.dashboard.nexlev.io', VQ = FALSO ? `${FALSO}/vidiq/mcp` : 'https://mcp.vidiq.com/mcp';
export const FUENTES: Fuente[] = [
  {
    id: 'nexlev', nombre: 'NexLev', web: 'https://www.nexlev.io/', coste: 'Suma canales a tus búsquedas. La cuenta gratis da 5 consultas al día y cada búsqueda gasta una',
    emisor: NL, mcp: `${NL}/api/mcp`, permiso: `${NL}/api/mcp/oauth/authorize`, token: `${NL}/api/mcp/oauth/token`, alta: `${NL}/api/mcp/oauth/register`,
    alcance: 'openid profile email', firma: false, herramientas: ['faceless_outliers_videos'],
    conector: { claude: `${NL}/api/claude-mcp`, chatgpt: `${NL}/api/codex-mcp` },
  },
  {
    id: 'vidiq', nombre: 'vidIQ', web: 'https://vidiq.com/', coste: 'Dice cuánto crece y cuánto ganaría el canal que elijas. La cuenta gratis da 150 créditos al mes y cada análisis gasta 10',
    emisor: VQ, mcp: VQ, permiso: `${VQ}/authorize`, token: `${VQ}/token`, alta: `${VQ}/register`,
    alcance: 'api', firma: true, herramientas: ['vidiq_channel_stats', 'vidiq_video_earnings_estimate', 'vidiq_balance'],
    conector: { claude: VQ, chatgpt: VQ },
  },
];
export function fuenteDe(id: string): Fuente {
  const f = FUENTES.find((x) => x.id === id);
  if (!f) throw new Error('No existe ese servicio');
  return f;
}

interface Cliente { id: string; secreto?: string }
interface Permiso { cliente: Cliente; acceso: string; hasta: number; refresco?: string }
interface Fila { id: string; estado: 'conectado' | 'caducado'; desde: string; permiso: string }
const fila = (id: string) => db.prepare('SELECT * FROM tendencias_fuentes WHERE id = ?').get(id) as Fila | undefined;
export const fuentes = () => FUENTES.map(({ id, nombre, web, coste }) => ({ id, nombre, web, coste, estado: fila(id)?.estado ?? null }));
export const conectadas = () => FUENTES.filter((f) => fila(f.id)?.estado === 'conectado');

/** No quedan consultas en la cuenta. */
export class Agotado extends Error {}
/** Hay que volver a conectar la cuenta. */
class SinPermiso extends Error {}

async function pedir(f: Fuente, url: string, init: RequestInit, corte?: AbortSignal, espera = 30_000): Promise<Response> {
  // Sin seguir redirecciones: el permiso no puede acabar en otra dirección.
  try { return await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.any([AbortSignal.timeout(espera), ...(corte ? [corte] : [])]) }); } catch { throw new Error(`No se pudo hablar con ${f.nombre}`); }
}

// ---- Conectar
const vuelta = () => `http://127.0.0.1:${PORT}/api/tendencias/fuentes/vuelta`;
const pendientes = new Map<string, { fuente: string; verificador: string; cliente: Cliente; hasta: number }>();
const altas = new Map<string, Cliente>();

/** Da de alta a Umbra en el servicio (una vez por arranque) y devuelve la página donde la persona da el permiso. */
export async function empezar(id: string): Promise<string> {
  const f = fuenteDe(id);
  let cliente = altas.get(id);
  if (!cliente) {
    const r = await pedir(f, f.alta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      client_name: 'Umbra Studio', redirect_uris: [vuelta()], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: f.alcance,
    }) });
    const d = await r.json().catch(() => ({})) as any;
    if (!r.ok || typeof d.client_id !== 'string') throw new Error(`${f.nombre} no ha aceptado a Umbra (${r.status}). Inténtalo más tarde`);
    cliente = { id: d.client_id, ...(typeof d.client_secret === 'string' ? { secreto: d.client_secret } : {}) };
    altas.set(id, cliente);
  }
  for (const [k, v] of pendientes) if (v.hasta < Date.now()) pendientes.delete(k);
  const state = crypto.randomBytes(32).toString('base64url'), verificador = crypto.randomBytes(48).toString('base64url');
  pendientes.set(state, { fuente: id, verificador, cliente, hasta: Date.now() + 15 * 60_000 });
  return `${f.permiso}?${new URLSearchParams({
    client_id: cliente.id, redirect_uri: vuelta(), response_type: 'code', scope: f.alcance, state, resource: f.mcp,
    code_challenge: crypto.createHash('sha256').update(verificador).digest('base64url'), code_challenge_method: 'S256',
  })}`;
}

async function pedirPase(f: Fuente, cliente: Cliente, campos: Record<string, string>, antes?: string): Promise<Permiso> {
  const r = await pedir(f, f.token, { method: 'POST', body: new URLSearchParams({ ...campos, client_id: cliente.id, ...(cliente.secreto ? { client_secret: cliente.secreto } : {}), resource: f.mcp }) });
  const d = await r.json().catch(() => ({})) as any;
  if (['invalid_grant', 'invalid_client'].includes(d?.error)) throw new SinPermiso(`Hay que volver a conectar ${f.nombre} en Ajustes`);
  if (!r.ok || typeof d.access_token !== 'string') throw new Error(`${f.nombre} no ha dado el permiso (${r.status})`);
  return { cliente, acceso: d.access_token, hasta: Date.now() + ((Number(d.expires_in) || 3600) - 60) * 1000, refresco: d.refresh_token ?? antes };
}

/** El servicio devuelve aquí a la persona. Comprueba que se puede usar, guarda el permiso y devuelve su nombre. */
export async function terminar(q: Record<string, string>): Promise<string> {
  const p = pendientes.get(q.state ?? '');
  pendientes.delete(q.state ?? ''); // cada intento vale una sola vez
  if (!p || p.hasta < Date.now()) throw new Error('Este intento ya no vale. Vuelve a Umbra y pulsa «Conectar» otra vez');
  const f = fuenteDe(p.fuente);
  if (q.iss ? q.iss !== f.emisor : f.firma) throw new Error(`La respuesta no viene de ${f.nombre}. Inténtalo otra vez`);
  if (q.error || !q.code) throw new Error(q.error === 'access_denied' ? `No se dio el permiso, así que ${f.nombre} no se conectó` : `${f.nombre} no completó la conexión. Inténtalo otra vez`);
  const permiso = await pedirPase(f, p.cliente, { grant_type: 'authorization_code', code: q.code, code_verifier: p.verificador, redirect_uri: vuelta() });
  await herramientaDe(await abrirSesion(f, permiso.acceso));
  db.prepare(`INSERT INTO tendencias_fuentes (id, estado, desde, permiso) VALUES (?, 'conectado', ?, ?)
    ON CONFLICT (id) DO UPDATE SET estado = 'conectado', desde = excluded.desde, permiso = excluded.permiso`).run(f.id, ahora(), await cifrar(JSON.stringify(permiso)));
  return f.nombre;
}

/** Olvida el permiso en este PC. Ninguno de los dos ofrece una dirección para retirarlo: eso se hace en su web. */
export function desconectar(id: string) { db.prepare('DELETE FROM tendencias_fuentes WHERE id = ?').run(fuenteDe(id).id); }

/** Añade el servicio como conector de la IA de la persona, con la orden oficial y en una ventana visible. */
export function ponerEnIA(id: string, ia: string) {
  const f = fuenteDe(id), url = f.conector[ia], m = motorDe(ia), p = m.programa();
  if (!url) throw new Error(`${m.nombre} todavía no se puede conectar con ${f.nombre} desde aquí`);
  if (!p) throw new Error(`${m.nombre} no está instalado`);
  const ordenes = ia === 'claude'
    ? [['mcp', 'add', '-s', 'user', '--transport', 'http', f.id, url], ['mcp', 'login', f.id]]
    : [['mcp', 'add', f.id, '--url', url]]; // Codex abre el permiso él solo al añadirlo
  abrirVentana(`conector-${f.id}-${ia}`, `Se conecta ${f.nombre} con ${m.nombre}. Se abrirá el navegador para que des el permiso.`, ordenes.map((o) => ordenDe(p, o)).join(process.platform === 'win32' ? '\r\n' : '\n'));
}

// ---- Usar
const renovando = new Map<string, Promise<string>>();
/** Pase vigente. El de renovar cambia en cada uso: nunca se piden dos a la vez. */
function acceso(f: Fuente): Promise<string> {
  const ya = renovando.get(f.id);
  if (ya) return ya;
  const p = (async () => {
    const x = fila(f.id);
    if (!x || x.estado !== 'conectado') throw new SinPermiso(`${f.nombre} no está conectado`);
    try {
      const g = JSON.parse(await descifrar(x.permiso).catch(() => { throw new SinPermiso(`Hay que volver a conectar ${f.nombre} en Ajustes`); })) as Permiso;
      if (g.hasta > Date.now()) return g.acceso;
      if (!g.refresco) throw new SinPermiso(`Hay que volver a conectar ${f.nombre} en Ajustes`);
      const n = await pedirPase(f, g.cliente, { grant_type: 'refresh_token', refresh_token: g.refresco }, g.refresco);
      db.prepare('UPDATE tendencias_fuentes SET permiso = ? WHERE id = ? AND permiso = ?').run(await cifrar(JSON.stringify(n)), f.id, x.permiso);
      return n.acceso;
    } catch (e) { if (e instanceof SinPermiso) caducar(f.id, x.permiso); throw e; }
  })().finally(() => renovando.delete(f.id));
  renovando.set(f.id, p);
  return p;
}
const caducar = (id: string, permiso: string) => { db.prepare("UPDATE tendencias_fuentes SET estado = 'caducado', desde = ? WHERE id = ? AND permiso = ?").run(ahora(), id, permiso); };

interface Herramienta { name: string; description?: string; inputSchema?: { properties?: Record<string, any>; required?: string[] } }
interface SesionMcp { f: Fuente; llamar: (metodo: string, params?: unknown) => Promise<any> }

/** Conversación con el servicio según el protocolo MCP: una petición cada vez, con respuesta en JSON o en eventos. */
async function abrirSesion(f: Fuente, pase: string, corte?: AbortSignal): Promise<SesionMcp> {
  let serie = 0, sesion = '', version = '';
  const mandar = (cuerpo: object) => pedir(f, f.mcp, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', ...cuerpo }), headers: {
    'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${pase}`,
    ...(sesion ? { 'mcp-session-id': sesion } : {}), ...(version ? { 'mcp-protocol-version': version } : {}),
  } }, corte, 90_000);
  const llamar = async (method: string, params: unknown = {}) => {
    const id = ++serie, r = await mandar({ id, method, params });
    if (r.status === 401) throw new SinPermiso(`Hay que volver a conectar ${f.nombre} en Ajustes`);
    if (r.status === 429) throw new Agotado(`${f.nombre}: has llegado al límite de tu plan`);
    if (!r.ok) throw new Error(`${f.nombre} respondió con un error (${r.status})`);
    sesion = r.headers.get('mcp-session-id') ?? sesion;
    const m = await respuestaDe(r, id).catch(() => null);
    if (!m) throw new Error(`${f.nombre} dio una respuesta que Umbra no entiende`);
    if (m.error) throw new Error(`${f.nombre}: ${String(m.error.message ?? 'error').slice(0, 200)}`);
    return m.result;
  };
  version = (await llamar('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'Umbra Studio', version: '1' } }))?.protocolVersion ?? '';
  await (await mandar({ method: 'notifications/initialized' })).body?.cancel();
  return { f, llamar };
}
async function respuestaDe(r: Response, id: number): Promise<any> {
  if (!r.headers.get('content-type')?.includes('text/event-stream')) return r.json();
  const lector = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  let resto = '';
  for (;;) {
    const { value, done } = await lector.read();
    resto += (value ?? '').replaceAll('\r', '') + (done ? '\n\n' : '');
    const trozos = resto.split('\n\n');
    resto = trozos.pop()!;
    for (const t of trozos) {
      const datos = t.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5)).join('\n').trim();
      const m = datos ? JSON.parse(datos) : null;
      if (m?.id === id) { void lector.cancel().catch(() => {}); return m; }
    }
    if (done) return null;
  }
}
async function herramientaDe(s: SesionMcp): Promise<Herramienta> {
  let cursor: string | undefined;
  for (let i = 0; i < 10; i++) {
    const d = await s.llamar('tools/list', cursor ? { cursor } : {});
    const h = (d?.tools ?? []).find((x: Herramienta) => x.name === s.f.herramientas[0]);
    if (h) return h;
    if (!(cursor = d?.nextCursor)) break;
  }
  throw new Error(`Tu cuenta de ${s.f.nombre} no ofrece lo que Umbra necesita`);
}

/** Rellena lo que la herramienta dice que acepta. Sus nombres pueden cambiar: se lee su propia descripción cada vez. */
export function argumentos(h: Herramienta, consulta: string, idiomas: string[], hoy = Date.now()): Record<string, unknown> {
  const props = h.inputSchema?.properties ?? {}, r: Record<string, unknown> = {};
  const llave = (...n: string[]) => Object.keys(props).find((k) => n.includes(k.toLowerCase().replaceAll('_', '')));
  const poner = (k: string | undefined, valor: (opciones: string[] | null, p: any) => unknown) => {
    if (!k) return;
    const p = props[k], sub = [p, ...(p.anyOf ?? []), ...(p.oneOf ?? [])], lista = sub.find((x) => x.type === 'array');
    const opciones = (lista?.items ?? sub.find((x) => x.enum))?.enum ?? null, v = valor(opciones, p);
    if (v !== undefined) r[k] = lista ? [v] : v;
  };
  poner(llave('query', 'keyword', 'keywords', 'search', 'searchquery', 'searchterm', 'topic', 'q'), () => consulta);
  const lenguas = llave('languages', 'language', 'lang');
  if (lenguas) {
    const p = props[lenguas], texto = JSON.stringify(p), op: string[] | null = p.items?.enum ?? p.enum ?? null;
    const l = idiomas.map((c) => ({ c, n: IDIOMAS_YT.find((i) => i.codigo === c)!.ingles })).map(({ c, n }) => (op ? op.find((o) => [c, n.toLowerCase()].includes(o.toLowerCase()))
      : /\biso\b|\bcodes?\b|["'`(]en["'`),]/i.test(texto) ? c : /lowercase|["'`\\]english/.test(texto) ? n.toLowerCase() : n)).filter((x) => x !== undefined);
    if (l.length) r[lenguas] = p.type === 'array' ? l : l[0];
  }
  poner(llave('videotype', 'contenttype', 'format', 'videoformat'), (op) => op?.find((o) => /^long/i.test(String(o))));
  poner(llave('minuploaddate', 'publishedafter'), () => new Date(hoy - 365 * 86400000).toISOString().slice(0, 10));
  poner(llave('limit', 'maxresults', 'count'), (_, p) => Math.min(idiomas.length > 1 ? 100 : 20, Number(p.maximum) || 20));
  poner(llave('excludeseenvideos'), () => false); // repetir una búsqueda debe dar lo mismo
  const falta = (h.inputSchema?.required ?? []).filter((k) => !(k in r) && props[k]?.default === undefined);
  if (falta.length) throw new Error(`pide datos que Umbra no conoce (${falta.join(', ').slice(0, 80)})`);
  return r;
}

export interface Hallazgo { id: string; titulo: string; vistas: number; canalId?: string; idioma?: string; /** Cuánto destaca, según el servicio. */ destaca?: number }
const VIDEO = /^[\w-]{11}$/, CANAL = /^UC[\w-]{22}$/;
/** Vídeos que hay en una respuesta, sea cual sea su forma: se reconocen por los identificadores de YouTube. */
export function hallazgos(result: any): Hallazgo[] {
  const r = new Map<string, Hallazgo>();
  const poner = (h: Hallazgo) => { const y = r.get(h.id); r.set(h.id, y ? { id: h.id, titulo: y.titulo || h.titulo, vistas: Math.max(y.vistas, h.vistas), canalId: y.canalId ?? h.canalId, idioma: y.idioma ?? h.idioma, destaca: y.destaca ?? h.destaca } : h); };
  const deEnlace = (s: string) => s.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1];
  const mirar = (x: any, canal?: string): void => {
    if (Array.isArray(x)) return x.forEach((y) => mirar(y, canal));
    if (!x || typeof x !== 'object') return;
    const pares = Object.entries(x), textos = pares.filter((p): p is [string, string] => typeof p[1] === 'string');
    const c = textos.find(([, v]) => CANAL.test(v))?.[1] ?? pares.map(([k, v]) => (/channel/i.test(k) && v && typeof v === 'object' ? Object.values(v).find((s): s is string => typeof s === 'string' && CANAL.test(s)) : undefined)).find(Boolean) ?? canal;
    const id = textos.find(([k, v]) => /^(id|(yt|youtube)?_?video_?id)$/i.test(k) && VIDEO.test(v))?.[1] ?? textos.map(([, v]) => (v.length < 200 ? deEnlace(v) : undefined)).find(Boolean);
    if (id) {
      const v = pares.find(([k, n]) => /^(video)?_?(views?|view_?count)$/i.test(k) && Number(n) > 0)?.[1];
      const l = textos.find(([k]) => /language$/i.test(k))?.[1].toLowerCase();
      poner({ id, idioma: IDIOMAS_YT.find((i) => l === i.codigo || l === i.ingles.toLowerCase())?.codigo, titulo: textos.find(([k]) => /^(video)?_?title$/i.test(k))?.[1] ?? '', vistas: Number(v) || 0, canalId: c, destaca: Number(pares.find(([k]) => /^(video)?_?(breakout|outlier)_?score$/i.test(k))?.[1]) || undefined });
    }
    pares.forEach(([, v]) => mirar(v, c));
  };
  if (result?.structuredContent) mirar(result.structuredContent);
  for (const t of result?.content ?? []) {
    if (typeof t?.text !== 'string') continue;
    let j: unknown;
    try { j = JSON.parse(t.text); } catch { /* es texto corrido */ }
    if (j && typeof j === 'object') mirar(j);
    else for (const m of t.text.matchAll(/(?:youtube\.com\/watch\?v=|youtu\.be\/|videoId\W{1,4})([\w-]{11})(?![\w-])/g)) poner({ id: m[1], titulo: '', vistas: 0 });
  }
  // Primero los que más destacan, sin que un vídeo casi sin vistas pase delante.
  const valor = (h: Hallazgo) => Math.log2(1 + Math.min(h.destaca ?? 1, 20)) * Math.log10(10 + h.vistas);
  return [...r.values()].sort((a, b) => valor(b) - valor(a));
}

/** Abre una conversación con el servicio y la usa. Si han retirado el permiso, lo anota para volver a conectar. */
export async function usar<T>(id: string, hacer: (pedir: (herramienta: string, args: Record<string, unknown>) => Promise<any>, s: SesionMcp) => Promise<T>, corte?: AbortSignal): Promise<T> {
  const f = fuenteDe(id), pase = await acceso(f), permiso = fila(id)?.permiso;
  try {
    const s = await abrirSesion(f, pase, corte);
    return await hacer(async (name, args) => {
      if (!f.herramientas.includes(name)) throw new Error('Umbra no usa esa herramienta');
      const d = await s.llamar('tools/call', { name, arguments: args });
      if (d?.isError) {
        const t = String(d.content?.[0]?.text ?? 'no pudo contestar').slice(0, 200);
        throw /rate.?limit|quota|limit reached|not enough|insufficient|out of credits/i.test(t) ? new Agotado(`${f.nombre}: has llegado al límite de tu plan`) : new Error(`${f.nombre}: ${t}`);
      }
      return d;
    }, s);
  } catch (e) {
    if (e instanceof SinPermiso && permiso) caducar(id, permiso);
    throw e;
  }
}

// ---- Consultas de NexLev
export const PLANES: Record<string, number> = { gratis: 5, lite: 150, pro: 300 };
const dia = (d = Date.now()) => new Date(d).toISOString().slice(0, 10);
const cuotaGuardada = () => db.prepare("SELECT dia, usadas, plan FROM tendencias_cuota WHERE id = 'nexlev'").get() as { dia: string; usadas: number; plan: string } | undefined;
const guardarCuota = (usadas: number, plan: string) => { db.prepare("INSERT INTO tendencias_cuota (id, dia, usadas, plan) VALUES ('nexlev', ?, ?, ?) ON CONFLICT (id) DO UPDATE SET dia = excluded.dia, usadas = excluded.usadas, plan = excluded.plan").run(dia(), usadas, plan); };
export function cuotaNexlev() {
  const c = cuotaGuardada(), plan = c?.plan ?? 'gratis', limite = PLANES[plan], usadas = c?.dia === dia() ? c.usadas : 0;
  return { plan, limite, quedan: Math.max(0, limite - usadas), vuelve: `${dia(Date.now() + 86400000)}T00:00:00.000Z` };
}
export function ponerPlan(plan: string) {
  if (!Object.hasOwn(PLANES, plan)) throw new Error('No existe ese plan');
  const c = cuotaGuardada();
  guardarCuota(c?.dia === dia() ? c.usadas : 0, plan);
}

/** Vídeos que destacan según NexLev, con una sola consulta para todos los idiomas. */
export async function videosNexlev(consulta: string, idiomas: string[], corte: AbortSignal): Promise<Hallazgo[]> {
  return usar('nexlev', async (pedir, s) => {
    const h = await herramientaDe(s), args = argumentos(h, consulta, idiomas), { limite, quedan, plan } = cuotaNexlev();
    guardarCuota(limite - quedan + 1, plan);
    try { return hallazgos(await pedir(h.name, args)); } catch (e) { if (e instanceof Agotado) guardarCuota(limite, plan); throw e; }
  }, corte);
}
