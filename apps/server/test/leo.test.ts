// Leo mira la referencia a fondo antes del guion: vídeo entero, primer minuto y momentos clave. Si se le acaba el uso, sigue otra IA; si falla por otra cosa, pregunta.
// Todo simulado: npx tsx test/leo.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'leo-')), en = (r: string) => path.join(tmp, r);
const poner = (r: string, t: string | object) => { fs.mkdirSync(path.dirname(en(r)), { recursive: true }); fs.writeFileSync(en(r), typeof t === 'string' ? t : JSON.stringify(t)); return en(r); };
for (const d of ['estilos/ver/skill', 'estilos/ver/plantilla', 'proyectos', 'datos']) fs.mkdirSync(en(d), { recursive: true });
poner('estilos/ver/a.md', 'x\n<!-- umbra escribe: analisis.md -->');
const fase = { modelo: 'haiku', esfuerzo: 'low', instrucciones: 'a.md', documento: 'analisis.md' };
poner('estilos/ver/estilo.json', { id: 'ver', nombre: 'Ver', descripcion: 'x', entrada: 'idea', skill: 'skill', plantilla: 'plantilla', fases: { analisis: fase, guion: fase } });
const { ejecutar } = await import('../src/util.js');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=5', '-t', '300', '-pix_fmt', 'yuv420p', en('v.mp4')]);
// YouTube deja bajarlo: 5 minutos.
const ytdlp = poner('ytdlp.mjs', `import fs from 'node:fs';
const a = process.argv.join(' ');
if (fs.readFileSync(${JSON.stringify(en('modo'))}, 'utf8') === 'robot') { console.error('Sign in to confirm you are not a bot'); process.exit(1); }
if (a.includes('--write-info-json')) fs.writeFileSync('original.info.json', JSON.stringify({ title: 'T', duration: 300, language: 'es' }));
else if (!a.includes('--skip-download')) fs.copyFileSync(${JSON.stringify(en('v.mp4'))}, 'original.mp4');`);
const gemini = poner('gemini.mjs', `import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
if (process.argv[2] === 'files') {
  const modo = fs.readFileSync(${JSON.stringify(en('modo'))}, 'utf8'), log = (t) => fs.appendFileSync(${JSON.stringify(en('subidas.log'))}, t + '\\n'), x = process.argv[4];
  if (process.env.GEMINI_API_KEY !== 'clave-de-prueba') process.exit(3);
  if (modo === 'nosube' || (modo === 'noborra' && process.argv[3] === 'delete')) { process.stderr.write(JSON.stringify({ status_code: 500 })); process.exit(1); }
  if (process.argv[3] === 'delete') { log('borra ' + x); process.exit(0); }
  const [c, w, h, s] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=codec_name,width,height:format=duration', '-of', 'csv=p=0', x], { encoding: 'utf8' }).trim().split(/[,\\s]+/);
  log(['sube', x.split(/[\\\\/]/).pop(), c, w + 'x' + h, Math.round(s)].join(' ')); process.stdout.write(JSON.stringify({ name: 'files/copia1', state: 'ACTIVE' })); process.exit(0);
}
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const b = JSON.parse(p), v = b.input[0], modo = fs.readFileSync(${JSON.stringify(en('modo'))}, 'utf8'), tramo = v.processing.start_offset;
fs.appendFileSync(${JSON.stringify(en('gemini.log'))}, JSON.stringify({ ...v, pide: b.input[1].text, campos: Object.keys(b.response_format.schema.properties) }) + '\\n');
if (modo === 'lento') await new Promise((r) => setTimeout(r, 30000));
if (modo === 'agotado' || (modo === 'corte' && tramo && tramo !== '0s') || modo === 'saturado' && tramo && tramo !== '0s') { process.stderr.write(JSON.stringify({ status_code: modo === 'saturado' ? 503 : 429 })); process.exit(1); }
const plano = (inicio) => ({ inicio, seve: 'Una mano', camara: 'Travelling lento', luz: 'Contraluz con destello', movimiento: 'Gira', suena: 'Piano', textos: '' });
const r = tramo ? { planos: [plano('0:02')], claves: 'El destello' } : { duracion: '5:00', vertical: false, idioma: 'es', estilo: 'Tinta', camara: 'Planos cortos', brillos: 'Halos', personajes: 'Un relojero',
  escenas: [{ inicio: '0:00', dice: 'Hola', seve: 'Un taller', suena: 'Piano', textos: '' }], momentos: [{ inicio: '1:30', porque: 'El giro' }, { inicio: '1:35', porque: 'Pisa al anterior' }, { inicio: '4:58', porque: 'El final' }, { inicio: '0:10', porque: 'Ya visto' }] };
process.stdout.write(JSON.stringify({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(r) }] }] }));`);
Object.assign(process.env, { PLATAFORMA_ESTILOS: en('estilos'), PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_YTDLP_FAKE: ytdlp, FAKE_PROMPTS: '1',
  PLATAFORMA_GEMINI_API_FAKE: gemini, PLATAFORMA_CLAUDE_FAKE: path.join(import.meta.dirname, 'claude-falso.mjs') });
poner('modo', 'ok');
const app = (await import('../src/api/app.js')).crearApp(), { db } = await import('../src/db.js'), { tramosDe } = await import('../src/ingest/referencia.js');
const pedir = async (ruta: string, cuerpo?: unknown) => { const r = await app.fetch(new Request(`http://localhost/api/proyectos${ruta}`, cuerpo === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })); return { estado: r.status, j: await r.json() as any }; };
const de = (d: any, n = 'analisis') => d.fases.find((f: any) => f.nombre === n);
const hasta = async (id: string, que: (d: any) => boolean) => { let j: any; for (const t = Date.now(); Date.now() - t < 40000;) { ({ j } = await pedir(`/${id}`)); if (que(j)) return j; await new Promise((r) => setTimeout(r, 80)); } throw new Error(`tiempo agotado: ${JSON.stringify(j.fases)}`); };
const parado = (d: any) => !d.trabajando && ['esperando', 'error', 'interrumpida'].includes(de(d).estado);
const crear = async (origen = 'https://youtu.be/zLWdi1ydhMI') => (await pedir('', { estilo: 'ver', origen })).j.id as string;
const leer = (d: any, f: string) => fs.readFileSync(path.join(d.proyecto.carpeta, f), 'utf8');
const vistas = () => (fs.existsSync(en('gemini.log')) ? fs.readFileSync(en('gemini.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);

// Los trozos: primer minuto y momentos de después, sin pisarse ni salirse.
assert.deepEqual(tramosDe(300, [{ inicio: 90, porque: 'a' }, { inicio: 95, porque: 'b' }, { inicio: 298, porque: 'c' }, { inicio: 10, porque: 'd' }]).map((t) => [t.desde, t.hasta]), [[0, 60], [87, 102], [285, 300]]);
assert.deepEqual(tramosDe(40, [{ inicio: 20, porque: 'a' }]).map((t) => [t.desde, t.hasta]), [[0, 40]]);
assert.deepEqual(tramosDe(3600, [61, 100, 200, 300].map((inicio) => ({ inicio, porque: '' }))).length, 4);

// Sin clave: la fase espera a la persona. No se puede pedir cambios hasta decidir.
const a = await crear();
let d = await hasta(a, parado);
assert.deepEqual([de(d).estado, de(d).etapa, d.faltaGemini, d.mirada], ['esperando', 'mirar', 'clave', false]);
assert.match(de(d).mensaje, /falta tu clave de Gemini[\s\S]*continuar con otra IA/);
assert.equal((await pedir(`/${a}/cambios`, { texto: 'hola' })).estado, 400);
assert.ok(!fs.existsSync(path.join(d.proyecto.carpeta, 'trabajo/prompts.log')), 'ninguna IA ha empezado');
// Más imágenes: 72 de todo el vídeo, 60 del primer minuto, y sus hojas.
const e = path.join(d.proyecto.carpeta, 'entrada'), hay = fs.readdirSync(e);
assert.deepEqual([fs.readdirSync(path.join(e, 'fotogramas')).length, fs.readdirSync(path.join(e, 'inicio')).length], [72, 60]);
for (const f of ['hoja_fotogramas.jpg', 'hoja_detalle_1.jpg', 'hoja_detalle_2.jpg', 'hoja_detalle_3.jpg', 'hoja_inicio_1.jpg', 'hoja_inicio_2.jpg']) assert.ok(hay.includes(f), f);
assert.match(leer(d, 'entrada/RESUMEN.md'), /hoja_inicio_1\.jpg`, `hoja_inicio_2\.jpg`/);

// Con la clave se corta en la primera lupa: vuelve a preguntar. Al reintentar, no repite lo ya visto.
poner('datos/claves.json', { gemini: 'clave-de-prueba' }); poner('modo', 'saturado');
await pedir(`/${a}/reintentar`, {});
d = await hasta(a, (x) => parado(x) && /saturado/.test(de(x).mensaje));
assert.deepEqual([de(d).etapa, d.faltaGemini], ['mirar', null]);
const v = vistas();
assert.deepEqual([v[0].resolution, v[0].processing], ['low', { type: 'static', fps: 1 }]);
assert.deepEqual([v[1].resolution, v[1].processing], ['high', { type: 'static', fps: 4, start_offset: '0s', end_offset: '60s' }]);
for (const c of ['personajes', 'voces', 'camara', 'luz', 'brillos', 'sonido', 'momentos']) assert.ok(v[0].campos.includes(c), c);
poner('modo', 'ok');
await pedir(`/${a}/reintentar`, {});
d = await hasta(a, (x) => parado(x) && de(x).etapa === 'aprobar');
assert.deepEqual(vistas().slice(v.length).map((x) => x.processing.start_offset), ['87s', '285s']);
assert.equal((db.prepare('SELECT SUM(segundos) s FROM tendencias_gemini').get() as any).s, 300 + 60 + 15 + 15);
const m = leer(d, 'entrada/mirada.md');
assert.match(m, /## Personajes\nUn relojero[\s\S]*## Brillos y efectos de imagen\nHalos[\s\S]*de 1:27 a 1:42: El giro[\s\S]*### 1:29\n[\s\S]*Cámara: Travelling lento/);
assert.equal(leer(d, 'entrada/RESUMEN.md').match(/## Lo que vio Gemini/g)!.length, 1);
assert.equal(d.mirada, true);
// Pedir cambios y aprobar siguen igual, sin volver a mirar.
const n = vistas().length;
await pedir(`/${a}/cambios`, { texto: 'más ritmo' }); await hasta(a, (x) => parado(x) && de(x).rondas === 2);
await pedir(`/${a}/aprobar`, {}); await hasta(a, (x) => de(x, 'guion').estado === 'esperando');
assert.equal(vistas().length, n);

// Cancelar mientras mira.
poner('modo', 'lento');
const l = await crear();
for (let i = 0; i < 200 && vistas().length === n; i++) await new Promise((r) => setTimeout(r, 80));
await pedir(`/${l}/cancelar`, {});
assert.equal(de(await hasta(l, parado)).estado, 'interrumpida');
poner('modo', 'ok');

// YouTube no deja bajarlo: la entrada usa la pasada entera y Leo solo mira lo que falta.
poner('modo', 'robot');
const antes = vistas().length;
d = await hasta(await crear(), (x) => parado(x) && de(x).etapa === 'aprobar');
assert.deepEqual(vistas().slice(antes).map((x) => x.processing.start_offset), [undefined, '0s', '87s', '285s']);
assert.match(leer(d, 'entrada/RESUMEN.md'), /No hay copia del vídeo[\s\S]*## Lo que vio Gemini/);
poner('modo', 'ok');

// Un archivo propio: se sube sin preguntar una sola copia ligera, con las mismas miradas, y se borra. No gasta horas de YouTube.
const subidas = () => (fs.existsSync(en('subidas.log')) ? fs.readFileSync(en('subidas.log'), 'utf8').trim().split('\n') : []);
const horas = () => (db.prepare('SELECT SUM(segundos) s FROM tendencias_gemini').get() as any).s, h0 = horas();
let v0 = vistas().length;
const listo = (x: any) => parado(x) && de(x).etapa === 'aprobar';
const sueltos = () => fs.readdirSync(path.join(d.proyecto.carpeta, 'entrada')).filter((f) => /para_gemini|subido/.test(f));
const dicho = (r: RegExp) => d.eventos.some((x: any) => r.test(x.datos.texto ?? ''));
d = await hasta(await crear(en('v.mp4')), listo);
assert.deepEqual(subidas(), ['sube para_gemini.mp4 h264 160x90 300', 'borra files/copia1']);
assert.deepEqual(vistas().slice(v0).map((x) => [x.uri, x.mime_type, x.processing.start_offset]), [undefined, '0s', '87s', '285s'].map((t) => ['files/copia1', 'video/mp4', t]));
assert.equal(horas(), h0);
assert.deepEqual([d.mirada, sueltos()], [true, []]);
assert.match(leer(d, 'entrada/transcripcion.txt'), /El vídeo no tiene audio/);

// Un fallo a mitad que no es de uso: borra igual y pregunta. Al reintentar no repite lo visto.
poner('modo', 'saturado'); fs.rmSync(en('subidas.log'));
const s2 = await crear(en('v.mp4'));
d = await hasta(s2, (x) => parado(x) && de(x).etapa === 'mirar');
assert.match(de(d).mensaje, /saturado/); assert.deepEqual([subidas().length, sueltos()], [2, []]);
poner('modo', 'ok'); v0 = vistas().length;
await pedir(`/${s2}/reintentar`, {}); d = await hasta(s2, listo);
assert.deepEqual([subidas().length, vistas().length - v0], [4, 2]);

// Se acaba el uso con el vídeo ya visto: sigue solo y aprovecha lo que hay.
poner('modo', 'corte'); fs.rmSync(en('subidas.log'));
d = await hasta(await crear(en('v.mp4')), listo);
assert.deepEqual([d.mirada, subidas().length, sueltos()], [true, 2, []]);
assert.match(leer(d, 'entrada/mirada.md'), /## Sin mirar con detalle\n.*de 1:27 a 1:42, de 4:45 a 5:00/); assert.ok(dicho(/antes de mirar 2 más/));

// Se sabe que no queda uso: sigue otra IA sin preguntar y sin subir nada. También con un enlace de YouTube.
poner('modo', 'agotado'); fs.rmSync(en('subidas.log')); v0 = vistas().length;
d = await hasta(await crear(en('v.mp4')), listo);
assert.deepEqual([d.mirada, subidas().length, vistas().length - v0], [false, 0, 0]);
assert.match(leer(d, 'entrada/RESUMEN.md'), /Nadie ha visto el vídeo en movimiento/); assert.ok(dicho(/Sigue otra IA/));
d = await hasta(await crear(), listo);
assert.equal(d.mirada, false); assert.equal(de(d, 'guion').estado, 'pendiente');
poner('modo', 'ok'); await hasta(await crear(), listo); // vuelve a haber uso

// No se puede borrar, o Umbra se cerró con la copia subida: queda apuntado y se borra en la siguiente.
poner('modo', 'noborra'); 
d = await hasta(await crear(en('v.mp4')), listo);
assert.deepEqual(sueltos(), ['subido.json']); assert.ok(dicho(/Google la borra sola a las 48 horas/));
poner('modo', 'ok');
const { borrarSubido } = await import('../src/ingest/referencia.js');
assert.equal(await borrarSubido(path.join(d.proyecto.carpeta, 'entrada')), true); assert.deepEqual(sueltos(), []);

// Falla la subida: lo dice y no mira nada.
poner('modo', 'nosube'); v0 = vistas().length;
d = await hasta(await crear(en('v.mp4')), (x) => parado(x) && de(x).etapa === 'mirar');
assert.match(de(d).mensaje, /no se ha podido subir/); assert.equal(vistas().length, v0);
poner('modo', 'ok');

// Una idea no necesita Gemini: Leo hace la ficha.
const total = vistas().length, c = await crear('Por qué el mar es salado');
assert.equal(de(await hasta(c, parado)).etapa, 'aprobar'); assert.equal(vistas().length, total);

// Un vídeo empezado antes de que el estilo tuviera análisis sigue con sus pasos.
db.prepare("DELETE FROM fases WHERE proyecto_id = ? AND nombre = 'analisis'").run(c);
db.prepare("UPDATE proyectos SET fase_actual = 'entrada' WHERE id = ?").run(c); db.prepare("UPDATE fases SET estado = 'error' WHERE proyecto_id = ? AND nombre = 'entrada'").run(c);
await pedir(`/${c}/reintentar`, {});
await hasta(c, (x) => de(x, 'guion').estado === 'esperando');
console.log('Leo: todo bien');
process.exit(0);
