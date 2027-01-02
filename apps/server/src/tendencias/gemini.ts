// Gemini ve un vídeo entero, con su movimiento y su sonido: uno público de YouTube, por su enlace, o una copia que se sube y luego se borra.
// Con el programa oficial de Google «gemini-api» y la clave de cada persona, que solo se le pasa a ese programa.
import { CERRADA, parado, vigilar } from '../programas.js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { leerClaves } from '../claves.js';
import { db } from '../db.js';
import { abrirVentana, buscarPrograma, CASA, LOCAL } from '../motores/comun.js';
import { abrirCarpeta } from '../util.js';
import type { AlLanzar } from './ia.js';

db.exec('CREATE TABLE IF NOT EXISTS tendencias_gemini (dia TEXT PRIMARY KEY, segundos INTEGER NOT NULL)');

/** Tope de Google en la clave gratis, por día de la hora del Pacífico. */
export const TOPE_DIA = 8 * 3600;
/** Del mejor al que casi nunca se satura. Los tres entran en la clave gratis. */
const MODELOS = [['gemini-helium', 100], ['gemini-3.8-flash', 60], ['gemini-3.5-flash-lite', 120]] as const;

const programa = () => buscarPrograma('gemini_api', 'gemini-api', [path.join(LOCAL, 'Programs', 'gemini-api'), path.join(CASA, '.local', 'bin'), '/usr/local/bin']);
const dia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
const usados = () => (db.prepare('SELECT segundos FROM tendencias_gemini WHERE dia = ?').get(dia()) as { segundos: number } | undefined)?.segundos ?? 0;

export const estadoGemini = () => ({ instalado: !!programa(), clave: !!leerClaves().gemini, usados: usados(), tope: TOPE_DIA });
const REPO = 'google-gemini/gemini-api-cli', CARPETA = path.join(LOCAL, 'Programs', 'gemini-api');
/** En Windows, los pasos para que lo instale la persona: Defender bloquea bajar y ejecutar un instalador en una sola orden. */
export const pasosGemini = () => ({ pagina: `https://github.com/${REPO}/releases/latest`, archivo: `gemini-api_Windows_${process.arch === 'arm64' ? 'arm64' : 'x86_64'}.zip`, carpeta: CARPETA });
/** Windows: deja lista y abre la carpeta donde va, y devuelve los pasos. Mac: el instalador de Google, en su ventana. */
export function instalarGemini(): ReturnType<typeof pasosGemini> | null {
  if (process.platform === 'win32') {
    fs.mkdirSync(CARPETA, { recursive: true });
    abrirCarpeta(CARPETA);
    return pasosGemini();
  }
  abrirVentana('instalar-gemini-api', 'Instalando gemini-api, el programa oficial de Google.', `curl -fsSL https://raw.githubusercontent.com/${REPO}/main/scripts/install.sh | bash`);
  return null;
}

/** Por qué no ha podido Gemini, para contarlo y seguir con otra IA. */
export class SinGemini extends Error {
  /** «agotado»: se acabó el uso gratis; esperar a que la persona haga algo no sirve. */
  constructor(mensaje: string, readonly agotado = false) { super(mensaje); }
}
/** Google dijo que no queda uso: durante una hora no se sube ningún vídeo para nada. */
let sinUsoHasta = 0;
const SIN_USO = 'se ha acabado el uso gratis por ahora';

/** Cuantos menos fotogramas por segundo, menos gasta: así un vídeo largo cabe en el límite por minuto de la clave gratis. */
export const fotogramas = (segundos: number) => (segundos <= 1200 ? 1 : segundos <= 3600 ? 0.25 : 0.1);

/** Ejecuta gemini-api. La clave solo se le pasa a él. */
async function correr(p: NonNullable<ReturnType<typeof programa>>, clave: string, args: string[], entrada: string | null, segundos: number, alLanzar: AlLanzar) {
  if (parado()) throw new SinGemini(CERRADA);
  return new Promise<{ codigo: number | null; salida: string; error: string }>((fin) => {
    const h = spawn(p.cmd, [...p.previos, ...args, '--no-interactive', '-o', 'json'], {
      windowsHide: true, env: { ...process.env, GEMINI_API_KEY: clave, GEMINI_ACCESS_TOKEN: undefined, GOOGLE_API_KEY: undefined } });
    let salida = '', error = '';
    const reloj = setTimeout(() => h.kill(), segundos * 1000), cerrar = (codigo: number | null) => { clearTimeout(reloj); alLanzar(null); fin({ codigo, salida, error }); };
    h.stdout.setEncoding('utf8').on('data', (d) => { salida += d; });
    h.stderr.setEncoding('utf8').on('data', (d) => { error = (error + d).slice(-20000); });
    h.stdin.on('error', () => { /* se cerró antes de leer: lo dice el código */ }).end(entrada ?? '');
    h.on('error', () => cerrar(-1)).on('close', cerrar);
    vigilar(h);
    alLanzar(h);
  });
}
function listo() {
  const p = programa(), clave = leerClaves().gemini;
  if (!p) throw new SinGemini('falta instalar gemini-api');
  if (!clave) throw new SinGemini('falta tu clave de Gemini');
  return { p, clave };
}
const RECHAZADA = 'Google rechaza tu clave: ponla otra vez en Ajustes';
const claveMala = (j: any) => j?.status_code === 401 || (j?.status_code === 400 && /api key/i.test(j?.message ?? ''));

/** Lanza SinGemini si se sabe que no queda uso. Se mira antes de preparar la copia. */
export function quedaUso() { if (Date.now() < sinUsoHasta) throw new SinGemini(SIN_USO, true); }
/** Sube un vídeo a los archivos temporales de la cuenta de la persona (Google los borra a las 48 h). Devuelve «files/…». */
export async function subirVideo(archivo: string, alLanzar: AlLanzar): Promise<string> {
  const { p, clave } = listo();
  const r = await correr(p, clave, ['files', 'upload', archivo, '--wait', '--wait-timeout', '10m', '--mime-type', 'video/mp4', '--display-name', 'umbra'], null, 2400, alLanzar);
  const nombre = r.codigo === 0 && r.salida.match(/files\/[\w-]+/)?.[0];
  if (nombre) return nombre;
  let j: any = null;
  try { j = JSON.parse(r.error); } catch { /* sin detalle */ }
  throw new SinGemini(claveMala(j) ? RECHAZADA : 'no se ha podido subir la copia');
}
/** Borra lo subido. False si no se pudo: entonces lo borra Google a las 48 h. */
export async function borrarVideo(nombre: string): Promise<boolean> {
  try { const { p, clave } = listo(), r = await correr(p, clave, ['files', 'delete', nombre], null, 30, () => {}); return r.codigo === 0 || /"(status_)?code":\s*(403|404)/.test(r.error); } catch { return false; }
}

/**
 * Hace una pregunta sobre un vídeo y devuelve el objeto que pide el esquema. «segundos»: lo que dura, o null si no se sabe; entonces
 * «medir» lo saca de la respuesta para apuntar el gasto. «margen»: cuántas veces más se espera, para respuestas largas.
 * «tramo»: mira solo ese trozo, con más imágenes por segundo y más calidad; se apunta lo que dura el trozo.
 */
export async function mirarVideo(/** Id de YouTube, o «files/…» de lo subido. */ id: string, segundos: number | null, prompt: string, esquema: object, alLanzar: AlLanzar, seguir: () => void, { margen = 1, medir, tramo }: { margen?: number; medir?: (j: any) => number; tramo?: { desde: number; hasta: number; fps: number } } = {}): Promise<any> {
  const { p, clave } = listo(), subido = id.startsWith('files/');
  if (tramo) segundos = tramo.hasta - tramo.desde;
  // El tope de horas es solo de los vídeos de YouTube.
  if (!subido && usados() + (segundos ?? 0) > TOPE_DIA) throw new SinGemini('con este vídeo se pasan las 8 horas diarias de la clave gratis', true);
  let motivo = '', agotado = false;
  for (const [model, espera] of MODELOS) {
    seguir();
    const cuerpo = { model, store: false, response_format: { type: 'text', mime_type: 'application/json', schema: esquema }, input: [
      { type: 'video', ...(subido ? { uri: id, mime_type: 'video/mp4' } : { uri: `https://www.youtube.com/watch?v=${id}` }), ...(tramo?.fps === 0 ? {} : { resolution: tramo ? 'high' : 'low' }),
        processing: tramo?.fps === 0 ? { type: 'static', content_layers: ['audio'], start_offset: `${tramo.desde}s`, end_offset: `${tramo.hasta}s` } : tramo ? { type: 'static', fps: tramo.fps, start_offset: `${tramo.desde}s`, end_offset: `${tramo.hasta}s` } : { type: 'static', fps: fotogramas(segundos ?? 3600) } }, { type: 'text', text: prompt }] };
    const r = await correr(p, clave, ['generate', '--body', '@-', '--stream=false'], JSON.stringify(cuerpo), espera * margen, alLanzar);
    seguir();
    let j: any = null;
    // La respuesta va por la salida normal y los errores, por la otra.
    try { j = JSON.parse(r.codigo === 0 ? r.salida : r.error); } catch { /* cortado o sin respuesta */ }
    if (r.codigo === 0 && j?.status === 'completed') {
      sinUsoHasta = 0;
      const texto = (j.steps ?? []).filter((s: any) => s.type === 'model_output').flatMap((s: any) => s.content ?? []).map((c: any) => c.text ?? '').join('');
      let dado: any = null;
      try { dado = JSON.parse(texto); } catch { motivo = 'contestó algo que no se entiende'; }
      // Google cuenta el vídeo aunque la respuesta no sirva.
      if (!subido) db.prepare('INSERT INTO tendencias_gemini (dia, segundos) VALUES (?, ?) ON CONFLICT (dia) DO UPDATE SET segundos = segundos + excluded.segundos').run(dia(), Math.round(segundos ?? medir?.(dado) ?? 0));
      if (dado) return dado;
      continue;
    }
    const estado = j?.status_code;
    if (claveMala(j)) throw new SinGemini(RECHAZADA);
    if (estado === 429) agotado = true;
    motivo = estado === 429 ? SIN_USO : estado === 403 ? (subido ? 'no puede abrir la copia subida' : 'no puede abrir este vídeo: solo ve los públicos') : estado >= 500 || r.codigo === null ? 'está saturado' : 'no ha contestado bien';
  }
  if (agotado) sinUsoHasta = Date.now() + 3600_000;
  throw new SinGemini(agotado ? SIN_USO : motivo, agotado);
}
