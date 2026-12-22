// Estilos Stickman: grupos de la galería, skill compartida en «{datos}», entrada «idea» y vídeo real de punta a punta.
// Claude simulado, voz y ffmpeg reales (~3 min): npx tsx test/stickman.test.ts
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(dir, '../../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stickman-'));
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(raiz, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-stickman.mjs'), FAKE_PROMPTS: '1',
});
const { crearApp } = await import('../src/api/app.js');
const { validarEstilo } = await import('../src/estilos/cargador.js');
const app = crearApp();
const pedir = async (ruta: string, init?: RequestInit) => { const r = await app.fetch(new Request(`http://x${ruta}`, init)); return { status: r.status, json: await r.json().catch(() => null) as any }; };
const post = (ruta: string, b?: unknown) => pedir(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b ?? {}) });
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const ids = ['stickman-b10', 'stickman-b3', 'stickman-b7', 'stickman-b8', 'stickman-b9'];
const enGrupo = async () => ((await pedir('/api/estilos')).json as any[]).filter((e) => e.grupo === 'stickman');

// --- Galería y skill compartida ---
let es = await enGrupo();
ok('hay cinco estilos en el grupo', JSON.stringify(es.map((e) => e.id).sort()) === JSON.stringify(ids));
ok('sin la skill: el error dice cómo instalarla', es.every((e) => e.errores.length === 1 && e.errores[0].includes('instalar_stickman.py')));
const g = (await pedir('/api/grupos')).json;
ok('grupo stickman con miniatura', g[0].id === 'stickman' && (await app.fetch(new Request('http://x/api/grupos/stickman/miniatura'))).status === 200);
ok('miniatura de un grupo que no existe → 404', (await pedir('/api/grupos/nada/miniatura')).status === 404);
ok('grupo no válido → error', validarEstilo({ ...es[0], grupo: 'a b' }, path.join(raiz, 'estilos', es[0].id)).some((e) => e.includes('grupo')));

const skills = path.join(process.env.PLATAFORMA_DATOS_REAL ?? path.join(raiz, 'datos'), 'skills');
if (!fs.existsSync(path.join(skills, 'stickman/venv'))) {
  console.log('Skill de Stickman sin instalar: se omite el vídeo real (python scripts/instalar_stickman.py)');
  process.exit(fallos ? 1 : 0);
}
fs.symlinkSync(skills, path.join(tmp, 'datos/skills'), 'junction');
es = await enGrupo();
ok('con la skill: fichas sin errores', es.every((e) => e.errores.length === 0));

// --- Entrada «idea» ---
ok('idea vacía → 400', (await post('/api/proyectos', { estilo: 'stickman-b7', origen: '  \n ' })).status === 400);
ok('idea demasiado larga → 400', (await post('/api/proyectos', { estilo: 'stickman-b7', origen: 'a '.repeat(10001) })).status === 400);
const extra = { horizontal: true, vertical: false, subtitulos: true, metadatos: true };
const idea = 'Por qué dejamos todo para mañana, y un truco muy sencillo para empezar hoy mismo sin pensarlo\n\nTono: "cercano"';
const p = (await post('/api/proyectos', { estilo: 'stickman-b7', origen: idea, opciones: { idioma: 'es', voz: 'es-MX-DaliaNeural', horizontal: true, vertical: true, extras: { en: extra }, estilo: { duracion: 10, duracion_short: 10 } } })).json;
ok(`título desde la idea, sin cortar palabras: «${p.titulo}»`, p.tipo_origen === 'idea' && /^Por qué dejamos .*…$/.test(p.titulo) && p.titulo.length <= 61);
const carpeta = path.join(tmp, 'proyectos', p.id), trabajo = path.join(carpeta, 'trabajo');
async function esperar(cond: (d: any) => boolean, ms = 120000, id = p.id) {
  for (const t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 300))) {
    const d = (await pedir(`/api/proyectos/${id}`)).json;
    const mal = d.fases.find((f: any) => f.estado === 'error');
    if (mal) throw new Error(`${mal.nombre}: ${mal.mensaje}`);
    if (cond(d)) return d;
  }
  throw new Error('tiempo agotado');
}
const fase = (d: any, n: string) => d.fases.find((f: any) => f.nombre === n);

// --- Guion → prueba → entrega ---
let d = await esperar((d) => fase(d, 'guion').estado === 'esperando');
ok('idea.md guarda el texto exacto', fs.readFileSync(path.join(carpeta, 'entrada/idea.md'), 'utf8').trim() === idea && d.entrada === 'idea');
ok('Claude recibe la ruta de la skill compartida', fs.readFileSync(path.join(trabajo, 'prompts.log'), 'utf8').includes(path.join(tmp, 'datos', 'skills', 'stickman')));
ok('guion para aprobar con tiempos reales', /Se dice[\s\S]*¿Mañana empiezo\?/.test(fs.readFileSync(path.join(trabajo, 'guion_para_aprobar.md'), 'utf8')));
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar((d) => fase(d, 'prueba').estado === 'esperando');
ok('prueba en baja: vídeo y Short', fase(d, 'prueba').entregables.length === 2 && fase(d, 'prueba').entregables.every((e: any) => e.existe));
await post(`/api/proyectos/${p.id}/aprobar`);
d = await esperar((d) => d.proyecto.estado === 'terminado');
ok('entrega verificada: ZIP, vídeo y Short finales', fase(d, 'entrega').entregables.every((e: any) => e.existe));
ok('doblaje al inglés solo del formato pedido', fs.existsSync(path.join(trabajo, 'out/doblajes/en_video.m4a')) && !fs.existsSync(path.join(trabajo, 'out/doblajes/en_short.m4a')));

// --- Imágenes que genera el usuario (B8) ---
const q = (await post('/api/proyectos', { estilo: 'stickman-b8', origen: 'Zeus y el secreto del templo', opciones: { idioma: 'es', voz: 'es-MX-JorgeNeural', horizontal: true, vertical: true, estilo: { duracion: 10, duracion_short: 10, segundos_imagen: 7 } } })).json;
const enQ = (cond: (d: any) => boolean) => esperar(cond, 120000, q.id);
const url = `/api/proyectos/${q.id}`, tq = path.join(tmp, 'proyectos', q.id, 'trabajo');
await enQ((d) => fase(d, 'guion').estado === 'esperando');
await post(`${url}/aprobar`);
d = await enQ((d) => fase(d, 'imagenes').estado === 'esperando');
let im = fase(d, 'imagenes').imagenes;
ok('pide tres imágenes con su prompt completo', im.length === 3 && im.every((x: any) => x.estado === 'falta') && im[2].prompt.includes('#FF00FF') && im[2].prompt.includes('exactly three'));
ok('las referencias se pueden descargar', (await app.fetch(new Request(`http://x${url}/archivo?ruta=${encodeURIComponent(im[2].referencias[0].archivo)}`))).status === 200);
ok('tras aprobar el guion ya no se cambian las opciones', d.opcionesEditables === false);
ok('sin las imágenes no se puede continuar', (await post(`${url}/aprobar`)).json.error?.startsWith('Faltan imágenes'));
const b8 = path.join(skills, 'stickman/directing-stickman-videos/assets/b8'), patio = path.join(b8, 'midas-replay-v1/backgrounds/court.png'), lamina = path.join(b8, 'olympian-pantheon-v1/zeus-action-sheet.jpg');
const alto = path.join(tmp, 'alto.png');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', patio, '-vf', 'crop=528:940:600:0', alto]);
const subir = (img: string, archivo: string, nombre = path.basename(archivo)) => pedir(`${url}/fases/imagenes/imagenes/${img}`, { method: 'PUT', body: fs.readFileSync(archivo), headers: { 'x-nombre': encodeURIComponent(nombre) } });
ok('fondo con otro formato → error claro', /9:16/.test((await subir('templo-v', patio)).json.error));
ok('personaje sin fondo liso → error claro', /no es liso/.test((await subir('zeus', patio)).json.error));
ok('archivo que no es imagen → error', (await subir('zeus', path.join(dir, 'stickman.test.ts'))).status === 400 && (await subir('zeus', path.join(dir, 'stickman.test.ts'), 'falsa.png')).status === 400);
ok('imagen que no está en la lista → error', (await subir('otra', patio)).status === 400);
ok('sube los dos fondos', (await subir('templo', patio)).json.estado === 'lista' && (await subir('templo-v', alto, 'mi foto (1) ñ.png')).json.estado === 'lista');
ok('separa las tres poses de Zeus', (await subir('zeus', lamina)).json.archivos?.length === 3);
await post(`${url}/cambios`, { texto: 'Zeus con capa roja' });
await new Promise((r) => setTimeout(r, 300));
d = await enQ((d) => fase(d, 'imagenes').estado === 'esperando');
ok('al cambiar un prompt se conservan las demás imágenes', JSON.stringify(fase(d, 'imagenes').imagenes.map((x: any) => x.estado)) === '["lista","lista","cambiada"]');
ok('se puede dar por buena la que ya estaba', (await post(`${url}/fases/imagenes/imagenes/zeus`)).json.estado === 'lista');
ok('con todas, continúa', (await post(`${url}/aprobar`)).status === 200);
d = await enQ((d) => fase(d, 'prueba').estado === 'esperando');
ok('prueba con las imágenes: vídeo y Short', fase(d, 'prueba').entregables.length === 2 && fase(d, 'prueba').entregables.every((e: any) => e.existe));
const video = path.join(tq, 'out/video_baja.mp4'), hecho = fs.statSync(video).mtimeMs;
ok('con la prueba hecha aún se puede cambiar una imagen', fase(d, 'imagenes').imagenesEditables && (await subir('templo', patio)).status === 200);
ok('repetir la prueba sin Claude', (await post(`${url}/repetir`)).status === 200);
d = await enQ((d) => fase(d, 'prueba').estado === 'esperando' && !d.trabajando);
ok('el vídeo es nuevo y Claude no volvió a trabajar', fs.statSync(video).mtimeMs > hecho && fase(d, 'prueba').rondas === 1);
await post(`${url}/aprobar`);
d = await enQ((d) => d.proyecto.estado === 'terminado');
ok('entrega de B8 verificada', fase(d, 'entrega').entregables.every((e: any) => e.existe) && !fase(d, 'imagenes').imagenesEditables);

fs.unlinkSync(path.join(tmp, 'datos/skills')); // primero el enlace: nunca borrar la skill real
console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
