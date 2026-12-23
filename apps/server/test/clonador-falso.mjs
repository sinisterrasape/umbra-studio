// Simula scripts/clonar.py para las pruebas: mismo protocolo, un tono en lugar de voz.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
const tono = (f, s) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=220:duration=${s}:sample_rate=48000`, f]);
for await (const l of readline.createInterface({ input: process.stdin })) {
  const p = JSON.parse(l);
  if (process.env.CLONADOR_LOG) appendFileSync(process.env.CLONADOR_LOG, l + '\n');
  let r;
  if (p.op === 'referencia') { tono(path.join(p.carpeta, 'ref.wav'), 9); r = { ok: true, texto: 'Hola, esta es mi voz.', idioma: 'es', usado: 9, duracion: 12, limpieza: 40, avisos: [] }; }
  else if (/FALLA/.test(p.texto)) r = { ok: false, error: 'fallo simulado' };
  else {
    const ps = p.texto.split(' ');
    tono(p.salida, ps.length * 0.5);
    r = { ok: true, fiel: 1, duracion: ps.length * 0.5, palabras: ps.map((x, i) => [i * 0.5, i * 0.5 + 0.5, x.replace(/[.,¿?¡!]/g, '')]) };
  }
  process.stdout.write('@@' + JSON.stringify(r) + '\n');
}
