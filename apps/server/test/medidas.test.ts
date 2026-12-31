// El medidor: tokens de las cuatro IA, turnos cortados, programas, equipo, estimación y que un fallo suyo no estropea nada.
// npx tsx test/medidas.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'medidas-'));
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos') });
const { MOTORES } = await import('../src/motores/index.js');
const { db } = await import('../src/db.js');
const { medir, guardar, libreMac, EQUIPO, deProyecto } = await import('../src/medidas/medidor.js');
const { deVideo, estimar } = await import('../src/medidas/informe.js');
const { encolar } = await import('../src/jobs/cola.js');
const { crearApp } = await import('../src/api/app.js');

const leer = (id: string, ...ms: object[]) => {
  const res: any = { ok: false, texto: '', limite: false, sinSesion: false, cancelado: false }, l = MOTORES.find((m) => m.id === id)!.lector({ res, terminado: false, evento: () => {}, fallo: () => {} });
  ms.forEach(l);
  return res;
};
// Claude: una llamada llega en varias líneas y no se cuenta dos veces; el resultado manda sobre la suma.
const llamada = (id: string, cache: number, salida: number) => ({ type: 'assistant', message: { id, content: [], usage: { input_tokens: 2, cache_creation_input_tokens: 1000, cache_read_input_tokens: cache, output_tokens: salida } } });
const lineas = [llamada('a', 39000, 5), llamada('a', 39000, 50), llamada('b', 40000, 70)];
let u = leer('claude', ...lineas).uso;
assert.deepEqual([u.nuevos, u.releidos, u.salida, u.arranque, u.llamadas, u.parcial], [2004, 79000, 120, 40002, 2, true]);
const fin = leer('claude', ...lineas, { type: 'result', result: 'x', permission_denials: [{}, {}], usage: { input_tokens: 4, cache_creation_input_tokens: 2000, cache_read_input_tokens: 79000, output_tokens: 500, output_tokens_details: { thinking_tokens: 200 } } });
u = fin.uso;
assert.deepEqual([u.nuevos, u.salida, u.pensado, u.arranque, u.llamadas, u.parcial, fin.negadas], [2004, 500, 200, 40002, 2, undefined, 2]);
assert.equal(leer('claude', { type: 'assistant', message: { id: 'z', content: [], usage: { input_tokens: 0, output_tokens: 0 } } }).uso, undefined);
// Sin cuenta final (límite ya agotado): no inventa ceros.
assert.equal(leer('claude', { type: 'result', is_error: true, result: 'limit', usage: { input_tokens: 0, output_tokens: 0 } }).uso, undefined);
u = leer('antigravity', { event: 'result', result: { status: 'SUCCESS', response: 'x', usage: { input_tokens: 205883, output_tokens: 46563, thinking_tokens: 22465, cache_read_tokens: 2954356 } } }).uso;
assert.deepEqual([u.nuevos, u.releidos, u.salida, u.pensado], [205883, 2954356, 46563, 22465]);
u = leer('chatgpt', { type: 'turn.completed', usage: { input_tokens: 1000, cached_input_tokens: 800, output_tokens: 90 } }).uso;
assert.deepEqual([u.nuevos, u.releidos, u.salida], [200, 800, 90]);
u = leer('gemini', { type: 'result', status: 'success', stats: { input_tokens: 1000, cached: 600, output_tokens: 50, total_tokens: 1080, duration_ms: 5 } }).uso;
assert.deepEqual([u.nuevos, u.releidos, u.salida], [400, 600, 80]);

// Mac: la memoria libre incluye la que el sistema puede soltar.
assert.equal(libreMac('Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:   100.\nPages inactive:  50.\nPages speculative: 10.\nPages purgeable: 5.\n'), 165 * 16384);
assert.equal(libreMac(''), null);

// Un programa de la cola, dos a la vez y uno que falla.
const opciones = JSON.stringify({ horizontal: true, vertical: false, estilo: { duracion: 60, duracion_short: 30 } });
const proyecto = (id: string, estilo: string) => db.prepare("INSERT INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, creado, opciones) VALUES (?, 't', ?, 'x', 'idea', ?, '2026', ?)").run(id, estilo, tmp, opciones);
proyecto('uno', 'grabado');
assert.deepEqual(deProyecto({ estilo: 'grabado', opciones }), { estilo: 'grabado', familia: 'biblioteca', duracion: 60 });
const nodo = (codigo: string) => encolar({ nombre: 'x', comando: [process.execPath, '-e', codigo], cwd: tmp, proyectoId: 'uno', fase: 'prueba' });
await Promise.all([nodo('const t=Date.now();while(Date.now()-t<1500);'), nodo('setTimeout(()=>{},1300)')]);
await nodo('process.exit(3)');
const filas = deVideo('uno');
assert.equal(filas.length, 3);
assert.deepEqual(filas.map((f) => f.ok).sort(), [0, 1, 1]);
assert.ok(filas.filter((f) => f.ok).every((f) => f.compartido && f.segundos >= 1.2 && f.cpu !== null && f.cpu > 0 && f.cpu <= 100 && f.equipo === EQUIPO && f.familia === 'biblioteca'));
assert.ok(filas.every((f) => !f.nombre.includes(tmp) && !/[\\/]nodejs[\\/]/.test(f.nombre)), 'guarda rutas de este PC');

// Estimación: en proporción a la duración, con cualquier estilo de la familia, sin fases cortadas y con la última vez de cada programa.
db.prepare('DELETE FROM medidas').run();
const base = { familia: 'biblioteca', estilo: 'grabado', duracion: 60, equipo: EQUIPO }, uso = (n: number) => ({ ok: true, texto: '', limite: false, sinSesion: false, cancelado: false, uso: { nuevos: n, releidos: n * 10, salida: n / 2 } });
const pon = (id: string, x: object) => guardar({ ...base, proyectoId: id, inicio: new Date().toISOString(), ok: true, segundos: 0, tipo: 'ia', nombre: 'Claude', ...x } as any);
pon('uno', { fase: 'guion', segundos: 100, r: uso(1000) });
pon('dos', { fase: 'guion', segundos: 200, duracion: 120, r: uso(2000) });
pon('uno', { fase: 'prueba', segundos: 900, ok: false }); pon('uno', { fase: 'prueba', segundos: 60, nombre: 'Google Antigravity', r: uso(10) });
for (const s of [500, 40]) pon('uno', { fase: 'prueba', tipo: 'programa', nombre: 'render', segundos: s });
pon('dos', { fase: 'prueba', tipo: 'programa', nombre: 'render', segundos: 999, equipo: 'darwin · otro' });
const e = estimar('acuarela', 120), paso = (f: string, t: string) => e.pasos.find((p) => p.fase === f && p.tipo === t);
assert.deepEqual([paso('guion', 'ia')!.segundos, paso('guion', 'ia')!.nuevos, paso('guion', 'ia')!.releidos, paso('guion', 'ia')!.salida, paso('guion', 'ia')!.videos], [200, 2000, 20000, 1000, 2]);
assert.equal(paso('prueba', 'ia'), undefined);
assert.deepEqual([paso('prueba', 'programa')!.segundos, paso('prueba', 'programa')!.otroEquipo], [80, false]);
assert.equal(e.segundos, 280);
assert.deepEqual([e.lejos, estimar('acuarela', 10).lejos], [false, true]);
assert.deepEqual(estimar('animatomia', 60).pasos, []);

// Antigravity cuenta la conversación entera: el segundo turno guarda solo lo suyo. Y los nombres, sin rutas pero enteros.
const agy = (n: number) => ({ ...uso(n), sesionId: 's1', uso: { ...uso(n).uso, acumulado: true } });
pon('tres', { fase: 'guion', r: agy(100) }); pon('tres', { fase: 'guion', r: agy(160) });
assert.deepEqual(deVideo('tres').map((f) => [f.nuevos, f.releidos, f.salida]), [[100, 1000, 50], [60, 600, 30]]);
pon('cuatro', { tipo: 'programa', nombre: 'node "C:\\Users\\Ana Mar\\e.mjs" /home/ana/x.py motor/motor.py' });
assert.equal(deVideo('cuatro')[0].nombre, 'node "e.mjs" x.py motor/motor.py');

// Por la API, solo para la propia Umbra.
const app = crearApp(), pedir = (r: string, h = {}) => app.fetch(new Request(`http://localhost${r}`, { headers: h }));
assert.equal(((await (await pedir('/api/medidas/estimar?estilo=grabado&duracion=60')).json()) as any).segundos, 140);
assert.equal((await pedir('/api/medidas/estimar?estilo=grabado')).status, 400);
assert.equal(((await (await pedir('/api/medidas/uno')).json()) as any).pasos.length, 5);
assert.equal((await pedir('/api/medidas', { origin: 'https://mala.example' })).status, 403);

// Si no puede guardar, el trabajo termina igual.
db.exec('DROP TABLE medidas');
assert.equal((await nodo('')).ok, true);
medir({ tipo: 'ia', nombre: 'x' })(true);
console.log('Medidas: todo bien');
process.exit(0);
