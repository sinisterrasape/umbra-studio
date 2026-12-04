// Prueba de la fase de entrada: npx tsx test/entrada.test.ts [link]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { prepararEntrada } = await import('../src/ingest/entrada.js');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'entrada-'));
const link = process.argv[2];

// Archivo local: vídeo de prueba generado con ffmpeg (con audio).
const local = path.join(base, 'prueba local.mp4');
const { ejecutar } = await import('../src/util.js');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '6', '-pix_fmt', 'yuv420p', '-shortest', local]);
for (const [nombre, origen] of [['local', local], ...(link ? [['link', link]] : [])]) {
  const carpeta = path.join(base, nombre);
  fs.mkdirSync(carpeta);
  try {
    const d = await prepararEntrada({ origen, carpeta, carpetaLogs: carpeta, aviso: (t) => console.log('  ·', t) });
    const fotos = fs.readdirSync(path.join(carpeta, 'fotogramas')).length;
    console.log('✔', nombre, JSON.stringify(d), `fotogramas=${fotos}`, fs.existsSync(path.join(carpeta, 'hoja_fotogramas.jpg')) ? 'hoja ok' : 'SIN hoja');
    console.log(fs.readFileSync(path.join(carpeta, 'transcripcion.txt'), 'utf8').split('\n').slice(0, 5).join('\n'));
  } catch (e) {
    console.log('✘', nombre, e);
    process.exitCode = 1;
  }
}
console.log('carpeta:', base);
