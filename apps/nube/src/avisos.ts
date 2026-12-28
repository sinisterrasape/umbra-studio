// Avisos al celular (Web Push): cifrados para cada aparato (RFC 8291) y firmados por esta web (VAPID, RFC 8292).
// El servicio de Apple, Google, Mozilla o Microsoft que los reparte no puede leerlos.
import { importJWK, SignJWT, type JWK } from 'jose';
import type { Entorno } from './tipos';

export interface Aviso { id?: string; ruta?: string;
  /** Un aviso nuevo con la misma marca sustituye al anterior. Sin ella, la hacen id o ruta. */
  marca?: string; titulo: string; texto: string }
const SERVICIOS = /^(fcm\.googleapis\.com|[\w-]+\.push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/;

/** Solo se llama a los servicios de avisos conocidos: nadie puede usar la web para llamar a otra dirección. */
export function servicioValido(endpoint: string, local = false) {
  try {
    const u = new URL(endpoint);
    if (local && u.hostname === '127.0.0.1') return true;
    return u.protocol === 'https:' && !u.port && !u.username && SERVICIOS.test(u.hostname);
  } catch { return false; }
}

const texto = new TextEncoder();
const aB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const unir = (...p: Uint8Array[]) => { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; };

const jwk = (env: Entorno) => (env.AVISOS_CLAVE ? JSON.parse(env.AVISOS_CLAVE) as JWK & { x: string; y: string } : null);
export function clavePublica(env: Entorno) {
  const k = jwk(env);
  return k && aB64(unir(Uint8Array.of(4), deB64(k.x), deB64(k.y)));
}

async function derivar(clave: Uint8Array, salt: Uint8Array, info: Uint8Array, bytes: number) {
  const k = await crypto.subtle.importKey('raw', clave, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}

async function cifrar(claro: Uint8Array, p256dh: string, auth: string) {
  const suya = deB64(p256dh), curva = { name: 'ECDH', namedCurve: 'P-256' };
  const par = await crypto.subtle.generateKey(curva, true, ['deriveBits']) as CryptoKeyPair;
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey) as ArrayBuffer);
  const publica = await crypto.subtle.importKey('raw', suya, curva, false, []);
  const secreto = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: publica } as unknown as SubtleCryptoDeriveKeyAlgorithm, par.privateKey, 256));
  const ikm = await derivar(secreto, deB64(auth), unir(texto.encode('WebPush: info\0'), suya, mia), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const clave = await crypto.subtle.importKey('raw', await derivar(ikm, salt, texto.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await derivar(ikm, salt, texto.encode('Content-Encoding: nonce\0'), 12);
  // Cabecera: salt, tamaño del bloque (4096) y clave pública de un solo uso. El 2 final marca el último bloque.
  return unir(salt, Uint8Array.of(0, 0, 16, 0, 65), mia, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, unir(claro, Uint8Array.of(2)))));
}

/** Manda los avisos a todos los aparatos de una persona. Nunca falla: devuelve cuántos salieron. */
export async function avisar(env: Entorno, correo: string, avisos: Aviso[]) {
  const k = jwk(env);
  if (!k) return 0;
  const { results } = await env.DB.prepare('SELECT endpoint, p256dh, auth FROM avisos WHERE correo = ? LIMIT 5').bind(correo).all<{ endpoint: string; p256dh: string; auth: string }>();
  if (!results.length) return 0;
  const privada = await importJWK(k, 'ES256'), publica = clavePublica(env);
  const r = await Promise.all(results.map(async (s) => {
    let bien = 0;
    try {
      const jwt = await new SignJWT({}).setProtectedHeader({ typ: 'JWT', alg: 'ES256' }).setAudience(new URL(s.endpoint).origin).setExpirationTime('12h').setSubject('https://umbra-studio.shadowyield.workers.dev').sign(privada);
      for (const a of avisos.slice(0, 4)) {
        const cuerpo = await cifrar(texto.encode(JSON.stringify({ ...a, titulo: a.titulo.slice(0, 120), texto: a.texto.slice(0, 300) })), s.p256dh, s.auth);
        const x = await fetch(s.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10_000), body: cuerpo, headers: { authorization: `vapid t=${jwt}, k=${publica}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' } });
        if (x.ok) bien++;
        // La app se desinstaló o se quitó el permiso.
        else if (x.status === 404 || x.status === 410) { await env.DB.prepare('DELETE FROM avisos WHERE endpoint = ?').bind(s.endpoint).run(); break; }
        else console.error(`Aviso rechazado por ${new URL(s.endpoint).hostname}: ${x.status}`);
      }
    } catch (e) { console.error(`Aviso sin enviar: ${e instanceof Error ? e.message : String(e)}`); }
    return bien;
  }));
  return r.reduce((n, x) => n + x, 0);
}

const FALLOS: Record<string, string> = { error: 'Algo falló. Ábrelo para verlo y reintentar.', limite: 'Tu IA llegó a su límite de uso.', sin_sesion: 'Tu IA no está conectada en tu ordenador.', interrumpida: 'Se interrumpió. Ábrelo para continuar.' };
interface Marcha { fase?: string; estado?: string; fases?: { nombre: string; titulo: string }[] }

/** Qué cambios de estado merecen un aviso: te toca revisar, terminado o falló. */
export async function avisosDe(env: Entorno, correo: string, estados: { solicitud: string; titulo: string; estado: string; detalle: unknown }[]): Promise<Aviso[]> {
  const nuevos = estados.slice(0, 50).filter((e) => e.estado === 'terminada' || ['esperando', ...Object.keys(FALLOS)].includes((e.detalle as Marcha | null)?.estado ?? ''));
  if (!env.AVISOS_CLAVE || !nuevos.length) return [];
  const { results } = await env.DB.prepare("SELECT id, estado, detalle FROM solicitudes WHERE propia = 1 AND (privada = 0 OR detalle IS NOT NULL) AND correo = ?1 AND estado != 'anulada' AND id IN (SELECT value FROM json_each(?2))")
    .bind(correo, JSON.stringify(nuevos.map((e) => e.solicitud))).all<{ id: string; estado: string; detalle: string | null }>();
  return nuevos.flatMap((e): Aviso[] => {
    const antes = results.find((x) => x.id === e.solicitud);
    if (!antes) return [];
    const a = JSON.parse(antes.detalle ?? '{}') as Marcha, d = e.detalle as Marcha, titulo = String(e.titulo);
    if (e.estado === 'terminada') return antes.estado === 'terminada' ? [] : [{ id: e.solicitud, titulo, texto: 'Tu vídeo está terminado.' }];
    if (a.fase === d.fase && a.estado === d.estado) return [];
    const fase = d.fases?.find((f) => f.nombre === d.fase)?.titulo ?? '';
    return [{ id: e.solicitud, titulo, texto: d.estado === 'esperando' ? `Te toca revisar${fase ? `: ${fase}` : ''}.` : FALLOS[d.estado!] }];
  });
}
