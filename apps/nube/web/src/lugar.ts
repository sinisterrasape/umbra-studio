// Sustituye a lugar.ts, api.ts y sonido.ts de apps/web cuando sus pantallas se abren aquí.
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useEffect, useRef, useState } from 'react';
import type { Clon } from '../../../web/src/tipos';
import { CADUCADA } from './api';

export const EN_PC: boolean = false;
export const REFRESCO = 8000;
/** Cada cuánto se mira una tarea en marcha: cada pregunta viaja hasta el PC. */
export const RITMO = 4000;
export const SIN_SERVIDOR = 'No hay conexión con la web';
export const sonar = (_: string) => {};
export const urlMini = (tipo: 'estilos' | 'grupos', id: string) => `/mini/${tipo === 'grupos' ? 'grupo-' : ''}${id}.jpg`;
/** Lo escribe la IA a partir de textos de internet: se limpia antes de mostrarlo. */
export const aHtml = (texto: string) => DOMPurify.sanitize(marked.parse(texto, { async: false }), { FORBID_TAGS: ['img', 'style', 'form', 'input', 'video', 'audio'], FORBID_ATTR: ['style', 'class', 'id'] });
export const crearVideo = async (datos: object) => `#/v/${(await postJson<{ id: string }>('/api/solicitudes', datos)).id}`;

// Lo último que se vio de cada pantalla, mientras la app sigue abierta: se pinta al instante y se pone al día por detrás.
const COPIA = 'umbra-copia:', GUARDABLE = /^\/api\/(estilos|grupos|idiomas|voces|motores|tendencias(\/.+)?)$/;
export function copia<T>(ruta: string): T | null {
  try { return JSON.parse(sessionStorage.getItem(COPIA + ruta) ?? 'null') as T | null; } catch { return null; }
}
/** Este aparato deja de recibir los avisos de quien los activó. */
export async function sinAvisos() {
  const r = await navigator.serviceWorker?.getRegistration(), s = await r?.pushManager?.getSubscription();
  if (!s) return;
  await fetch('/api/avisos/quitar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: s.endpoint }) }).catch(() => {});
  await s.unsubscribe();
}
/** Si entra otra persona en este mismo navegador, no ve lo de la anterior ni recibe sus avisos. */
export function copiasDe(correo: string) {
  try {
    const antes = localStorage.getItem('umbra-persona');
    if (antes && antes !== correo) { for (const k of Object.keys(localStorage)) if (k.startsWith('umbra-version-')) localStorage.removeItem(k); void sinAvisos().catch(() => {}); }
    if (antes !== correo) localStorage.setItem('umbra-persona', correo);
  } catch { /* sin almacén no queda nada guardado */ }
  try { if (sessionStorage.getItem('umbra-copias-de') !== correo) {
    // Lo que se queda es qué ordenador espera conectarse (Conectar.tsx): no es de ninguna cuenta.
    const ordenador = sessionStorage.getItem('conectar');
    sessionStorage.clear(); sessionStorage.setItem('umbra-copias-de', correo);
    if (ordenador) sessionStorage.setItem('conectar', ordenador);
  } } catch { /* sin almacén no hay copias */ }
}

export async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
  // Un archivo viaja hasta el PC a trozos, y él lo guarda como si se hubiera elegido allí.
  if (init?.body instanceof Blob) {
    const cab = new Headers(init.headers);
    return alTerminar<T>(await aTrozos('/api/subir', init.body, { ruta, nombre: decodeURIComponent(cab.get('x-nombre') ?? ''), origen: cab.get('x-origen') ?? '' }));
  }
  let r: Response;
  try { r = await fetch(ruta, { ...init, redirect: 'manual' }); } catch { throw new Error(SIN_SERVIDOR); }
  if (r.type === 'opaqueredirect') throw new Error(CADUCADA);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { error?: string }).error ?? `Error ${r.status}`);
  if (!init?.method && GUARDABLE.test(ruta)) try { sessionStorage.setItem(COPIA + ruta, JSON.stringify(d)); } catch { /* lleno: se sigue sin copia */ }
  return d as T;
}
export const postJson = <T,>(ruta: string, cuerpo: unknown) => api<T>(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });

/** Las fotos del celular pesan varios megas: se mandan al tamaño de una miniatura. */
export async function prepararImagen(f: File): Promise<Blob> {
  const i = await createImageBitmap(f).catch(() => { throw new Error('No se pudo leer la imagen. Prueba con una foto JPG o PNG'); });
  const k = Math.min(1, 1280 / Math.max(i.width, i.height)), c = document.createElement('canvas');
  c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
  c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
  for (const q of [0.88, 0.7, 0.5]) { const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', q)); if (b && b.size < 550_000) return b; }
  throw new Error('La imagen pesa demasiado');
}

// ---- Editor: el vídeo y los sonidos llegan del PC por el almacén de la web; se descargan una vez y se usan desde aquí.
const deProyecto = (id: string) => `/api/proyectos/${encodeURIComponent(id)}`, pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const RITMO_EDITOR = 3000;
/** Por encima de esto no se guarda entero en la memoria del celular. */
const GRANDE = 60e6;
async function traer(id: string, ruta: string, v: number, entero: boolean, sigue: () => boolean): Promise<string> {
  let fallos = 0;
  for (let i = 0; i < 200 && sigue(); i++) {
    try {
      const r = await postJson<{ url?: string }>(`${deProyecto(id)}/edicion/medio`, { ruta, v });
      if (r.url) {
        if (!entero) return r.url;
        const x = await fetch(r.url); if (!x.ok) throw new Error('No se pudo descargar el vídeo');
        if (Number(x.headers.get('content-length')) > GRANDE) { void x.body?.cancel(); return r.url; }
        return URL.createObjectURL(await x.blob());
      }
    } catch (e) { if (++fallos > 3) throw e; }
    await pausa(1500);
  }
  throw new Error('Tu ordenador está tardando en mandar el vídeo');
}
const soltar = (url: string) => { if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 5000); };
/** Mientras llega la versión nueva se sigue viendo la anterior. */
export function useMedio(id: string, ruta: string | null, v: number, entero = true) {
  const [url, setUrl] = useState(''), de = useRef('');
  useEffect(() => {
    if (!ruta) return;
    let vale = true; if (de.current !== ruta) setUrl(''); de.current = ruta;
    void traer(id, ruta, v, entero, () => vale).then((n) => (vale ? setUrl((a) => { soltar(a); return n; }) : soltar(n)), () => {});
    return () => { vale = false; };
  }, [id, ruta, v, entero]);
  return ruta ? url : '';
}
const NADA = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const locales = new Map<string, string>();
export function useImagenes(id: string, archivos: string[]) {
  const lista = archivos.join('|'), [de, setDe] = useState(() => (a: string) => locales.get(a) ?? NADA);
  useEffect(() => {
    let vale = true;
    for (const a of lista ? lista.split('|') : []) if (!locales.has(a)) void traer(id, `edicion/imagenes/${a}`, 0, true, () => vale).then((u) => { locales.set(a, u); if (vale) setDe(() => (x: string) => locales.get(x) ?? NADA); }, () => {});
    return () => { vale = false; };
  }, [id, lista]);
  return de;
}
/** Aquí no hay avisos en directo: se mira de vez en cuando, y solo con la app delante. */
export function escucharProyecto(_id: string, f: () => void) {
  const t = setInterval(() => { if (!document.hidden) f(); }, 15_000);
  return () => clearInterval(t);
}
const TROZO = 600_000;
/** Un archivo del celular viaja al PC a trozos. El último contesta con el resultado. */
async function aTrozos<T>(ruta: string, b: Blob, datos: object): Promise<T> {
  if (b.size > 25e6) throw new Error('El archivo pesa más de 25 MB. Súbelo desde tu ordenador');
  const subida = crypto.randomUUID();
  for (let n = 0; ; n++) {
    const t = new Uint8Array(await b.slice(n * TROZO, (n + 1) * TROZO).arrayBuffer()); let s = '';
    for (let i = 0; i < t.length; i += 8192) s += String.fromCharCode(...t.subarray(i, i + 8192));
    const ultimo = (n + 1) * TROZO >= b.size, r = await postJson<T>(ruta, { ...datos, subida, n, ultimo, b64: btoa(s) });
    if (ultimo) return r;
  }
}
const subir = <T,>(id: string, tipo: 'sonidos' | 'imagenes', nombre: string, b: Blob) => aTrozos<T>(`${deProyecto(id)}/edicion/trozo`, b, { tipo, nombre });

/** Trae un archivo del PC y lo guarda en el celular. */
export async function descargar(ruta: string) {
  const datos: Uint8Array<ArrayBuffer>[] = []; let nombre = '';
  for (let n = 0, partes = 1; n < partes; n++) {
    const r = await postJson<{ b64: string; partes: number; nombre: string }>('/api/bajar', { ruta, n });
    datos.push(Uint8Array.from(atob(r.b64), (x) => x.charCodeAt(0))); partes = r.partes; nombre = r.nombre;
  }
  const tipo = { pdf: 'application/pdf', epub: 'application/epub+zip', zip: 'application/zip' }[nombre.split('.').pop() ?? ''] ?? 'application/octet-stream', f = new File(datos, nombre, { type: tipo });
  // En el iPhone, la app instalada guarda con el menú de compartir; si no deja, se descarga como siempre.
  if (/iP(hone|ad|od)/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  const a = document.createElement('a'), url = URL.createObjectURL(f); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
/** Aquí no hay directo: se pregunta cada pocos segundos mientras se mira. */
export function seguirOficina(oir: (texto: string) => void, corte: () => void) {
  let vale = true;
  void (async () => { while (vale) { await api('/api/oficina/foto').then((f) => { if (vale) oir(JSON.stringify(f)); }, () => { if (vale) corte(); }); await pausa(4000); } })();
  return () => { vale = false; };
}

// ---- Voces clonadas: el PC escucha, clona y habla. Como tarda, se le pregunta hasta que termina.
async function alTerminar<T>({ tarea }: { tarea: string }): Promise<T> {
  for (let fallos = 0; ;) {
    await pausa(2500);
    let r: { lista: boolean; valor?: T };
    // Al apagar la pantalla o cambiar de red se pierde alguna pregunta; el PC sigue trabajando.
    try { r = await api(`/api/tareas/${tarea}`); fallos = 0; } catch (e) { if ((e as Error).message !== SIN_SERVIDOR || ++fallos > 40) throw e; continue; }
    if (r.lista) return r.valor as T;
  }
}
export const clonarVoz = async (b: Blob) => alTerminar<Clon>(await aTrozos('/api/clones/trozo', b, {}));
export const decirVoz = async (id: string, d: { texto: string; idioma: string }) => alTerminar<{ archivo: string }>(await postJson(`/api/clones/${id}/decir`, d));
/** El iPhone no reproduce audios que llegan de una vez: se descarga y se usa desde aquí. */
export function useAudio(ruta: string) {
  const [x, setX] = useState({ url: '', error: '' });
  useEffect(() => {
    setX({ url: '', error: '' });
    if (!ruta) return;
    let vale = true, url = '';
    void fetch(ruta).then(async (r) => {
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'No se pudo traer el audio');
      url = URL.createObjectURL(await r.blob());
      if (vale) setX({ url, error: '' }); else URL.revokeObjectURL(url);
    }).catch((e: Error) => { if (vale) setX({ url: '', error: e.message }); });
    return () => { vale = false; if (url) URL.revokeObjectURL(url); };
  }, [ruta]);
  return x;
}
export const subirSonido = (id: string, f: File) => subir<{ id: string }>(id, 'sonidos', f.name, f);
export async function subirImagen(id: string, f: File): Promise<{ archivo: string; w: number; h: number }> {
  // Un PNG pequeño conserva su transparencia; lo demás se reduce.
  const b = f.type === 'image/png' && f.size < 3e6 ? f : await prepararImagen(f), i = await createImageBitmap(b);
  const { archivo } = await subir<{ archivo: string }>(id, 'imagenes', b === f ? 'imagen.png' : 'imagen.jpg', b);
  locales.set(archivo, URL.createObjectURL(b));
  return { archivo, w: i.width, h: i.height };
}
export async function muestraSonido(id: string, sonido: string) {
  const r = await fetch(`${deProyecto(id)}/edicion/sonido?id=${encodeURIComponent(sonido)}`);
  if (!r.ok) throw new Error('No se puede escuchar ese sonido');
  return URL.createObjectURL(await r.blob());
}
