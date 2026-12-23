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

async function iguales(a: string, b: string) {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

/** El PC: token de servicio de Access (fuera de local) y, siempre, su propia clave. */
export async function exigirNodo(env: Entorno, req: Request) {
  if (!esLocal(env, req)) {
    const p = await acceso(env, req);
    if (!env.NODO_ACCESO_ID || p.common_name !== env.NODO_ACCESO_ID) throw new Fallo(403, 'Este equipo no está autorizado');
  }
  const clave = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!env.NODO_CLAVE || env.NODO_CLAVE.length < 32 || !(await iguales(clave, env.NODO_CLAVE))) throw new Fallo(403, 'Este equipo no está autorizado');
}
