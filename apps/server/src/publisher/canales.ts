// Canales de YouTube conectados en este equipo, con el permiso oficial de Google (OAuth de escritorio: 127.0.0.1, PKCE y
// state). El permiso se guarda cifrado (cofre.ts) y no sale de aquí: ni a la interfaz, ni a la web, ni a los registros.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR, PORT } from '../config.js';
import { db } from '../db.js';
import { ahora } from '../util.js';
import { cifrar, descifrar } from './cofre.js';

db.exec(`CREATE TABLE IF NOT EXISTS canales (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL, usuario TEXT, color INTEGER NOT NULL,
  estado TEXT NOT NULL, desde TEXT NOT NULL, permiso TEXT NOT NULL
)`);
if (!db.prepare("SELECT 1 FROM pragma_table_info('canales') WHERE name = 'horario'").get()) db.exec("ALTER TABLE canales ADD COLUMN horario TEXT NOT NULL DEFAULT '[]'");

const ALCANCE = 'https://www.googleapis.com/auth/youtube.force-ssl';
/** UMBRA_GOOGLE: un Google simulado (pruebas). */
const FALSO = process.env.UMBRA_GOOGLE;
export const GOOGLE = {
  permiso: FALSO ? `${FALSO}/auth` : 'https://accounts.google.com/o/oauth2/v2/auth',
  token: `${FALSO ?? 'https://oauth2.googleapis.com'}/token`,
  revocar: `${FALSO ?? 'https://oauth2.googleapis.com'}/revoke`,
  api: `${FALSO ?? 'https://www.googleapis.com'}/youtube/v3`,
  subida: `${FALSO ?? 'https://www.googleapis.com'}/upload/youtube/v3`,
};
const VUELTA = `http://127.0.0.1:${PORT}/api/publisher/vuelta`;
const SEMANA = 7 * 86_400_000;

interface Fila { id: string; nombre: string; usuario: string | null; color: number; estado: 'conectado' | 'caducado'; desde: string; permiso: string }

/** Credencial de la aplicación de escritorio de Umbra en Google. */
function aplicacion(): { client_id: string; client_secret: string } {
  try {
    const { installed: i } = JSON.parse(fs.readFileSync(path.join(DATOS_DIR, 'youtube-app.json'), 'utf8'));
    if (i.client_id && i.client_secret) return i;
  } catch { /* falta o está rota */ }
  throw new Error('Publisher todavía no está preparado en este equipo');
}
/** La manda la web a los PC conectados que no la tienen. Nunca sustituye a una que ya funciona. */
export function guardarAplicacion(texto: string) {
  if (listo()) return;
  const i = JSON.parse(texto)?.installed;
  if (typeof i?.client_id !== 'string' || typeof i?.client_secret !== 'string' || !i.client_id || !i.client_secret) throw new Error('La credencial de YouTube que mandó la web no es válida');
  fs.writeFileSync(path.join(DATOS_DIR, 'youtube-app.json'), JSON.stringify({ installed: { client_id: i.client_id, client_secret: i.client_secret } }), { mode: 0o600 });
}
export const listo = () => { try { return !!aplicacion(); } catch { return false; } };

/** Horario fijo: a qué horas y días publica el canal. dias: 0 = lunes. formato: '' = largos y Shorts. Los huecos los calculan las pantallas. */
export interface Franja { hora: string; dias: number[]; formato: '' | 'largo' | 'short' }
export const canales = () => (db.prepare('SELECT id, nombre, usuario, color, estado, horario FROM canales ORDER BY rowid').all() as (Omit<Fila, 'permiso' | 'desde'> & { horario: string })[]).map((c) => ({ ...c, horario: JSON.parse(c.horario) as Franja[] }));
export function ponerHorario(id: string, q: unknown) {
  if (!Array.isArray(q) || q.length > 20) throw new Error('El horario no es válido');
  const horario = q.map((f): Franja => {
    const dias = [...new Set(Array.isArray(f?.dias) ? f.dias as unknown[] : [])].filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) < 7).sort();
    if (typeof f?.hora !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.hora) || !['', 'largo', 'short'].includes(f.formato)) throw new Error('El horario no es válido');
    if (!dias.length) throw new Error(`Elige los días de las ${f.hora}`);
    return { hora: f.hora, dias, formato: f.formato };
  }).sort((a, b) => a.hora.localeCompare(b.hora));
  for (const [i, a] of horario.entries()) for (const b of horario.slice(i + 1)) {
    if (a.hora === b.hora && (!a.formato || !b.formato || a.formato === b.formato) && a.dias.some((d) => b.dias.includes(d))) throw new Error(`Las ${a.hora} están repetidas el mismo día`);
  }
  if (!db.prepare('UPDATE canales SET horario = ? WHERE id = ?').run(JSON.stringify(horario), id).changes) throw new Error('Ese canal no está conectado');
}
const fila = (id: string) => db.prepare('SELECT * FROM canales WHERE id = ?').get(id) as Fila | undefined;

/** Error de Google por su código corto; la respuesta entera nunca se enseña ni se anota. */
export class ErrorGoogle extends Error {
  /** estado: el de HTTP; 0 = no hubo respuesta. */
  constructor(readonly codigo: string, readonly estado: number, mensaje: string) { super(mensaje); }
  static async de(r: Response) {
    const d = await r.json().catch(() => ({})) as any;
    const codigo = String((typeof d?.error === 'string' ? d.error : d?.error?.errors?.[0]?.reason) ?? r.status).slice(0, 60);
    return new ErrorGoogle(codigo, r.status, `Google respondió con un error (${codigo})`);
  }
}

export async function respuesta(url: string, init: RequestInit, espera = 60_000, corte?: AbortSignal): Promise<Response> {
  try { return await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.any([AbortSignal.timeout(espera), ...(corte ? [corte] : [])]) }); } catch { throw new ErrorGoogle('red', 0, 'No se pudo hablar con Google. Revisa la conexión a internet.'); }
}

export async function pedir(url: string, init: RequestInit, corte?: AbortSignal): Promise<any> {
  const r = await respuesta(url, init, 60_000, corte);
  if (!r.ok) throw await ErrorGoogle.de(r);
  return r.json().catch(() => ({}));
}
const formulario = (url: string, campos: Record<string, string>) => pedir(url, { method: 'POST', body: new URLSearchParams(campos) });

async function miCanal(acceso: string): Promise<{ id: string; nombre: string; usuario: string | null } | null> {
  const d = await pedir(`${GOOGLE.api}/channels?part=snippet&mine=true`, { headers: { authorization: `Bearer ${acceso}` } });
  const c = d.items?.[0];
  return c ? { id: c.id, nombre: c.snippet.title, usuario: c.snippet.customUrl ?? null } : null;
}

// ---- Conectar
const pendientes = new Map<string, { verificador: string; hasta: number }>();

/** Prepara una conexión y devuelve la página de Google donde la persona elige cuenta y canal. */
export function empezar(): string {
  const { client_id } = aplicacion();
  for (const [k, v] of pendientes) if (v.hasta < Date.now()) pendientes.delete(k);
  const state = crypto.randomBytes(32).toString('base64url'), verificador = crypto.randomBytes(48).toString('base64url');
  pendientes.set(state, { verificador, hasta: Date.now() + 15 * 60_000 });
  return `${GOOGLE.permiso}?${new URLSearchParams({
    client_id, redirect_uri: VUELTA, response_type: 'code', scope: ALCANCE, state, access_type: 'offline', prompt: 'select_account consent',
    code_challenge: crypto.createHash('sha256').update(verificador).digest('base64url'), code_challenge_method: 'S256',
  })}`;
}

/** Google devuelve aquí a la persona. Guarda el canal y devuelve su nombre. */
export async function terminar(q: Record<string, string>): Promise<string> {
  const p = pendientes.get(q.state ?? '');
  pendientes.delete(q.state ?? ''); // cada intento vale una sola vez
  if (!p || p.hasta < Date.now()) throw new Error('Este intento ya no vale. Vuelve a Umbra y pulsa «Conectar» otra vez');
  if (q.error || !q.code) throw new Error(q.error === 'access_denied' ? 'No se dio el permiso, así que no se conectó ningún canal' : 'Google no completó la conexión. Inténtalo otra vez');
  const { client_id, client_secret } = aplicacion();
  const t = await formulario(GOOGLE.token, { client_id, client_secret, code: q.code, code_verifier: p.verificador, grant_type: 'authorization_code', redirect_uri: VUELTA });
  if (!String(t.scope ?? '').split(' ').includes(ALCANCE) || !t.refresh_token) throw new Error('Falta el permiso de YouTube. Conéctalo otra vez y deja marcada su casilla');
  const c = await miCanal(t.access_token).catch((e) => { if (e instanceof ErrorGoogle && e.codigo === 'youtubeSignupRequired') return null; throw e; });
  if (!c) throw new Error('Esa cuenta no tiene ningún canal de YouTube. Créalo primero o elige otra');
  const usados = new Set(canales().map((x) => x.color));
  let color = 0;
  while (usados.has(color)) color++;
  db.prepare(`INSERT INTO canales (id, nombre, usuario, color, estado, desde, permiso) VALUES (?, ?, ?, ?, 'conectado', ?, ?)
    ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, usuario = excluded.usuario, estado = 'conectado', desde = excluded.desde, permiso = excluded.permiso`)
    .run(c.id, c.nombre, c.usuario, color, ahora(), await cifrar(t.refresh_token));
  accesos.set(c.id, { valor: t.access_token, hasta: Date.now() + (t.expires_in - 120) * 1000 });
  return c.nombre;
}

// ---- Usar
const accesos = new Map<string, { valor: string; hasta: number }>();
export const olvidarAcceso = (id: string) => { accesos.delete(id); };

function marcar(id: string, estado: Fila['estado']) {
  db.prepare('UPDATE canales SET estado = ?, desde = ? WHERE id = ? AND estado <> ?').run(estado, ahora(), id, estado);
  if (estado === 'caducado') accesos.delete(id);
}

/** Pase de una hora para llamar a YouTube en nombre del canal. Si el permiso ya no vale, lo marca para volver a conectarlo. */
export async function acceso(id: string): Promise<string> {
  const a = accesos.get(id);
  if (a && a.hasta > Date.now()) return a.valor;
  const f = fila(id);
  if (!f) throw new Error('Ese canal no está conectado');
  const { client_id, client_secret } = aplicacion();
  const caduca = (): never => { if (fila(id)?.permiso === f.permiso) marcar(id, 'caducado'); throw new Error(`Hay que volver a conectar «${f.nombre}»`); };
  const refresh_token = await descifrar(f.permiso).catch(caduca);
  const t = await formulario(GOOGLE.token, { client_id, client_secret, refresh_token, grant_type: 'refresh_token' })
    .catch((e) => { if (e instanceof ErrorGoogle && e.codigo === 'invalid_grant') return caduca(); throw e; });
  if (fila(id)?.permiso !== f.permiso) throw new Error('El canal cambió mientras se consultaba'); // desconectado o conectado de nuevo a la vez
  accesos.set(id, { valor: t.access_token, hasta: Date.now() + (t.expires_in - 120) * 1000 });
  marcar(id, 'conectado');
  return t.access_token;
}

let revisado = 0;
/** Una vez por hora, con la página abierta: comprueba los permisos, pone al día los nombres y olvida los canales que llevan una semana sin permiso. */
export async function revisar(cada = 3_600_000) {
  if (Date.now() - revisado < cada || !listo()) return;
  revisado = Date.now();
  db.prepare("DELETE FROM canales WHERE estado = 'caducado' AND desde < ?").run(new Date(Date.now() - SEMANA).toISOString());
  for (const { id } of canales()) {
    try {
      const c = await miCanal(await acceso(id));
      if (c?.id === id) db.prepare('UPDATE canales SET nombre = ?, usuario = ? WHERE id = ?').run(c.nombre, c.usuario, id);
    } catch { /* sin internet se queda como estaba; si caducó, ya quedó marcado */ }
  }
}

/** Retira el permiso en Google y borra lo guardado. Devuelve un aviso si Google no contestó. */
export async function desconectar(id: string): Promise<string | null> {
  const f = fila(id);
  if (!f) throw new Error('Ese canal no está conectado');
  const retirado = await descifrar(f.permiso).then((token) => formulario(GOOGLE.revocar, { token }))
    .then(() => true, (e) => e instanceof ErrorGoogle && e.codigo === 'invalid_token'); // ya estaba retirado
  db.prepare('DELETE FROM canales WHERE id = ?').run(id);
  accesos.delete(id);
  return retirado ? null : `«${f.nombre}» ya no está en Umbra, pero no se pudo avisar a Google. Quita el permiso de Umbra Studio en myaccount.google.com/permissions.`;
}

const escapar = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** Página corta que ve la persona al volver de Google. */
export const paginaVuelta = (mensaje: string, bien: boolean) => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Umbra Studio</title>
<style>body{box-sizing:border-box;margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;padding:24px;color-scheme:light dark;font:18px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif}h1{font-size:24px;color:${bien ? 'light-dark(#1f7a35,#5fd67c)' : 'light-dark(#8a5200,#ffc04d)'}}</style>
<h1>${bien ? '✔ ' : ''}${escapar(mensaje)}.</h1><p>Ya puedes cerrar esta pestaña y volver a Umbra.</p></html>`;
