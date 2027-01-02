// Muestras de voz (~10 s) para elegir el narrador, o una frase del usuario: se generan con edge-tts (las clonadas, con
// su motor) la primera vez que se piden y se guardan en datos/muestras/.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';
import { ejecutar } from '../util.js';
import { decir } from '../voces/clones.js';
import { vozDe } from './opciones.js';

const DIR = path.join(DATOS_DIR, 'muestras');
const enCurso = new Map<string, Promise<string>>();

export const MAX_FRASE = 300;
/** A la vez, y cuántas frases propias se guardan: cada una es un archivo nuevo. */
const A_LA_VEZ = 6, GUARDADAS = 200;
function hacerSitio() {
  const propias = fs.readdirSync(DIR).filter((f) => /\.[0-9a-f]{12}\.mp3$/.test(f)).map((f) => path.join(DIR, f));
  if (propias.length <= GUARDADAS) return;
  for (const { f } of propias.map((f) => ({ f, t: fs.statSync(f).mtimeMs })).sort((a, b) => a.t - b.t).slice(0, propias.length - GUARDADAS)) fs.rmSync(f, { force: true });
}

export function muestraDeVoz(id: string, codigo?: string, frase?: string): Promise<string> {
  const v = vozDe(id, codigo);
  if (!v) return Promise.reject(new Error(`Voz desconocida: ${id}`));
  const propia = frase?.trim().slice(0, MAX_FRASE);
  const texto = propia || v.idioma.muestra.replaceAll('{n}', v.nombre);
  if (v.clonada) return decir(id, texto, v.idioma.codigo).then((d) => d.ruta);
  const destino = path.join(DIR, `${v.id}.${propia ? createHash('sha1').update(propia).digest('hex').slice(0, 12) : v.idioma.codigo}.mp3`);
  if (fs.existsSync(destino) && fs.statSync(destino).size > 0) return Promise.resolve(destino);
  const ya = enCurso.get(destino);
  if (ya) return ya;
  if (enCurso.size >= A_LA_VEZ) return Promise.reject(new Error('Ya se están preparando varias muestras: espera un momento'));
  const trabajo = (async () => {
    fs.mkdirSync(DIR, { recursive: true });
    const tmp = `${destino}.tmp.mp3`;
    let ultimo = '';
    // edge-tts a veces responde «No audio received»: unos reintentos antes de rendirse
    for (let intento = 0; intento < 3; intento++) {
      const r = await ejecutar('python', ['-m', 'edge_tts', '--voice', v.id, `--rate=${v.idioma.velocidad}`, `--text=${texto}`, '--write-media', tmp], { timeoutMs: 60000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
      if (r.codigo === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size > 0) {
        fs.renameSync(tmp, destino);
        if (propia) hacerSitio();
        return destino;
      }
      ultimo = ((r.error || r.salida).trim().split(/\r?\n/).at(-1) ?? '').replace(/^[\w.]+(Error|Exception):\s*/, '').slice(0, 160);
      fs.rmSync(tmp, { force: true });
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    throw new Error(/No module named/i.test(ultimo) ? 'Falta edge-tts: python -m pip install edge-tts' : `No se pudo generar la muestra de ${v.nombre}: ¿sin internet o voz no disponible en edge-tts? (${ultimo})`);
  })().finally(() => enCurso.delete(destino));
  enCurso.set(destino, trabajo);
  return trabajo;
}
