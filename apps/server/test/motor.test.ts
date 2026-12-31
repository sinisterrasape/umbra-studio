// Prueba del motor de fases con el simulador de claude y un estilo de prueba: npx tsx test/motor.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'motor-'));
for (const d of ['estilos/prueba/skill', 'estilos/prueba/plantilla', 'estilos/prueba/fases', 'proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(tmp, 'estilos/prueba/plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/fases/a.md'), 'Escribe analisis.md');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/fases/b.md'), 'Nada');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/estilo.json'), JSON.stringify({
  id: 'prueba', nombre: 'Prueba', descripcion: 'x', skill: 'skill', plantilla: 'plantilla',
  fases: {
    analisis: { titulo: 'Análisis', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', documento: 'analisis.md' },
    render: { titulo: 'Render', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/b.md', pausa: false, recurso: 'gpu',
      local: ['ffmpeg -y -hide_banner -f lavfi -i testsrc2=size=320x240:rate=25 -t 2 -pix_fmt yuv420p out.mp4'],
      verificar: 'ffprobe -v error out.mp4', entregables: ['out.mp4'] },
  },
}));
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'),
});
const { crearApp } = await import('../src/api/app.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => { const r = await app.fetch(new Request(`http://localhost${ruta}`, init)); return { status: r.status, json: await r.json().catch(() => null) as any }; };
const post = (ruta: string, b?: unknown) => pedir(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b ?? {}) });
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
async function esperar(id: string, cond: (d: any) => boolean, ms = 60000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const d = (await pedir(`/api/proyectos/${id}`)).json;
    if (cond(d)) return d;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('tiempo agotado');
}
const faseDe = (d: any, n: string) => d.fases.find((f: any) => f.nombre === n);

const video = path.join(tmp, 'ref.mp4');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=25', '-t', '4', '-pix_fmt', 'yuv420p', video]);
const estilos = (await pedir('/api/estilos')).json;
ok(`galería: ${estilos.map((e: any) => e.id)}`, estilos.length === 1 && estilos[0].errores.length === 0);

const p = (await post('/api/proyectos', { estilo: 'prueba', origen: video })).json;
ok(`proyecto creado ${p.id}`, !!p.id);
let d = await esperar(p.id, (d) => !d.trabajando && faseDe(d, 'analisis').estado === 'esperando');
ok('un archivo propio: pregunta antes de seguir sin Gemini', faseDe(d, 'analisis').etapa === 'mirar');
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar(p.id, (d) => !d.trabajando && faseDe(d, 'analisis').etapa === 'aprobar');
ok('entrada hecha → análisis en pausa esperando aprobación', faseDe(d, 'entrada').estado === 'hecha');
ok('documento analisis.md servido', (await app.fetch(new Request(`http://localhost/api/proyectos/${p.id}/archivo?ruta=analisis.md`))).status === 200);
const sesion1 = faseDe(d, 'analisis').sesion_id;

ok('cambios con texto vacío → 400', (await post(`/api/proyectos/${p.id}/cambios`, { texto: ' ' })).status === 400);
await post(`/api/proyectos/${p.id}/cambios`, { texto: 'Hazlo más corto' });
d = await esperar(p.id, (d) => !d.trabajando && faseDe(d, 'analisis').estado === 'esperando' && faseDe(d, 'analisis').rondas === 2);
ok('pedir cambios usa --resume (misma sesión)', faseDe(d, 'analisis').sesion_id === sesion1);
ok('evento del usuario guardado', d.eventos.some((e: any) => e.tipo === 'usuario' && e.datos.texto === 'Hazlo más corto'));

// Límite de uso simulado en la siguiente fase
process.env.FAKE_MODO = 'limite';
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar(p.id, (d) => faseDe(d, 'render').estado === 'limite');
ok(`límite → fase en pausa: «${faseDe(d, 'render').mensaje.slice(0, 70)}…»`, true);
delete process.env.FAKE_MODO;
await post(`/api/proyectos/${p.id}/reintentar`);
d = await esperar(p.id, (d) => d.proyecto.estado === 'terminado');
ok('reintentar → comandos locales, verificar y entregable → proyecto terminado', faseDe(d, 'render').entregables[0].existe);
const r = await app.fetch(new Request(`http://localhost/api/proyectos/${p.id}/archivo?ruta=out.mp4`, { headers: { range: 'bytes=0-99' } }));
ok(`vídeo con Range → ${r.status}`, r.status === 206);
ok('ruta fuera del proyecto → 404', (await pedir(`/api/proyectos/${p.id}/archivo?ruta=../../datos/plataforma.db`)).status === 404);
console.log('tipos de eventos:', [...new Set(d.eventos.map((e: any) => e.tipo))].join(', '));
process.exit(fallos ? 1 : 0);
