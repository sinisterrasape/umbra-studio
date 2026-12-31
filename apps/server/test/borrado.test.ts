// Borrado completo de proyectos y protección de rutas: npx tsx test/borrado.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'borrado-'));
const est = path.join(tmp, 'estilos/demo');
for (const d of ['skill', 'plantilla', 'fases']) fs.mkdirSync(path.join(est, d), { recursive: true });
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'x');
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({ id: 'demo', nombre: 'Demo', descripcion: '', skill: 'skill', plantilla: 'plantilla',
  fases: { analisis: { modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', documento: 'analisis.md' } } }));
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), CLAUDE_CONFIG_DIR: path.join(tmp, 'claude-config'),
});
const { crearApp } = await import('../src/api/app.js');
const { carpetaSeguraDeProyecto } = await import('../src/proyectos/borrado.js');
const { db } = await import('../src/db.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => { const r = await app.fetch(new Request(`http://localhost${ruta}`, init)); return { status: r.status, json: await r.json() as any }; };
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const filas = (id: string) => ['proyectos', 'fases', 'eventos', 'trabajos'].reduce((n, t) => n + (db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE ${t === 'proyectos' ? 'id' : 'proyecto_id'} = ?`).get(id) as { n: number }).n, 0);
const esperar = async (id: string, cond: (d: any) => boolean) => { for (let i = 0; i < 200; i++) { const d = (await pedir(`/api/proyectos/${id}`)).json; if (cond(d)) return d; await new Promise((r) => setTimeout(r, 200)); } throw new Error('tiempo'); };
const video = path.join(tmp, 'ref.mp4');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-t', '2', '-pix_fmt', 'yuv420p', video]);
const crear = async () => (await pedir('/api/proyectos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estilo: 'demo', origen: video }) })).json;

// 1. Proyecto en pausa: borrado completo (carpeta, historial de Claude, filas) sin tocar lo de al lado.
const p1 = await crear();
await esperar(p1.id, (d) => d.fases[1].estado === 'esperando');
const historial = path.join(tmp, 'claude-config', 'projects', path.join(p1.carpeta, 'trabajo').replace(/[^A-Za-z0-9]/g, '-'));
const vecino = path.join(tmp, 'claude-config', 'projects', 'otro-proyecto');
for (const d of [historial, vecino]) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'sesion.jsonl'), '{}'); }
const otro = await crear();
await esperar(otro.id, (d) => d.fases[1].estado === 'esperando');
const tam = (await pedir(`/api/proyectos/${p1.id}/tamano`)).json;
ok(`tamaño antes de borrar: ${tam.archivos} archivos, ${tam.bytes} bytes`, tam.archivos > 5 && tam.bytes > 0);
const r1 = await pedir(`/api/proyectos/${p1.id}`, { method: 'DELETE' });
ok(`DELETE → ${r1.status}`, r1.status === 200 && r1.json.ok);
ok('carpeta del proyecto borrada', !fs.existsSync(p1.carpeta));
ok('historial de Claude del proyecto borrado', !fs.existsSync(historial));
ok('historial de otro proyecto intacto', fs.existsSync(path.join(vecino, 'sesion.jsonl')));
ok('sin filas en la base de datos', filas(p1.id) === 0);
ok('el otro proyecto sigue intacto', fs.existsSync(otro.carpeta) && filas(otro.id) > 0);
ok('carpeta de proyectos intacta', fs.existsSync(path.join(tmp, 'proyectos')));
ok('la lista ya no lo incluye', !(await pedir('/api/proyectos')).json.some((p: any) => p.id === p1.id));

// 2. Proyecto trabajando (Claude simulado tarda 8 s): se detiene y se borra.
process.env.FAKE_ESPERA = '8000';
const p2 = await crear();
await esperar(p2.id, (d) => d.fases[1].estado === 'esperando' && !d.trabajando);
await pedir(`/api/proyectos/${p2.id}/aprobar`, { method: 'POST' });
await esperar(p2.id, (d) => d.fases[1].estado === 'en_curso' && d.trabajando);
const t0 = Date.now();
const r2 = await pedir(`/api/proyectos/${p2.id}`, { method: 'DELETE' });
delete process.env.FAKE_ESPERA;
ok(`proyecto trabajando: detenido y borrado en ${Date.now() - t0} ms`, r2.status === 200 && !fs.existsSync(p2.carpeta) && filas(p2.id) === 0);
await new Promise((r) => setTimeout(r, 1500));
ok('no aparecen eventos huérfanos después', filas(p2.id) === 0);

// 3. Rutas manipuladas: se rechazan y no se borra nada.
const base = path.join(tmp, 'proyectos');
const intento = (n: string, p: { id: string; carpeta: string }) => {
  try { carpetaSeguraDeProyecto(p, base); ok(`${n}: rechazado`, false); } catch (e) { ok(`${n}: rechazado (${(e as Error).message.slice(0, 60)}…)`, true); }
};
intento('id «..»', { id: '..', carpeta: path.join(base, '..') });
intento('id vacío / carpeta de proyectos', { id: '', carpeta: base });
intento('carpeta guardada distinta (C:\\Windows)', { id: otro.id, carpeta: 'C:\\Windows' });
intento('id con separador', { id: `${otro.id}\\..\\..`, carpeta: path.join(base, otro.id, '..', '..') });
const fuera = path.join(tmp, 'fuera');
fs.mkdirSync(fuera);
fs.writeFileSync(path.join(fuera, 'importante.txt'), 'no borrar');
fs.symlinkSync(fuera, path.join(base, 'trampa'), 'junction'); // unión en Windows, enlace en Mac
intento('unión o enlace que apunta fuera', { id: 'trampa', carpeta: path.join(base, 'trampa') });
db.prepare("INSERT INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, creado) VALUES ('trampa', 't', 'demo', '', 'archivo', ?, '')").run(path.join(base, 'trampa'));
const r3 = await pedir('/api/proyectos/trampa', { method: 'DELETE' });
ok(`DELETE de la unión → ${r3.status} y el archivo de fuera sigue ahí`, r3.status === 400 && fs.existsSync(path.join(fuera, 'importante.txt')));
db.prepare("UPDATE proyectos SET carpeta = ? WHERE id = ?").run('C:\\Windows', otro.id);
const r4 = await pedir(`/api/proyectos/${otro.id}`, { method: 'DELETE' });
ok(`DELETE con carpeta manipulada en la base de datos → ${r4.status}, nada borrado`, r4.status === 400 && filas(otro.id) > 0 && fs.existsSync(otro.carpeta));
ok('borrar un proyecto que no existe → 400', (await pedir('/api/proyectos/no-existe', { method: 'DELETE' })).status === 400);
fs.rmSync(path.join(base, 'trampa'));
process.exit(fallos ? 1 : 0);
