// Utilidades comunes de los scripts de Positive Music. Se ejecutan con cwd = carpeta de trabajo del proyecto.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ESTILO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(ESTILO, '..', '..');
/** Biblioteca de sonidos: la misma carpeta que usa la plataforma (variables de entorno incluidas). */
export const SONIDOS = process.env.PLATAFORMA_SONIDOS ?? path.join(process.env.PLATAFORMA_DATOS ?? path.join(ROOT, 'datos'), 'sonidos');
export const ENTRADA = path.resolve('..', 'entrada');
/** ACE-Step 1.5 (generador de música local, fuera de git): datos/ace-step con su entorno .venv. */
export const ACE = process.env.PLATAFORMA_ACE ?? path.join(process.env.PLATAFORMA_DATOS ?? path.join(ROOT, 'datos'), 'ace-step');

/** Constantes del formato. */
export const VIDEO = { ancho: 1920, alto: 1080, fps: 30, bucleImagen: 5 };
export const AUDIO = { tasa: 48000, bloque: 180, union: 8 };

export function opciones() {
  const o = JSON.parse(fs.readFileSync('umbra_opciones.json', 'utf8')).estilo ?? {};
  // musica: % de música en el reparto música / naturaleza (0 = 100 % naturaleza, sin generar música).
  const musica = Math.max(0, Math.min(100, Number(o.musica ?? (o.audio === 'naturaleza' ? 0 : 25))));
  return { duracion: Number(o.duracion ?? 90), musica, objetivo: o.objetivo ?? 'dormir', idioma: o.idioma ?? 'en', clip: o.clip ?? 'listo' };
}

export function catalogo() {
  try { return JSON.parse(fs.readFileSync(path.join(SONIDOS, 'catalogo.json'), 'utf8')).sonidos ?? []; } catch { return []; }
}

/** Archivo de entrada: entrada/medio.<ext> (imagen o clip). */
export function medio() {
  const f = fs.readdirSync(ENTRADA).find((x) => /^medio\.(jpe?g|png|webp|mp4|mov|webm|mkv|m4v)$/i.test(x));
  if (!f) throw new Error('No está la imagen o el clip en la carpeta de entrada');
  return { ruta: path.join(ENTRADA, f), tipo: /\.(jpe?g|png|webp)$/i.test(f) ? 'imagen' : 'clip' };
}

/** Ejecuta un programa y devuelve stdout (Buffer). Lanza con el final de stderr si falla. */
export function correr(programa, args, { binario = false } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(programa, args, { windowsHide: true });
    const out = [], err = [];
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => err.push(d));
    p.on('error', reject);
    p.on('close', (c) => {
      const salida = Buffer.concat(out);
      if (c === 0) resolve(binario ? salida : salida.toString('utf8'));
      else reject(new Error(`${programa} terminó con código ${c}:\n${Buffer.concat(err).toString('utf8').slice(-1500)}`));
    });
  });
}
export const ffmpeg = (args) => correr('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args]);
export async function duracion(ruta) {
  return Number((await correr('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', ruta])).trim());
}
export function paso(texto) { console.log(`▸ ${texto}`); }
