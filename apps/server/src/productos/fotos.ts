// Fotos gratis para los libros: Openverse, sin cuenta (10 búsquedas al día), y Pexels, con la clave gratis de cada persona.
// Solo licencias que dejan vender y retocar pidiendo, como mucho, el crédito: dominio público, CC0, CC BY y la de Pexels.
import fs from 'node:fs';
import path from 'node:path';
import { leerClaves, ponerClave } from '../claves.js';
import { DATOS_DIR } from '../config.js';
import type { Credito } from './material.js';

export interface Foto { id: string; servicio: 'openverse' | 'pexels'; mini: string; url: string; ancho: number; alto: number; /** Sin ninguna condición: ni crédito obligatorio. */ libre: boolean; credito: Credito }
export interface Busqueda { fotos: Foto[]; pagina: number; hayMas: boolean; quedan: number | null }
interface Guardada extends Busqueda { clave: string; hora: number }
const GUARDADAS = path.join(DATOS_DIR, 'fotos.json'), DIAS = 7, MUCHAS = 80, AGENTE = { 'user-agent': 'Mozilla/5.0 (compatible; ebook-images/1.0)' };
const OPENVERSE = () => process.env.PLATAFORMA_OPENVERSE_URL ?? 'https://api.openverse.org', PEXELS = () => process.env.PLATAFORMA_PEXELS_URL ?? 'https://api.pexels.com';
const leer = (): Guardada[] => { try { return (JSON.parse(fs.readFileSync(GUARDADAS, 'utf8')) as Guardada[]).filter((x) => Date.now() - x.hora < DIAS * 864e5); } catch { return []; } };
const web = (x: unknown) => (typeof x === 'string' && /^https?:\/\//.test(x) ? x.slice(0, 1000) : ''), texto = (x: unknown, tope: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, tope) : '');
export const hayPexels = () => !!leerClaves().pexels;

async function pedir(url: string, cabeceras: Record<string, string>, quien: string): Promise<Response> {
  return fetch(url, { headers: { ...AGENTE, ...cabeceras }, signal: AbortSignal.timeout(25_000) }).catch(() => { throw new Error(`${quien} no contesta: comprueba tu conexión y vuelve a probar`); });
}
/** Busca. La misma búsqueda se guarda una semana y no vuelve a gastar. */
export async function buscar(q: { servicio?: unknown; texto?: unknown; pagina?: unknown }): Promise<Busqueda> {
  const servicio = q.servicio === 'pexels' ? 'pexels' : 'openverse', t = texto(q.texto, 120), pagina = Math.min(20, Math.max(1, Math.floor(Number(q.pagina)) || 1));
  if (!t) throw new Error('Escribe qué foto buscas');
  const clave = `${servicio}/${pagina}/${t.toLowerCase()}`, antes = leer(), ya = antes.find((x) => x.clave === clave);
  if (ya) { const { clave: _, hora: __, ...r } = ya; return r; }
  const r = await (servicio === 'pexels' ? enPexels : enOpenverse)(t, pagina);
  fs.mkdirSync(DATOS_DIR, { recursive: true });
  fs.writeFileSync(GUARDADAS, JSON.stringify([{ ...r, clave, hora: Date.now() }, ...leer()].slice(0, MUCHAS)), 'utf8');
  return r;
}
async function enOpenverse(t: string, pagina: number): Promise<Busqueda> {
  const r = await pedir(`${OPENVERSE()}/v1/images/?${new URLSearchParams({ q: t, license: 'by,cc0,pdm', page_size: '20', page: String(pagina), mature: 'false' })}`, {}, 'Openverse');
  if (r.status === 429) throw new Error('Has gastado las 10 búsquedas de hoy en Openverse. Vuelven mañana, o busca en Pexels');
  if (!r.ok) throw new Error(`Openverse no ha podido buscar (${r.status}). Prueba dentro de un rato`);
  const j = await r.json() as any, quedan = r.headers.get('x-ratelimit-available-anon_search'), titulos: Record<string, string> = { by: 'CC BY', cc0: 'CC0', pdm: 'Dominio público' };
  const fotos = (Array.isArray(j.results) ? j.results : []).flatMap((x: any): Foto[] => {
    // Por si acaso: solo lo que se pidió. Las pequeñas salen borrosas en papel.
    if (!titulos[x?.license] || !web(x.url) || !web(x.foreign_landing_url) || !(x.width >= 700)) return [];
    return [{ id: String(x.id), servicio: 'openverse', mini: web(x.thumbnail), url: web(x.url), ancho: x.width, alto: x.height, libre: x.license !== 'by',
      credito: { servicio: 'Openverse', titulo: texto(x.title, 160), autor: texto(x.creator, 100), autorUrl: web(x.creator_url), pagina: web(x.foreign_landing_url), licencia: x.license === 'by' ? `CC BY ${texto(x.license_version, 5)}`.trim() : titulos[x.license], licenciaUrl: web(x.license_url) } }];
  });
  return { fotos, pagina, hayMas: j.page_count > pagina, quedan: quedan === null ? null : Number(quedan) };
}
const conClave = async (clave: string, que: string) => {
  const r = await pedir(`${PEXELS()}/v1/search?${que}`, { authorization: clave }, 'Pexels');
  if (r.status === 401 || r.status === 403) throw new Error('Pexels no reconoce esa clave: cópiala entera desde su página');
  if (r.status === 429) throw new Error('Pexels no admite más búsquedas por ahora: espera una hora');
  if (!r.ok) throw new Error(`Pexels no ha podido buscar (${r.status}). Prueba dentro de un rato`);
  return r.json() as Promise<any>;
};
async function enPexels(t: string, pagina: number): Promise<Busqueda> {
  const clave = leerClaves().pexels;
  if (!clave) throw new Error('Falta tu clave de Pexels');
  const j = await conClave(clave, String(new URLSearchParams({ query: t, per_page: '24', page: String(pagina) })));
  const fotos = (Array.isArray(j.photos) ? j.photos : []).filter((x: any) => web(x?.src?.large2x) && web(x.url)).map((x: any): Foto => ({
    id: String(x.id), servicio: 'pexels', mini: web(x.src.medium), url: web(x.src.large2x), ancho: x.width, alto: x.height, libre: true,
    credito: { servicio: 'Pexels', titulo: texto(x.alt, 160), autor: texto(x.photographer, 100), autorUrl: web(x.photographer_url), pagina: web(x.url), licencia: 'Licencia de Pexels', licenciaUrl: 'https://www.pexels.com/license/' } }));
  return { fotos, pagina, hayMas: !!j.next_page, quedan: null };
}
/** La clave la escribe la persona, se comprueba con Pexels y se queda en datos/claves.json. */
export async function guardarClave(x: unknown) {
  const clave = typeof x === 'string' ? x.trim() : '';
  if (!/^[\w-]{20,200}$/.test(clave)) throw new Error('Esa clave no parece de Pexels: cópiala entera desde su página');
  await conClave(clave, 'query=book&per_page=1');
  ponerClave('pexels', clave);
}
export const quitarClave = () => ponerClave('pexels');

/** Baja una foto que salió en una búsqueda: la dirección nunca la dice la pantalla. */
export async function bajar(servicio: unknown, id: unknown): Promise<{ foto: Foto; nombre: string; cuerpo: ReadableStream<Uint8Array> }> {
  const foto = leer().flatMap((x) => x.fotos).find((f) => f.servicio === servicio && f.id === id);
  if (!foto) throw new Error('Esa búsqueda ya no está guardada: vuelve a buscar');
  const propia = !!process.env.PLATAFORMA_OPENVERSE_URL, segura = (u: string) => { const x = new URL(u); return propia || (x.protocol === 'https:' && !x.port && /\.[a-z]{2,}$/i.test(x.hostname) && !/\.(local|internal|lan|home)$/i.test(x.hostname)); };
  let url = foto.url.replace(/^http:(?=\/\/)/, propia ? 'http:' : 'https:'), r: Response;
  for (let saltos = 0; ; saltos++) {
    if (!segura(url)) throw new Error('Esa foto está en una dirección que Umbra no abre: elige otra');
    r = await fetch(url, { headers: AGENTE, redirect: 'manual', signal: AbortSignal.timeout(60_000) }).catch(() => { throw new Error('No se pudo bajar esa foto: prueba otra vez o elige otra'); });
    const a = r.status >= 300 && r.status < 400 && r.headers.get('location');
    if (!a) break;
    if (saltos > 4) throw new Error('No se pudo bajar esa foto: elige otra');
    url = new URL(a, url).href;
  }
  const ext = { 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[(r.headers.get('content-type') ?? '').split(';')[0].trim()];
  if (!r.ok || !r.body || !ext) throw new Error('Esa foto ya no está en su sitio: elige otra');
  return { foto, nombre: `${(foto.credito.titulo || 'Foto').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\.(jpe?g|png|webp|tiff?)$/i, '').slice(0, 100).trim() || 'Foto'}${ext}`, cuerpo: r.body };
}
