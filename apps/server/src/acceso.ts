// El permiso para usar Umbra. La web lo firma en cada vuelta (apps/nube/src/permiso.ts) solo si el administrador aceptó a esta
// persona; aquí se comprueba la firma. Sin permiso, Umbra se cierra y se para todo. Dura unos días, para trabajar sin internet.
import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify, type KeyObject } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import publica from './permiso-clave.json' with { type: 'json' };
import { DATOS_DIR, PORT } from './config.js';
import { parado, pararTodo, seguirTodo } from './programas.js';

export type EstadoAcceso = 'abierta' | 'entrar' | 'comprobando' | 'bloqueada' | 'caducada';
interface Permiso { correo: string; equipo: string; dado: number; hasta: number }
/** «desfase»: cuánto va mal el reloj de este equipo. «ultimo»: la hora más alta vista, para que atrasar el reloj no alargue el permiso. */
interface Guardado { permiso?: string; desfase?: number; ultimo?: number; negado?: 'bloqueado' | 'sin_equipo'; correo?: string }

const ARCHIVO = path.join(DATOS_DIR, 'permiso.json'), HORA = 36e5;
export const WEB_URL = process.env.UMBRA_WEB ?? 'https://umbra-studio.shadowyield.workers.dev';
const claveDe = (x: string | null): KeyObject | null => (x ? createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' }) : null);
let clave = claveDe((publica as { x: string | null }).x);
/** Solo para las pruebas: otra clave, o ninguna (Umbra abierta). */
export function usarClave(x: string | null) { clave = claveDe(x); }

let exige = false, guardado: Guardado = {}, permiso: Permiso | null = null, equipo: string | null = null;
let codigo = '', fallo = '';

export const exigido = () => exige;

function leerPermiso(texto: string | undefined): Permiso | null {
  const [datos, firma, mas] = (texto ?? '').split('.');
  if (!clave || !datos || !firma || mas !== undefined) return null;
  try {
    const d = Buffer.from(datos, 'base64url');
    if (!verify(null, d, clave, Buffer.from(firma, 'base64url'))) return null;
    const p = JSON.parse(d.toString('utf8')) as Permiso;
    return typeof p.correo === 'string' && typeof p.equipo === 'string' && Number.isFinite(p.dado) && Number.isFinite(p.hasta) ? p : null;
  } catch { return null; }
}
const hora = () => Date.now() + (guardado.desfase ?? 0);
function guardar() {
  const nuevo = `${ARCHIVO}.nuevo`;
  try { fs.writeFileSync(nuevo, JSON.stringify(guardado), { mode: 0o600 }); fs.renameSync(nuevo, ARCHIVO); } catch (e) { console.error(`No se pudo guardar el permiso: ${String(e)}`); }
}

export function estadoAcceso(): EstadoAcceso {
  if (!exige) return 'abierta';
  if (guardado.negado === 'bloqueado') return 'bloqueada';
  if (!equipo || guardado.negado) return 'entrar';
  if (!permiso || permiso.equipo !== equipo) return 'comprobando';
  return hora() < permiso.hasta && hora() > (guardado.ultimo ?? 0) - HORA ? 'abierta' : 'caducada';
}
/** Abre o cierra Umbra según el permiso de ahora. */
function revisar() {
  const abierta = estadoAcceso() === 'abierta';
  if (abierta && hora() > (guardado.ultimo ?? 0) + HORA / 4) { guardado.ultimo = hora(); if (exige) guardar(); }
  if (abierta === !parado()) return;
  if (abierta) { console.log('Umbra está abierta.'); seguirTodo(); } else { console.log('Umbra está cerrada: falta el permiso. Se ha parado lo que estaba haciendo.'); pararTodo(); }
}

const huella = (x: string) => createHash('sha256').update(x).digest('hex');
/** Con qué clave está conectado este PC (null: con ninguna). */
export function conectadoCon(c: string | null) {
  const nuevo = c === null ? null : huella(c);
  if (nuevo !== equipo) {
    equipo = nuevo;
    if (permiso && permiso.equipo !== equipo) { permiso = null; guardado = {}; if (exige) guardar(); } else if (guardado.negado) { delete guardado.negado; if (exige) guardar(); }
  }
  if (exige) revisar();
}
/** Lo que trae cada vuelta a la web. Una web que todavía no firma no manda nada y no cambia nada. «de»: la clave con la que se pidió. */
export function recibirPermiso(texto: string | undefined, de: string) {
  const p = leerPermiso(texto);
  if (!p || p.equipo !== huella(de)) return;
  const antes = permiso;
  // Un permiso atrasado (dos vueltas a la vez al cambiar de cuenta) no pisa al último.
  if (antes && antes.equipo === p.equipo && antes.dado > p.dado) return;
  permiso = p; guardado = { permiso: texto, desfase: p.dado - Date.now(), ultimo: p.dado, correo: p.correo };
  if (!exige) return;
  guardar();
  // Al cambiar de cuenta llega antes que la conexión: lo mira «conectadoCon», sin cerrar nada entre medias.
  if (p.equipo === equipo) revisar();
}
/** La web ha dicho que no: se cierra ya. */
export function negar(motivo: 'bloqueado' | 'sin_equipo') {
  if (!exige || guardado.negado === motivo) return;
  permiso = null; guardado = { negado: motivo, correo: guardado.correo };
  guardar(); revisar();
}

/** Solo lo llama Umbra al arrancar (index.ts). Hasta que exista la clave de la web no se pide nada. */
export function exigirPermiso(conexion: string | null) {
  if (!clave) return;
  exige = true;
  equipo = conexion === null ? null : huella(conexion);
  try { guardado = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')) as Guardado; } catch { guardado = {}; }
  permiso = leerPermiso(guardado.permiso);
  revisar();
  setInterval(revisar, 30_000).unref();
}

/** La dirección de la web que conecta este ordenador. El código secreto evita que otra página lo conecte a una cuenta ajena. */
const entrada = () => { codigo ||= randomBytes(24).toString('hex'); return `${WEB_URL}/?conectar=${PORT}.${codigo}`; };
export function codigoValido(x: unknown) {
  const a = Buffer.from(String(x ?? '')), b = Buffer.from(codigo);
  return b.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
/** Cómo acabó la vuelta desde la web: el código usado ya no vale. */
export function vueltaHecha(error: string) { fallo = error; if (!error) codigo = ''; }

export function fichaAcceso(error: string | null) {
  const estado = estadoAcceso(), quedan = permiso ? Math.max(0, permiso.hasta - hora()) : 0;
  return {
    estado, correo: permiso?.correo ?? guardado.correo ?? null, error: fallo || null,
    ...(['entrar', 'bloqueada'].includes(estado) ? { entrada: entrada() } : {}),
    /** Sin poder hablar con la web desde hace rato: cuántos días quedan. */
    sinRed: exige && estado === 'abierta' && !!error && !!permiso && hora() - permiso.dado > 10 * 60_000 ? Math.ceil(quedan / 864e5) : null,
    web: error,
  };
}
