// Sustituye a lugar.ts, api.ts y sonido.ts de apps/web cuando sus pantallas de Publisher se abren aquí.
import { CADUCADA } from './api';

export const EN_PC: boolean = false;
export const REFRESCO = 8000;
export const sonar = (_: string) => {};

export async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch(ruta, { ...init, redirect: 'manual' }); } catch { throw new Error('No hay conexión con la web'); }
  if (r.type === 'opaqueredirect') throw new Error(CADUCADA);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { error?: string }).error ?? `Error ${r.status}`);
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
