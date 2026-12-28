// Sustituye a lugar.ts, api.ts y sonido.ts de apps/web cuando sus pantallas se abren aquí.
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { CADUCADA } from './api';

export const EN_PC: boolean = false;
export const REFRESCO = 8000;
/** Cada cuánto se mira una tarea en marcha: cada pregunta viaja hasta el PC. */
export const RITMO = 4000;
export const SIN_SERVIDOR = 'No hay conexión con la web';
export const sonar = (_: string) => {};
export const urlMini = (tipo: 'estilos' | 'grupos', id: string) => `/mini/${tipo === 'grupos' ? 'grupo-' : ''}${id}.jpg`;
/** Lo escribe la IA a partir de textos de internet: se limpia antes de mostrarlo. */
export const aHtml = (texto: string) => DOMPurify.sanitize(marked.parse(texto, { async: false }), { FORBID_TAGS: ['img', 'style', 'form', 'input', 'video', 'audio'] });
export const crearVideo = async (datos: object) => `#/v/${(await postJson<{ id: string }>('/api/solicitudes', datos)).id}`;

// Lo último que se vio de cada pantalla, mientras la app sigue abierta: se pinta al instante y se pone al día por detrás.
const COPIA = 'umbra-copia:', GUARDABLE = /^\/api\/(estilos|grupos|idiomas|voces|motores|tendencias(\/.+)?)$/;
export function copia<T>(ruta: string): T | null {
  try { return JSON.parse(sessionStorage.getItem(COPIA + ruta) ?? 'null') as T | null; } catch { return null; }
}
/** Si entra otra persona en este mismo navegador, no ve lo de la anterior. */
export function copiasDe(correo: string) {
  try { if (sessionStorage.getItem('umbra-copias-de') !== correo) { sessionStorage.clear(); sessionStorage.setItem('umbra-copias-de', correo); } } catch { /* sin almacén no hay copias */ }
}

export async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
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
