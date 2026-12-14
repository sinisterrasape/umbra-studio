// Muestras de voz (~10 s) para elegir el narrador: se generan con edge-tts la primera vez que se piden y se
// guardan en datos/muestras/<voz>.mp3.
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';
import { ejecutar } from '../util.js';
import { vozDe } from './opciones.js';

const DIR = path.join(DATOS_DIR, 'muestras');
const enCurso = new Map<string, Promise<string>>();

export function muestraDeVoz(id: string): Promise<string> {
  const v = vozDe(id);
  if (!v) return Promise.reject(new Error(`Voz desconocida: ${id}`));
  const destino = path.join(DIR, `${v.id}.mp3`);
  if (fs.existsSync(destino) && fs.statSync(destino).size > 0) return Promise.resolve(destino);
  const ya = enCurso.get(v.id);
  if (ya) return ya;
  const trabajo = (async () => {
    fs.mkdirSync(DIR, { recursive: true });
    const tmp = `${destino}.tmp.mp3`;
    const texto = v.idioma.muestra.replaceAll('{n}', v.nombre);
    let ultimo = '';
    // edge-tts a veces responde «No audio received»: unos reintentos antes de rendirse
    for (let intento = 0; intento < 3; intento++) {
      const r = await ejecutar('python', ['-m', 'edge_tts', '--voice', v.id, '--rate', v.idioma.velocidad, '--text', texto, '--write-media', tmp], { timeoutMs: 60000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
      if (r.codigo === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size > 0) {
        fs.renameSync(tmp, destino);
        return destino;
      }
      ultimo = ((r.error || r.salida).trim().split(/\r?\n/).at(-1) ?? '').replace(/^[\w.]+(Error|Exception):\s*/, '').slice(0, 160);
      fs.rmSync(tmp, { force: true });
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    throw new Error(/No module named/i.test(ultimo) ? 'Falta edge-tts: python -m pip install edge-tts' : `No se pudo generar la muestra de ${v.nombre}: ¿sin internet o voz no disponible en edge-tts? (${ultimo})`);
  })().finally(() => enCurso.delete(v.id));
  enCurso.set(v.id, trabajo);
  return trabajo;
}
