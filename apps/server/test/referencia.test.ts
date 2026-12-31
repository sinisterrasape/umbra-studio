// YouTube pide comprobar que no eres un robot: Gemini ve el vídeo por su enlace y, si no puede, se sube el archivo en el
// mismo proyecto. Todo simulado: npx tsx test/referencia.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'referencia-'));
const en = (r: string) => path.join(tmp, r);
const poner = (r: string, t: string) => { fs.mkdirSync(path.dirname(en(r)), { recursive: true }); fs.writeFileSync(en(r), t); return en(r); };
for (const d of ['estilos/ver/skill', 'estilos/ver/plantilla', 'proyectos', 'datos']) fs.mkdirSync(en(d), { recursive: true });
poner('estilos/ver/a.md', 'x');
poner('estilos/ver/estilo.json', JSON.stringify({ id: 'ver', nombre: 'Ver', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', fases: { analisis: { titulo: 'A', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'a.md' } } }));
const ytdlp = poner('ytdlp.mjs', `
import fs from 'node:fs';
const a = process.argv.join(' '), modo = fs.readFileSync(${JSON.stringify(en('modo'))}, 'utf8');
fs.appendFileSync(${JSON.stringify(en('yt.log'))}, a + '\\n');
if (modo === 'tarde' && a.includes('--write-info-json')) { fs.writeFileSync('original.info.json', JSON.stringify({ title: 'T', duration: 90 })); process.exit(0); }
console.error(modo === 'privado' ? 'ERROR: Private video. Use --cookies, login required' : "ERROR: [youtube] x: Sign in to confirm you’re not a bot. Use --cookies"); process.exit(1);`);
const gemini = poner('gemini.mjs', `
import fs from 'node:fs';
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const b = JSON.parse(p), modo = fs.readFileSync(${JSON.stringify(en('gemini-modo'))}, 'utf8');
fs.appendFileSync(${JSON.stringify(en('gemini.log'))}, JSON.stringify(b.input[0]) + '\\n');
if (modo === 'lento') await new Promise((r) => setTimeout(r, 30000));
if (modo === 'agotado') { process.stderr.write(JSON.stringify({ status_code: 429 })); process.exit(1); }
const e = (inicio, dice, seve) => ({ inicio, dice, seve, suena: 'Piano', textos: 'HOLA' });
process.stdout.write(JSON.stringify({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ duracion: '8:40', vertical: false, idioma: 'es', estilo: 'Dibujo a tinta', escenas: [e('0:00', 'El diamante', 'Una mano'), e('0:20', '', 'Un taladro')] }) }] }] }));`);
const oembed = http.createServer((_, r) => r.end(JSON.stringify({ title: 'Título real', author_url: 'https://www.youtube.com/@x' }))).listen(0);
await new Promise((r) => oembed.once('listening', r));
const dir = path.dirname(fileURLToPath(import.meta.url));
Object.assign(process.env, { PLATAFORMA_ESTILOS: en('estilos'), PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_YTDLP_FAKE: ytdlp,
  PLATAFORMA_GEMINI_API_FAKE: gemini, PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), UMBRA_OEMBED: `http://127.0.0.1:${(oembed.address() as { port: number }).port}/` });
poner('modo', 'robot'); poner('gemini-modo', 'ok');

const { crearApp } = await import('../src/api/app.js');
const { ejecutar } = await import('../src/util.js');
const { db } = await import('../src/db.js');
const app = crearApp();
const pedir = async (ruta: string, metodo = 'GET', cuerpo?: unknown) => { const r = await app.fetch(new Request(`http://localhost/api/proyectos${ruta}`, { method: metodo, ...(cuerpo ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) } : {}) })); return { estado: r.status, j: await r.json() as any }; };
const subir = (id: string, f: string) => app.fetch(new Request(`http://localhost/api/proyectos/${id}/archivo`, { method: 'PUT', headers: { 'x-nombre': encodeURIComponent('Mi vídeo.mp4') }, body: fs.readFileSync(f) }));
const entrada = (d: any) => d.fases.find((f: any) => f.nombre === 'entrada');
async function hasta(id: string, que: (d: any) => boolean) {
  for (const t = Date.now(); Date.now() - t < 30000;) { const { j } = await pedir(`/${id}`); if (que(j)) return j; await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('tiempo agotado');
}
const crear = async (mas = {}) => (await pedir('', 'POST', { estilo: 'ver', origen: 'https://youtu.be/zLWdi1ydhMI?si=x', ...mas })).j.id as string;
const parada = (d: any) => !d.trabajando && ['error', 'interrumpida'].includes(entrada(d).estado);
const leer = (d: any, f: string) => fs.readFileSync(path.join(d.proyecto.carpeta, 'entrada', f), 'utf8');
const lineas = (f: string) => fs.readFileSync(en(f), 'utf8').trim().split('\n');

// Sin clave de Gemini: lo dice y deja subir el archivo. Solo una consulta a YouTube.
const id = await crear({ plan: 'Mi plan' });
let d = await hasta(id, parada);
assert.match(entrada(d).mensaje, /no eres un robot[\s\S]*falta tu clave de Gemini[\s\S]*pegar aquí su transcripción o subir/); assert.doesNotMatch(entrada(d).mensaje, /cookies/);
assert.deepEqual([d.puedeSubir, d.faltaGemini], [true, 'clave']); assert.equal(lineas('yt.log').length, 1);

// Con clave: Gemini lo ve por el enlace, sin saber cuánto dura, y el proyecto sigue.
poner('datos/claves.json', JSON.stringify({ gemini: 'clave-de-prueba' }));
const conG = await hasta(await crear({ plan: 'Mi plan' }), (x) => entrada(x).estado === 'hecha');
assert.deepEqual([conG.proyecto.titulo, conG.sinFotogramas, conG.puedeSubir], ['Título real', true, false]);
assert.match(entrada(conG).mensaje, /520 s, 2 escenas/);
assert.match(leer(conG, 'transcripcion.txt'), /\[0:00\] El diamante/); assert.match(leer(conG, 'escenas.md'), /Dibujo a tinta[\s\S]*## 0:20\n- Se ve: Un taladro/);
assert.match(leer(conG, 'RESUMEN.md'), /No hay copia del vídeo[\s\S]*Plan del usuario/);
const v = JSON.parse(lineas('gemini.log').at(-1)!);
assert.deepEqual([v.uri, v.processing.fps], ['https://www.youtube.com/watch?v=zLWdi1ydhMI', 0.25]);
assert.equal((db.prepare('SELECT SUM(segundos) s FROM tendencias_gemini').get() as any).s, 520, 'apunta lo que dura');

// La ficha llega y la descarga no: se aprovecha la duración y no se insiste desde el enlace.
poner('modo', 'tarde'); fs.rmSync(en('yt.log'));
await hasta(await crear(), (x) => entrada(x).estado === 'hecha');
assert.equal(JSON.parse(lineas('gemini.log').at(-1)!).processing.fps, 1);
assert.equal(lineas('yt.log').filter((l) => l.includes('res:360')).length, 1);
poner('modo', 'robot');

// Cancelar mientras Gemini mira: se para, sin probar otro modelo.
poner('gemini-modo', 'lento');
const antes = lineas('gemini.log').length, lento = await crear();
for (let i = 0; i < 100 && lineas('gemini.log').length === antes; i++) await new Promise((r) => setTimeout(r, 100));
await pedir(`/${lento}/cancelar`, 'POST', {});
const c = await hasta(lento, parada);
assert.deepEqual([entrada(c).estado, lineas('gemini.log').length], ['interrumpida', antes + 1]);

// Un vídeo privado no pasa por Gemini, pero también deja subir el archivo.
poner('modo', 'privado');
const priv = await hasta(await crear(), parada);
assert.match(entrada(priv).mensaje, /parece privado/); assert.deepEqual([priv.puedeSubir, priv.faltaGemini], [true, null]); assert.equal(lineas('gemini.log').length, antes + 1);

// Pegar la transcripción, tal como se copia de YouTube: sigue sin volver a preguntar a YouTube ni a Gemini.
poner('modo', 'robot'); poner('gemini-modo', 'agotado');
const { ordenarPegado } = await import('../src/ingest/referencia.js');
assert.deepEqual(ordenarPegado('Intro\r\n0:00\n0 segundos\nHola a todos\nqué tal\n1:05 1 minuto y 5 segundos\n1:07 Dos  cosas\n[1:02:03] fin'), { texto: 'Intro\n[0:00] Hola a todos\nqué tal\n[1:07] Dos cosas\n[1:02:03] fin', duracion: 3723 });
const peg = await hasta(await crear({ plan: 'Mi plan' }), parada), pid = peg.proyecto.id;
assert.match(entrada(peg).mensaje, /uso gratis/);
assert.equal((await pedir(`/${pid}/transcripcion`, 'POST', { texto: '0:00\ncorto' })).estado, 400);
assert.equal((await pedir(`/${pid}/transcripcion`, 'POST', {})).estado, 400);
const consultas = [lineas('yt.log').length, lineas('gemini.log').length];
assert.equal((await pedir(`/${pid}/transcripcion`, 'POST', { texto: `0:00\n${'palabra '.repeat(30)}\n2:10\nadiós` })).estado, 200);
const pegado = await hasta(pid, (x) => entrada(x).estado === 'hecha');
assert.deepEqual([pegado.proyecto.titulo, pegado.sinFotogramas, pegado.puedeSubir], ['Título real', true, false]);
assert.match(entrada(pegado).mensaje, /31 palabras/); assert.match(leer(pegado, 'transcripcion.txt'), /\[2:10\] adiós/); assert.match(leer(pegado, 'RESUMEN.md'), /Solo hay texto[\s\S]*Plan del usuario/);
assert.deepEqual([lineas('yt.log').length, lineas('gemini.log').length], consultas);
assert.equal((await pedir(`/${pid}/transcripcion`, 'POST', { texto: 'palabra '.repeat(30) })).estado, 400, 'ya no la espera');

// Subir el archivo en el mismo proyecto: sigue, con fotogramas, y conserva el plan.
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-t', '2', '-pix_fmt', 'yuv420p', en('v.mp4')]);
fs.writeFileSync(path.join(d.proyecto.carpeta, 'entrada', 'escenas.md'), 'viejo');
assert.equal((await subir(id, en('v.mp4'))).status, 200);
d = await hasta(id, (x) => entrada(x).estado === 'hecha');
assert.deepEqual([d.proyecto.id, d.proyecto.titulo, d.proyecto.tipo_origen, d.sinFotogramas, d.puedeSubir], [id, 'Mi vídeo', 'subida', false, false]);
assert.ok(fs.existsSync(path.join(d.proyecto.carpeta, 'entrada', 'hoja_fotogramas.jpg'))); assert.equal(leer(d, 'plan.md').trim(), 'Mi plan');
assert.equal((await subir(id, en('v.mp4'))).status, 400, 'ya no espera otro');

console.log('Todo OK');
process.exit(0);
