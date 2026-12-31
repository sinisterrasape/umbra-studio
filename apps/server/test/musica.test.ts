// Un estilo de música: sin guion, y Gemini escucha solo un minuto de la referencia. Todo simulado: npx tsx test/musica.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'musica-')), en = (r: string) => path.join(tmp, r);
const poner = (r: string, t: string | object) => { fs.mkdirSync(path.dirname(en(r)), { recursive: true }); fs.writeFileSync(en(r), typeof t === 'string' ? t : JSON.stringify(t)); return en(r); };
fs.cpSync(path.resolve(import.meta.dirname, '../../../estilos/_comun'), en('estilos/_comun'), { recursive: true });
for (const d of ['estilos/agua/skill', 'estilos/agua/plantilla', 'proyectos', 'datos']) fs.mkdirSync(en(d), { recursive: true });
poner('estilos/agua/ESTILO.md', '# Agua'); poner('estilos/agua/a.md', 'x\n<!-- umbra escribe: analisis.md -->');
poner('estilos/agua/estilo.json', { id: 'agua', nombre: 'Agua', descripcion: 'x', miniatura: null, proceso: 'umbra', sin: { guion: 'Sin narrador' }, antes: { preparar: 'analisis' }, escuchar: 'referencia', entrada: 'medio', narrador: false,
  skill: 'skill', instalar: '', plantilla: 'plantilla', preparar: [], entrega: { formatos: ['horizontal'] },
  opciones: [{ id: 'referencia', titulo: 'Música de referencia', tipo: 'enlace', por_defecto: '' }],
  fases: { analisis: { modelo: 'haiku', esfuerzo: 'low', instrucciones: 'a.md' }, prueba: { modelo: null, esfuerzo: null, local: ['node -v'], entregables: ['analisis.md'] },
    entrega: { modelo: null, esfuerzo: null, instrucciones: null, local: ['node -v'], verificar: 'node -v', entregables: ['analisis.md'] } } });
const { ejecutar } = await import('../src/util.js');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=blue:s=640x360', '-frames:v', '1', en('agua.jpg')]);
const gemini = poner('gemini.mjs', `import fs from 'node:fs';
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const b = JSON.parse(p), modo = fs.readFileSync(${JSON.stringify(en('modo'))}, 'utf8');
fs.appendFileSync(${JSON.stringify(en('gemini.log'))}, JSON.stringify(b.input[0]) + '\\n');
if (modo !== 'ok') { process.stderr.write(JSON.stringify({ status_code: Number(modo) })); process.exit(1); }
const r = Object.fromEntries(Object.keys(b.response_format.schema.properties).map((k) => [k, 'dato ' + k]));
process.stdout.write(JSON.stringify({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(r) }] }] }));`);
Object.assign(process.env, { PLATAFORMA_ESTILOS: en('estilos'), PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_GEMINI_API_FAKE: gemini, PLATAFORMA_CLAUDE_FAKE: path.join(import.meta.dirname, 'claude-falso.mjs') });
poner('modo', 'ok'); poner('datos/claves.json', { gemini: 'clave-de-prueba' });

// Un vídeo empezado cuando la fase se llamaba «preparar» sigue con el nombre nuevo.
const { db } = await import('../src/db.js');
db.prepare("INSERT INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, fase_actual, creado) VALUES ('viejo', 'V', 'agua', 'x.jpg', 'archivo', ?, 'preparar', '2026')").run(en('proyectos/viejo'));
['entrada', 'preparar', 'prueba', 'entrega'].forEach((n, i) => db.prepare('INSERT INTO fases (proyecto_id, nombre, orden, estado) VALUES (?, ?, ?, ?)').run('viejo', n, i, i ? 'esperando' : 'hecha'));
const app = (await import('../src/api/app.js')).crearApp();
assert.deepEqual((db.prepare("SELECT nombre FROM fases WHERE proyecto_id = 'viejo' ORDER BY orden").all() as any[]).map((x) => x.nombre), ['entrada', 'analisis', 'prueba', 'entrega']);
assert.equal((db.prepare("SELECT fase_actual f FROM proyectos WHERE id = 'viejo'").get() as any).f, 'analisis');

const pedir = async (ruta: string, cuerpo?: unknown, method = 'POST') => { const r = await app.fetch(new Request(`http://localhost/api/proyectos${ruta}`, cuerpo === undefined ? {} : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })); return { estado: r.status, j: await r.json() as any }; };
const de = (d: any, n = 'analisis') => d.fases.find((f: any) => f.nombre === n);
const hasta = async (id: string, que: (d: any) => boolean) => { let j: any; for (const t = Date.now(); Date.now() - t < 25000;) { ({ j } = await pedir(`/${id}`)); if (que(j)) return j; await new Promise((r) => setTimeout(r, 60)); } throw new Error(`tiempo agotado: ${JSON.stringify(j.fases)}`); };
const parado = (etapa: string) => (d: any) => !d.trabajando && de(d).estado === 'esperando' && de(d).etapa === etapa;
const opciones = (referencia: string) => ({ idioma: 'es', voz: 'es-MX-JorgeNeural', horizontal: true, vertical: false, extras: {}, estilo: { referencia } });
const crear = (r: string) => pedir('', { estilo: 'agua', origen: en('agua.jpg'), opciones: opciones(r) });
const vistas = () => (fs.existsSync(en('gemini.log')) ? fs.readFileSync(en('gemini.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
const oido = (d: any) => fs.existsSync(path.join(d.proyecto.carpeta, 'entrada/musica_referencia.md'));
const L = 'https://youtu.be/zLWdi1ydhMI', L2 = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';

assert.match((await crear('https://vimeo.com/1')).j.error, /enlace de un vídeo de YouTube/);

// Sin referencia no se usa Gemini. Y no hay guion.
const a = (await crear('')).j.id; let d = await hasta(a, parado('aprobar'));
assert.deepEqual([vistas().length, d.fases.map((f: any) => f.nombre)], [0, ['entrada', 'analisis', 'prueba', 'entrega']]);

// Con referencia: un minuto y solo el sonido.
const b = (await crear(L)).j.id; d = await hasta(b, parado('aprobar'));
assert.deepEqual(vistas(), [{ type: 'video', uri: 'https://www.youtube.com/watch?v=zLWdi1ydhMI', processing: { type: 'static', content_layers: ['audio'], start_offset: '0s', end_offset: '60s' } }]);
assert.match(fs.readFileSync(path.join(d.proyecto.carpeta, 'entrada/musica_referencia.md'), 'utf8'), /## Instrumentos\ndato instrumentos/);
assert.equal((db.prepare('SELECT SUM(segundos) s FROM tendencias_gemini').get() as any).s, 60);
// Pedir cambios no la vuelve a escuchar; otro enlace, sí; y al quitarlo se olvida.
await pedir(`/${b}/cambios`, { texto: 'más suave' }); await hasta(b, (x) => parado('aprobar')(x) && de(x).rondas === 2); assert.equal(vistas().length, 1);
await pedir(`/${b}/opciones`, opciones(L2), 'PUT'); d = await hasta(b, (x) => parado('aprobar')(x) && de(x).rondas === 3); assert.deepEqual([vistas().length, oido(d)], [2, true]);
await pedir(`/${b}/opciones`, opciones(''), 'PUT'); d = await hasta(b, (x) => parado('aprobar')(x) && de(x).rondas === 4); assert.deepEqual([vistas().length, oido(d)], [2, false]);
await pedir(`/${b}/aprobar`, {}); d = await hasta(b, (x) => !x.trabajando && de(x, 'prueba').estado === 'esperando');
await pedir(`/${b}/aprobar`, {}); await hasta(b, (x) => de(x, 'entrega').estado === 'hecha');

// Si Gemini falla, pregunta y se puede seguir sin referencia. Si se le acabó el uso, sigue sola.
poner('modo', '503');
const c = (await crear(L)).j.id; d = await hasta(c, parado('mirar'));
assert.match(de(d).mensaje, /no ha podido escuchar la música[\s\S]*sin referencia/);
await pedir(`/${c}/aprobar`, {}); d = await hasta(c, parado('aprobar')); assert.equal(oido(d), false);
poner('modo', '429');
d = await hasta((await crear(L)).j.id, parado('aprobar'));
assert.equal(oido(d), false); assert.ok(d.eventos.some((x: any) => /no puede escuchar la música/.test(x.datos.texto ?? '')));
console.log('Música: todo bien');
process.exit(0);
