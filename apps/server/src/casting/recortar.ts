// Recorta la lámina que devuelve Flow: quita el fondo y separa cada figura con el nombre de su casilla. Sin IA.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ejecutar } from '../util.js';
import type { Lamina } from './laminas.js';

export interface Recorte { casilla: string; ancho: number; alto: number; ruta: string }
const SIN_LISO = 'No se puede recortar: el fondo de la imagen no es de un solo color. Pídele a Flow «pon el fondo liso, del color de la plantilla» y vuelve a subirla';
const LADO = 2400, PASO = 4;
const mediana = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1];

/** Deja transparente el fondo. Devuelve falso si no era del color de la plantilla y se ha quitado solo por fuera. */
export function quitarFondo(p: Uint8Array, w: number, h: number): boolean {
  const borde: number[] = [], m = Math.max(2, Math.round(Math.min(w, h) * 0.006));
  for (let x = 0; x < w; x += 3) for (let k = 0; k < m; k++) borde.push(k * w + x, (h - 1 - k) * w + x);
  for (let y = 0; y < h; y += 3) for (let k = 0; k < m; k++) borde.push(y * w + k, y * w + w - 1 - k);
  if (borde.filter((i) => p[i * 4 + 3] < 20).length > borde.length * 0.6) return true; // ya venía sin fondo
  const f = [0, 1, 2].map((c) => mediana(borde.map((i) => p[i * 4 + c]))), parecido = (i: number, t: number) => Math.abs(p[i * 4] - f[0]) + Math.abs(p[i * 4 + 1] - f[1]) + Math.abs(p[i * 4 + 2] - f[2]) < t;
  if (borde.filter((i) => parecido(i, 75)).length < borde.length * 0.75) throw new Error(SIN_LISO);
  const media = (f[0] + f[1] + f[2]) / 3, k = f.map((v) => v - media), largo = Math.hypot(...k);
  if (largo > 70) {
    // Cuánto tiene cada punto del color del fondo, sea más claro o más oscuro: así también se van las líneas y las sombras.
    const u = k.map((v) => v / largo);
    for (let i = 0; i < w * h * 4; i += 4) {
      const g = (p[i] + p[i + 1] + p[i + 2]) / 3, a = p[i] - g, b = p[i + 1] - g, c = p[i + 2] - g, hacia = a * u[0] + b * u[1] + c * u[2];
      if (hacia <= 0) continue;
      const lado = Math.sqrt(Math.max(0, a * a + b * b + c * c - hacia * hacia)), s = (hacia - lado * 1.2) / largo, alfa = 1 - Math.min(1, Math.max(0, (s - 0.15) / 0.3));
      if (alfa >= 1) continue;
      for (let j = 0; j < 3; j++) p[i + j] = alfa < 0.05 ? 0 : Math.min(255, Math.max(0, (p[i + j] - (1 - alfa) * f[j]) / alfa));
      p[i + 3] = Math.round(alfa * p[i + 3]);
    }
    return true;
  }
  // Blanco, gris o negro: se quita desde fuera, para no vaciar los ojos ni la ropa del mismo color.
  const cola = borde.filter((i) => parecido(i, 60)), visto = new Uint8Array(w * h); for (const i of cola) visto[i] = 1;
  while (cola.length) {
    const i = cola.pop()!, x = i % w; p[i * 4 + 3] = 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !visto[j] && parecido(j, 60)) { visto[j] = 1; cola.push(j); }
  }
  return false;
}

/** De qué casilla es cada trozo suelto: una mano que se sale de la suya sigue con su figura. En pequeño, y 0 es nada. */
export function repartir(p: Uint8Array, w: number, h: number, columnas: number, filas: number): { dueno: Uint8Array; mw: number; mh: number } {
  const mw = Math.ceil(w / PASO), mh = Math.ceil(h / PASO), lleno = new Uint8Array(mw * mh), dueno = new Uint8Array(mw * mh), visto = new Uint8Array(mw * mh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 100) lleno[(y >> 2) * mw + (x >> 2)] = 1;
  const casilla = (i: number) => Math.min(filas - 1, Math.floor((Math.floor(i / mw) / mh) * filas)) * columnas + Math.min(columnas - 1, Math.floor(((i % mw) / mw) * columnas));
  for (let s = 0; s < lleno.length; s++) if (lleno[s] && !visto[s]) {
    const trozo = [s], cuenta = new Array<number>(columnas * filas).fill(0); visto[s] = 1;
    for (let n = 0; n < trozo.length; n++) {
      const i = trozo[n], x = i % mw; cuenta[casilla(i)]++;
      for (let dy = -mw; dy <= mw; dy += mw) for (let dx = -1; dx <= 1; dx++) { const j = i + dy + dx; if (x + dx >= 0 && x + dx < mw && j >= 0 && j < lleno.length && lleno[j] && !visto[j]) { visto[j] = 1; trozo.push(j); } }
    }
    if (trozo.length < 5) continue;
    const mas = Math.max(...cuenta), suya = cuenta.indexOf(mas), pegadas = mas < trozo.length * 0.75;
    for (const i of trozo) dueno[i] = (pegadas ? casilla(i) : suya) + 1;
  }
  return { dueno, mw, mh };
}

/** Un PNG por casilla en «destino». Las que no aparecen es que estaban vacías. */
export async function recortar(origen: string, l: Lamina, destino: string): Promise<{ recortes: Recorte[]; limpio: boolean }> {
  const crudo = path.join(destino, `crudo-${crypto.randomUUID().slice(0, 8)}`), medida = await ejecutar('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', origen], { timeoutMs: 30_000 });
  const [ow, oh] = medida.salida.trim().split(/[\r\n]/)[0].split(',').map(Number), k = Math.min(1, LADO / Math.max(ow, oh)), w = Math.round(ow * k), h = Math.round(oh * k);
  if (!(w > 0 && h > 0)) throw new Error('No se pudo abrir como imagen');
  if (w < 300 || h < 170) throw new Error('La imagen es demasiado pequeña para recortarla. Descárgala de Flow en su tamaño completo');
  try {
    if ((await ejecutar('ffmpeg', ['-y', '-v', 'error', '-i', origen, '-frames:v', '1', '-vf', `scale=${w}:${h},format=rgba`, '-f', 'rawvideo', crudo], { timeoutMs: 60_000 })).codigo !== 0) throw new Error('No se pudo abrir como imagen');
    const p = new Uint8Array(fs.readFileSync(crudo)), limpio = quitarFondo(p, w, h), { dueno, mw, mh } = repartir(p, w, h, l.columnas, l.filas), recortes: Recorte[] = [];
    if (dueno.reduce((s, x) => s + (x ? 1 : 0), 0) > dueno.length * 0.85) throw new Error(SIN_LISO);
    for (const [n, [casilla]] of l.casillas.entries()) {
      let x0 = mw, y0 = mh, x1 = -1, y1 = -1, cuantos = 0;
      for (let i = 0; i < dueno.length; i++) if (dueno[i] === n + 1) { const x = i % mw, y = Math.floor(i / mw); cuantos++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (cuantos < dueno.length / l.casillas.length * 0.01) continue;
      const a = Math.max(0, (x0 - 2) * PASO), b = Math.max(0, (y0 - 2) * PASO), cw = Math.min(w, (x1 + 3) * PASO) - a, ch = Math.min(h, (y1 + 3) * PASO) - b, sale = Buffer.alloc(cw * ch * 4);
      // El borde suave queda justo fuera del trozo: se mira también alrededor.
      const esSuyo = (x: number, y: number) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < mw && y + dy >= 0 && y + dy < mh && dueno[(y + dy) * mw + x + dx] === n + 1) return true; return false; };
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (esSuyo((x + a) >> 2, (y + b) >> 2)) { const i = ((y + b) * w + x + a) * 4; sale.set(p.subarray(i, i + 4), (y * cw + x) * 4); }
      fs.writeFileSync(crudo, sale);
      const ruta = path.join(destino, `${casilla}-${crypto.randomUUID().slice(0, 8)}.png`);
      if ((await ejecutar('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${cw}x${ch}`, '-i', crudo, '-frames:v', '1', ruta], { timeoutMs: 60_000 })).codigo !== 0) throw new Error('No se pudo guardar el recorte');
      recortes.push({ casilla, ancho: cw, alto: ch, ruta });
    }
    return { recortes, limpio };
  } finally { fs.rmSync(crudo, { force: true }); }
}
