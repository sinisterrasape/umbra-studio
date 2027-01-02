// Quién llama. Cloudflare Access ya filtra antes de llegar aquí; el Worker lo vuelve a comprobar (firma, equipo y
// aplicación) para que un error de configuración no deje la web abierta. Sin configurar, no entra nadie.
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { Fallo, type Entorno } from './tipos';

const llaveros = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/** Las identidades de prueba exigen la variable y, además, que la dirección sea la de este equipo. */
export const esLocal = (env: Entorno, req: Request) => env.MODO_LOCAL === '1' && ['localhost', '127.0.0.1'].includes(new URL(req.url).hostname);

async function acceso(env: Entorno, req: Request): Promise<JWTPayload> {
  if (!env.ACCESO_EQUIPO || !env.ACCESO_AUD) throw new Fallo(503, 'La web todavía no está configurada');
  const jwt = req.headers.get('cf-access-jwt-assertion');
  if (!jwt) throw new Fallo(401, 'Inicia sesión para continuar');
  const emisor = `https://${env.ACCESO_EQUIPO}`;
  let llavero = llaveros.get(emisor);
  if (!llavero) llaveros.set(emisor, llavero = createRemoteJWKSet(new URL(`${emisor}/cdn-cgi/access/certs`)));
  try {
    return (await jwtVerify(jwt, llavero, { issuer: emisor, audience: env.ACCESO_AUD, algorithms: ['RS256'] })).payload;
  } catch { throw new Fallo(401, 'La sesión no es válida: vuelve a entrar'); }
}

export interface Usuario { correo: string; admin: boolean }

export async function usuarioDe(env: Entorno, req: Request): Promise<Usuario> {
  let correo: unknown;
  if (esLocal(env, req)) correo = req.headers.get('x-umbra-local') ?? decodeURIComponent(req.headers.get('cookie')?.match(/(?:^|;\s*)umbra_local=([^;]+)/)?.[1] ?? '');
  else correo = (await acceso(env, req)).email;
  if (typeof correo !== 'string' || !correo.includes('@')) throw new Fallo(401, 'Inicia sesión para continuar');
  const limpio = correo.trim().toLowerCase();
  if (!env.ADMIN_CORREO) throw new Fallo(503, 'La web todavía no está configurada');
  return { correo: limpio, admin: limpio === env.ADMIN_CORREO.trim().toLowerCase() };
}

/** Huella con la que se guarda la clave de cada PC: la base nunca tiene la clave. */
export async function huellaClave(clave: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave)));
  return [...h].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Qué PC llama: token de servicio de Access (fuera de local) y, siempre, su propia clave. Devuelve el correo de su
 * dueño. El token de los conocidos no sirve con la clave del administrador, ni al revés.
 */
export async function exigirNodo(env: Entorno, req: Request): Promise<string> {
  const no = () => new Fallo(403, 'Este equipo no está autorizado');
  let token: unknown = null;
  const local = esLocal(env, req);
  if (!local) {
    token = (await acceso(env, req)).common_name;
    if (!token) throw no();
  }
  const clave = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (clave.length < 32) throw no();
  const huella = await huellaClave(clave);
  if (env.ADMIN_CORREO && env.NODO_CLAVE && env.NODO_CLAVE.length >= 32 && (local || token === env.NODO_ACCESO_ID) && huella === await huellaClave(env.NODO_CLAVE)) return env.ADMIN_CORREO.trim().toLowerCase();
  if (!local && (!env.CONOCIDOS_ACCESO_ID || token !== env.CONOCIDOS_ACCESO_ID)) throw no();
  const e = await env.DB.prepare('SELECT e.correo, u.estado FROM equipos e LEFT JOIN usuarios u ON u.correo = e.correo WHERE e.clave = ?').bind(huella).first<{ correo: string; estado: string | null }>();
  // Al PC se le dice por qué: con «bloqueado» Umbra se cierra; con «sin_equipo» pide entrar otra vez.
  if (e?.estado !== 'activo') throw new Fallo(403, 'Este equipo no está autorizado', e?.estado === 'bloqueado' ? 'bloqueado' : 'sin_equipo');
  return e.correo;
}
