// La puerta de Umbra: quién puede hablar con el servidor de este PC. No hay contraseña, así que solo se atiende a la propia Umbra.
import type { MiddlewareHandler } from 'hono';

const LOCAL = /^(localhost|127\.0\.0\.1)$/, ORIGEN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
/** Páginas a las que otra web sí puede llevar: la vuelta de Google, NexLev y vidIQ al dar permiso (comprueban su propio código). */
const VUELTAS = /^\/api\/(publisher|tendencias\/fuentes)\/vuelta$/;
/** La web de Umbra devuelve aquí el código que conecta este PC. No pasa sin el secreto que Umbra le dio (acceso.ts). */
const ACCESO = '/api/acceso/volver';
/** Lo que puede cargar la interfaz: lo suyo y las miniaturas de YouTube y de los bancos de fotos de Productos. Sin código escrito dentro de la página. */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://i.ytimg.com https://api.openverse.org https://images.pexels.com; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";

export const puerta: MiddlewareHandler = async (c, sigue) => {
  const u = new URL(c.req.url), origen = c.req.header('origin'), no = () => c.json({ error: 'Solo desde Umbra' }, 403);
  // Una web puede hacer que su dirección apunte a este PC y leer las respuestas: se mira con qué nombre llaman.
  if (!LOCAL.test(u.hostname)) return no();
  const entra = c.req.method === 'POST' && u.pathname === ACCESO;
  if (origen && !ORIGEN.test(origen) && !entra) return no();
  // Las imágenes, los audios y los enlaces no llevan «origin»: el navegador dice con esto que vienen de otra web.
  if (u.pathname.startsWith('/api/') && c.req.header('sec-fetch-site') === 'cross-site'
    && !entra && !(c.req.method === 'GET' && c.req.header('sec-fetch-mode') === 'navigate' && VUELTAS.test(u.pathname))) return no();
  await sigue();
  c.res.headers.set('x-content-type-options', 'nosniff');
  if (!c.res.headers.has('content-security-policy')) c.res.headers.set('content-security-policy', CSP);
};

/** Un archivo que puede llevar código (lo pudo escribir la IA) se enseña sin ejecutar nada y separado de Umbra. */
export const SIN_CODIGO = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";
