// Prueba de la cola con ffmpeg real: npx tsx test/cola.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { encolar, estadoCola } = await import('../src/jobs/cola.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cola-'));
const t0 = Date.now();
const gen = (n: number, recurso: 'gpu' | 'cpu') => encolar({
  nombre: `ffmpeg-${recurso}-${n}`, recurso, cwd: dir, carpetaLogs: dir,
  comando: ['ffmpeg', '-y', '-hide_banner', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30', '-t', '3', '-pix_fmt', 'yuv420p', `${recurso}${n}.mp4`],
}).then((r) => ({ ...r, n, recurso, t: Date.now() - t0 }));

const promesas = [gen(1, 'gpu'), gen(2, 'gpu'), gen(3, 'cpu'), gen(4, 'cpu'), gen(5, 'cpu')];
console.log('al encolar:', JSON.stringify(estadoCola().ocupados), 'en cola:', estadoCola().enCola.length);
const rs = await Promise.all(promesas);
for (const r of rs) console.log(r.ok ? '✔' : '✘', r.recurso, r.n, `${r.t} ms`, fs.existsSync(path.join(dir, `${r.recurso}${r.n}.mp4`)) ? 'mp4 ok' : 'SIN mp4', '\n   resumen:', r.resumen.split('\n').slice(-1)[0]);
const mal = await encolar({ nombre: 'falla', cwd: dir, carpetaLogs: dir, comando: 'ffmpeg -hide_banner -i no_existe.mp4 x.mp4' });
console.log(!mal.ok ? '✔' : '✘', 'comando que falla → ok=false, código', mal.codigo, '|', mal.resumen.split('\n').slice(-1)[0]);
const { db } = await import('../src/db.js');
const [g1, g2] = rs.filter((r) => r.recurso === 'gpu').map((r) => db.prepare('SELECT inicio, fin FROM trabajos WHERE id = ?').get(r.id) as { inicio: string; fin: string });
const serie = g2.inicio >= g1.fin;
console.log(serie ? '✔' : '✘', `los dos trabajos de GPU fueron en serie (fin 1: ${g1.fin}, inicio 2: ${g2.inicio})`);
process.exit(rs.every((r) => r.ok) && !mal.ok && serie ? 0 : 1);
