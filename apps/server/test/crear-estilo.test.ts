// Crea un proyecto real de un estilo (por defecto 100vs100) hasta la primera pausa, con el simulador de claude.
// npx tsx test/crear-estilo.test.ts [estilo]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'crear-'));
Object.assign(process.env, {
  PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'),
});
const { crearApp } = await import('../src/api/app.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => (await app.fetch(new Request(`http://localhost${ruta}`, init))).json() as Promise<any>;
const video = path.join(tmp, 'ref.mp4');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=25', '-t', '4', '-pix_fmt', 'yuv420p', video]);
const p = await pedir('/api/proyectos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estilo: process.argv[2] ?? '100vs100', origen: video }) });
if (p.error) { console.log('✘', p.error); process.exit(1); }
const t0 = Date.now();
let d: any;
do {
  await new Promise((r) => setTimeout(r, 2000));
  d = await pedir(`/api/proyectos/${p.id}`);
} while (d.fases[0].estado === 'en_curso' || d.fases[0].estado === 'pendiente' || d.trabajando && d.fases[1].estado !== 'esperando');
console.log(`${Math.round((Date.now() - t0) / 1000)} s ·`, d.fases.map((f: any) => `${f.nombre}=${f.estado}`).join(' '));
for (const e of d.eventos.filter((e: any) => e.tipo === 'trabajo' && e.datos.estado !== 'cola')) console.log(e.datos.estado === 'ok' ? '✔' : '✘', e.datos.nombre, e.datos.estado === 'ok' ? '' : e.datos.resumen);
const trabajo = path.join(p.carpeta, 'trabajo');
console.log(['package.json', 'ESTADO.md', 'node_modules/remotion', 'src/story/guion.ts'].map((f) => `${fs.existsSync(path.join(trabajo, f)) ? '✔' : '✘'} ${f}`).join('  '));
console.log('carpeta:', p.carpeta);
process.exit(d.fases[0].estado === 'hecha' ? 0 : 1);
