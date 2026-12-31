// Biblioteca de estilos (escenas.js dibujadas en el navegador): categorías, recomendaciones y vídeo real en los dos formatos.
// Claude simulado; voz, navegador y ffmpeg reales. npx tsx test/biblioteca.test.ts [estilo] [--conservar]   (por defecto: plano-tecnico)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { probarRetoque } from './retoque.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(dir, '../../..');
const elegido = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'plano-tecnico';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'biblioteca-'));
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(raiz, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-stickman.mjs'), FAKE_PROMPTS: '1',
});
const skills = path.join(process.env.PLATAFORMA_DATOS_REAL ?? path.join(raiz, 'datos'), 'skills');
const instalada = fs.existsSync(path.join(skills, 'stickman/venv'));
if (instalada) fs.symlinkSync(skills, path.join(tmp, 'datos/skills'), 'junction');
const { crearApp } = await import('../src/api/app.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => { const r = await app.fetch(new Request(`http://localhost${ruta}`, init)); return { status: r.status, json: await r.json().catch(() => null) as any }; };
const post = (ruta: string, b?: unknown) => pedir(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b ?? {}) });
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };

// --- Fichas y categorías ---
const grupos = (await pedir('/api/grupos')).json as any[];
const categorias = grupos.filter((g) => g.categoria);
const de = ((await pedir('/api/estilos')).json as any[]).filter((e) => categorias.some((g) => g.id === e.grupo));
ok('stickman no es una categoría de la biblioteca', !grupos.find((g) => g.id === 'stickman').categoria);
for (const g of categorias) ok(`la categoría «${g.nombre}» tiene cuatro estilos o más`, de.filter((e) => e.grupo === g.id).length >= 4);
if (instalada) ok('fichas sin errores', de.every((e) => { if (e.errores.length) console.log(e.id, e.errores); return !e.errores.length; }));
for (const g of categorias) ok(`miniatura de ${g.nombre}`, (await app.fetch(new Request(`http://localhost/api/grupos/${g.id}/miniatura`))).status === 200);
for (const e of de) {
  const c = path.join(raiz, 'estilos', e.id);
  ok(`${e.id}: guía, ejemplo, miniatura y los dos formatos`, ['ESTILO.md', 'ejemplo_escenas.js', 'estilo.js', 'miniatura.jpg'].every((f) => fs.existsSync(path.join(c, f))) && e.entrada === 'idea' && ['horizontal', 'vertical'].every((f) => (e.entrega?.formatos ?? ['horizontal', 'vertical']).includes(f)));
}
if (!instalada) { console.log('Motor sin instalar: se omite el vídeo real (python scripts/instalar_stickman.py)'); process.exit(fallos ? 1 : 0); }

// --- Vídeo real, de la idea al ZIP ---
const recomendaciones = 'Que suene cercano.\nNada de tecnicismos.';
const base = { idioma: 'es', voz: 'es-MX-DaliaNeural', horizontal: true, vertical: true, extras: { en: { horizontal: true, vertical: false, subtitulos: true, metadatos: true } }, estilo: { duracion: 10, duracion_short: 10 } };
ok('recomendaciones demasiado largas → 400', (await post('/api/proyectos', { estilo: elegido, origen: 'x', opciones: { ...base, recomendaciones: 'a'.repeat(3001) } })).status === 400);
const p = (await post('/api/proyectos', { estilo: elegido, origen: 'Cómo funciona por dentro', opciones: { ...base, recomendaciones } })).json;
const trabajo = path.join(tmp, 'proyectos', p.id, 'trabajo');
const fase = (d: any, n: string) => d.fases.find((f: any) => f.nombre === n);
async function esperar(cond: (d: any) => boolean, ms = 580000) {
  for (const t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 300))) {
    const d = (await pedir(`/api/proyectos/${p.id}`)).json;
    const mal = d.fases.find((f: any) => f.estado === 'error');
    if (mal) throw new Error(`${mal.nombre}: ${mal.mensaje}`);
    if (cond(d)) return d;
  }
  throw new Error('tiempo agotado');
}
let t0 = Date.now();
const lapso = () => { const s = Math.round((Date.now() - t0) / 1000); t0 = Date.now(); return `${s} s`; };
let d = await esperar((d) => !d.trabajando && fase(d, 'analisis').estado === 'esperando');
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar((d) => fase(d, 'guion').estado === 'esperando');
ok(`guion listo (${lapso()})`, d.opciones.recomendaciones === recomendaciones);
ok('las recomendaciones llegan a Claude y a umbra_opciones.json', fs.readFileSync(path.join(trabajo, 'prompts.log'), 'utf8').includes('> Nada de tecnicismos.') && JSON.parse(fs.readFileSync(path.join(trabajo, 'umbra_opciones.json'), 'utf8')).recomendaciones === recomendaciones);
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar((d) => fase(d, 'prueba').estado === 'esperando');
ok(`prueba en baja: vídeo y Short (${lapso()})`, fase(d, 'prueba').entregables.length === 2 && fase(d, 'prueba').entregables.every((e: any) => e.existe));
probarRetoque(ok, trabajo, true);
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar((d) => d.proyecto.estado === 'terminado');
ok(`entrega verificada: ZIP, vídeo y Short finales (${lapso()})`, fase(d, 'entrega').entregables.every((e: any) => e.existe));
ok('doblaje solo del formato pedido', fs.existsSync(path.join(trabajo, 'out/doblajes/en_video.m4a')) && !fs.existsSync(path.join(trabajo, 'out/doblajes/en_short.m4a')));

if (process.argv.includes('--conservar')) console.log('Carpeta:', trabajo);
else {
  // Primero la unión con la skill real, para no seguirla al borrar.
  fs.rmdirSync(path.join(tmp, 'datos/skills'));
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* base de datos abierta */ }
}
console.log(fallos ? `${fallos} fallos` : 'Todo bien');
process.exit(fallos ? 1 : 0);
