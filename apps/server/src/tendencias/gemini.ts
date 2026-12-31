// Gemini ve un vídeo público de YouTube entero, con su movimiento y su sonido, a partir del enlace: no se baja nada.
// Con el programa oficial de Google «gemini-api» y la clave de cada persona, que solo se le pasa a ese programa.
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
export class SinGemini extends Error {}

/** Cuantos menos fotogramas por segundo, menos gasta: así un vídeo largo cabe en el límite por minuto de la clave gratis. */
export const fotogramas = (segundos: number) => (segundos <= 1200 ? 1 : segundos <= 3600 ? 0.25 : 0.1);

/**
 * Hace una pregunta sobre un vídeo y devuelve el objeto que pide el esquema. «segundos»: lo que dura, o null si no se sabe; entonces
 * «medir» lo saca de la respuesta para apuntar el gasto. «margen»: cuántas veces más se espera, para respuestas largas.
 * «tramo»: mira solo ese trozo, con más imágenes por segundo y más calidad; se apunta lo que dura el trozo.
 */
export async function mirarVideo(id: string, segundos: number | null, prompt: string, esquema: object, alLanzar: AlLanzar, seguir: () => void, { margen = 1, medir, tramo }: { margen?: number; medir?: (j: any) => number; tramo?: { desde: number; hasta: number; fps: number } } = {}): Promise<any> {
  const p = programa(), clave = leerClaves().gemini;
  if (!p) throw new SinGemini('falta instalar gemini-api');
  if (!clave) throw new SinGemini('falta tu clave de Gemini');
  if (tramo) segundos = tramo.hasta - tramo.desde;
  if (usados() + (segundos ?? 0) > TOPE_DIA) throw new SinGemini('con este vídeo se pasan las 8 horas diarias de la clave gratis');
  let motivo = '';
  for (const [model, espera] of MODELOS) {
    seguir();
    const cuerpo = { model, store: false, response_format: { type: 'text', mime_type: 'application/json', schema: esquema }, input: [
      { type: 'video', uri: `https://www.youtube.com/watch?v=${id}`, resolution: tramo ? 'high' : 'low',
        processing: tramo ? { type: 'static', fps: tramo.fps, start_offset: `${tramo.desde}s`, end_offset: `${tramo.hasta}s` } : { type: 'static', fps: fotogramas(segundos ?? 3600) } }, { type: 'text', text: prompt }] };
    const r = await new Promise<{ codigo: number | null; salida: string; error: string }>((fin) => {
      const h = spawn(p.cmd, [...p.previos, 'generate', '--body', '@-', '--stream=false', '--no-interactive', '-o', 'json'], {
        windowsHide: true, env: { ...process.env, GEMINI_API_KEY: clave, GEMINI_ACCESS_TOKEN: undefined, GOOGLE_API_KEY: undefined } });
      let salida = '', error = '';
      const reloj = setTimeout(() => h.kill(), espera * margen * 1000), cerrar = (codigo: number | null) => { clearTimeout(reloj); alLanzar(null); fin({ codigo, salida, error }); };
      h.stdout.setEncoding('utf8').on('data', (d) => { salida += d; });
      h.stderr.setEncoding('utf8').on('data', (d) => { error = (error + d).slice(-20000); });
      h.stdin.on('error', () => { /* se cerró antes de leer: lo dice el código */ }).end(JSON.stringify(cuerpo));
      h.on('error', () => cerrar(-1)).on('close', cerrar);
      alLanzar(h);
    });
    seguir();
    let j: any = null;
    // La respuesta va por la salida normal y los errores, por la otra.
    try { j = JSON.parse(r.codigo === 0 ? r.salida : r.error); } catch { /* cortado o sin respuesta */ }
    if (r.codigo === 0 && j?.status === 'completed') {
      const texto = (j.steps ?? []).filter((s: any) => s.type === 'model_output').flatMap((s: any) => s.content ?? []).map((c: any) => c.text ?? '').join('');
      let dado: any = null;
      try { dado = JSON.parse(texto); } catch { motivo = 'contestó algo que no se entiende'; }
      // Google cuenta el vídeo aunque la respuesta no sirva.
      db.prepare('INSERT INTO tendencias_gemini (dia, segundos) VALUES (?, ?) ON CONFLICT (dia) DO UPDATE SET segundos = segundos + excluded.segundos').run(dia(), Math.round(segundos ?? medir?.(dado) ?? 0));
      if (dado) return dado;
      continue;
    }
    const estado = j?.status_code;
    if (estado === 401 || (estado === 400 && /api key/i.test(j?.message ?? ''))) throw new SinGemini('Google rechaza tu clave: ponla otra vez en Ajustes');
    motivo = estado === 429 ? 'se ha acabado el uso gratis por ahora' : estado === 403 ? 'no puede abrir este vídeo: solo ve los públicos' : estado >= 500 || r.codigo === null ? 'está saturado' : 'no ha contestado bien';
  }
  throw new SinGemini(motivo);
}
