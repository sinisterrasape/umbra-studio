// Opciones de entrega por vídeo (idioma, voz, formatos, idiomas adicionales): se guardan, llegan a Claude y a
// umbra_opciones.json, saltan los comandos y entregables que no tocan, rehacen la fase que espera aprobación y
// se bloquean al aprobar la prueba: npx tsx test/opciones.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'opciones-'));
const est = path.join(tmp, 'estilos/prueba');
for (const d of ['skill', 'plantilla', 'fases']) fs.mkdirSync(path.join(est, d), { recursive: true });
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'Nada');
const toca = (f: string) => `node -e "require('fs').writeFileSync('${f}','x')"`;
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({
  id: 'prueba', nombre: 'Prueba', descripcion: 'x', skill: 'skill', plantilla: 'plantilla',
  fases: {
    guion: { titulo: 'Guion', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md' },
    prueba: { titulo: 'Prueba', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md',
      local: [{ comando: toca('largo.txt'), si: 'horizontal' }, { comando: toca('short.txt'), si: 'vertical' }],
      entregables: [{ ruta: 'largo.txt', si: 'horizontal' }, { ruta: 'short.txt', si: 'vertical' }] },
    entrega: { titulo: 'Entrega', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', pausa: false,
      local: [{ comando: toca('doblaje.txt'), si: 'doblaje' }, { comando: toca('solo.txt'), si: '!extras' }, toca('zip.txt')] },
  },
}));
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), FAKE_PROMPTS: '1',
});
const { crearApp } = await import('../src/api/app.js');
const { validarEstilo } = await import('../src/estilos/cargador.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const llamar = async (ruta: string, metodo = 'GET', b?: unknown) => {
  const r = await app.fetch(new Request(`http://localhost${ruta}`, b === undefined ? { method: metodo } : { method: metodo, headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }));
  return { status: r.status, datos: await r.json() as any };
};
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const fase = (d: any, n: string) => d.fases.find((f: any) => f.nombre === n);
async function esperar(id: string, cond: (d: any) => boolean) {
  for (const t = Date.now(); Date.now() - t < 60000;) {
    const d = (await llamar(`/api/proyectos/${id}`)).datos;
    if (!d.trabajando && cond(d)) return d;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('tiempo agotado');
}

ok('condición desconocida → error de estilo', validarEstilo({ id: 'x', nombre: 'x', skill: '.', fases: { a: { modelo: 'haiku', esfuerzo: 'low', instrucciones: '.', local: [{ comando: 'x', si: 'cuadrado' }] } } }, path.join(tmp, 'x')).some((e) => /cuadrado/.test(e)));
const cat = (await llamar('/api/idiomas')).datos;
ok(`catálogo: ${cat.idiomas.length} idiomas, ≤5 voces cada uno`, cat.idiomas.length === 11 && cat.idiomas.every((i: any) => i.voces.length >= 2 && i.voces.length <= 5));

const video = path.join(tmp, 'ref.mp4');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-t', '2', '-pix_fmt', 'yuv420p', video]);
ok('sin formatos → 400', (await llamar('/api/proyectos', 'POST', { estilo: 'prueba', origen: video, opciones: { horizontal: false, vertical: false } })).status === 400);
ok('voz de otro idioma → 400', (await llamar('/api/proyectos', 'POST', { estilo: 'prueba', origen: video, opciones: { idioma: 'en', voz: 'es-MX-JorgeNeural' } })).status === 400);

const p = (await llamar('/api/proyectos', 'POST', { estilo: 'prueba', origen: video, opciones: { idioma: 'en', voz: 'en-GB-RyanNeural', horizontal: true, vertical: false, extras: {} } })).datos;
let d = await esperar(p.id, (d) => fase(d, 'guion').estado === 'esperando');
const trabajo = path.join(d.proyecto.carpeta, 'trabajo');
const archivo = () => JSON.parse(fs.readFileSync(path.join(trabajo, 'umbra_opciones.json'), 'utf8'));
ok('umbra_opciones.json con idioma y voz', archivo().idioma === 'en' && archivo().voz === 'en-GB-RyanNeural' && archivo().idiomas.en.carpeta === '01_Ingles');
ok('el prompt de Claude lleva las opciones', /Idioma principal: Inglés \(en\)/.test(fs.readFileSync(path.join(trabajo, 'prompts.log'), 'utf8')));
ok('opciones editables antes de la prueba', d.opcionesEditables === true);

// Cambiar opciones mientras el guion espera aprobación → se rehace el guion con un comentario
const nuevas = { idioma: 'es', voz: 'es-MX-JorgeNeural', horizontal: true, vertical: true, extras: { en: { horizontal: true, vertical: true, subtitulos: true, metadatos: true }, fr: { horizontal: false, vertical: false, subtitulos: true, metadatos: false } } };
const c = await llamar(`/api/proyectos/${p.id}/opciones`, 'PUT', nuevas);
ok(`cambiar opciones → rehace «${c.datos.rehecha}»`, c.status === 200 && c.datos.rehecha === 'guion');
d = await esperar(p.id, (d) => fase(d, 'guion').estado === 'esperando' && fase(d, 'guion').rondas === 2);
ok('el comentario de rehacer explica antes y ahora', /Antes:[\s\S]*Inglés[\s\S]*Ahora:[\s\S]*Español/.test(fs.readFileSync(path.join(trabajo, 'prompts.log'), 'utf8')));
ok('umbra_opciones.json al día (fr solo subtítulos)', archivo().idiomas.fr?.subtitulos === true && archivo().idiomas.fr?.horizontal === false && archivo().formatos.vertical === true);

await llamar(`/api/proyectos/${p.id}/aprobar`, 'POST');
d = await esperar(p.id, (d) => fase(d, 'prueba').estado === 'esperando');
ok('prueba: hizo largo y short', fs.existsSync(path.join(trabajo, 'largo.txt')) && fs.existsSync(path.join(trabajo, 'short.txt')));
// quitar el Short antes de aprobar la prueba → se rehace, ya sin el comando del Short
fs.rmSync(path.join(trabajo, 'short.txt'));
const sinShort = { ...nuevas, vertical: false };
ok('quitar el Short rehace la prueba', (await llamar(`/api/proyectos/${p.id}/opciones`, 'PUT', sinShort)).datos.rehecha === 'prueba');
d = await esperar(p.id, (d) => fase(d, 'prueba').estado === 'esperando' && fase(d, 'prueba').rondas === 2);
ok('sin Short: no se renderiza ni se exige short.txt', !fs.existsSync(path.join(trabajo, 'short.txt')) && fase(d, 'prueba').entregables.length === 1);
ok('extras: el audio del Short se quita solo al quitar el formato', archivo().idiomas.en.vertical === false);

await llamar(`/api/proyectos/${p.id}/aprobar`, 'POST');
d = await esperar(p.id, (d) => d.proyecto.estado === 'terminado' || fase(d, 'entrega').estado === 'error');
ok('entrega: doblaje sí, «!extras» no, zip sí', fs.existsSync(path.join(trabajo, 'doblaje.txt')) && !fs.existsSync(path.join(trabajo, 'solo.txt')) && fs.existsSync(path.join(trabajo, 'zip.txt')));
ok('tras aprobar la prueba ya no se pueden cambiar', d.opcionesEditables === false && (await llamar(`/api/proyectos/${p.id}/opciones`, 'PUT', nuevas)).status === 400);

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo OK');
process.exit(fallos ? 1 : 0);
