// Productos: buscar más plantillas, adaptarlas, cambiarlas y quitarlas, con el catálogo y la IA simulados. Usa el Typst que ya esté en datos/: npx tsx test/productos-plantillas.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plantillas-')), en = (f: string) => path.join(tmp, f), casa = path.resolve(import.meta.dirname, '../../../datos/typst');
const poner = (f: string, t: string) => { fs.mkdirSync(path.dirname(en(f)), { recursive: true }); fs.writeFileSync(en(f), t); return en(f); };
if (!fs.existsSync(casa)) { console.log('Falta Typst en datos/: ábrelo una vez con «Preparar la página»'); process.exit(1); }
// La IA contesta en orden lo que haya en «cola» y guarda lo que recibe.
const claude = poner('claude.mjs', `
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const f = ${JSON.stringify(en('cola'))}, cola = JSON.parse(fs.readFileSync(f, 'utf8')), result = cola.shift() ?? 'no sé';
fs.writeFileSync(f, JSON.stringify(cola));
fs.appendFileSync(${JSON.stringify(en('recibido'))}, JSON.stringify({ p, args: process.argv.slice(2), archivos: fs.readdirSync('.') }) + '\\n');
if (result === 'espera') await new Promise((r) => setTimeout(r, 20000));
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 's', result }) + '\\n');`);
const libre = { version: '1.0.0', license: 'MIT', authors: ['Ana <a@b.c>', 'Luis'], categories: ['book'], template: { path: 'template', entrypoint: 'main.typ' }, compiler: '0.12.0' };
const indice = [
  { ...libre, name: 'prueba', description: 'A clean book' }, { ...libre, name: 'prueba', version: '0.9.0', description: 'Vieja' }, { ...libre, name: 'manual-claro', categories: ['report'], license: 'MIT OR Apache-2.0', description: 'Modern manuals' },
  ...[{ license: 'GPL-3.0' }, { license: 'MIT AND CC-BY-NC-4.0' }, { license: undefined }, { template: undefined }, { compiler: '0.99.0' }, { name: 'bookly' }, { description: 'Arabic books' }, { categories: ['thesis'] }, { categories: ['report'], description: 'Report for a university' }, { name: '../fuera' }].map((x, n) => ({ ...libre, name: `no-${'abcdefghij'[n]}`, description: 'x', ...x })),
];
let caido = false, visitas = 0;
const web = http.createServer((q, r) => { visitas++; if (caido) { r.statusCode = 500; r.end(); } else r.end(q.url === '/index.json' ? JSON.stringify(indice) : 'x'); });
await new Promise<void>((r) => web.listen(0, '127.0.0.1', r));
Object.assign(process.env, { PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_CLAUDE_FAKE: claude, PLATAFORMA_TYPST_UNIVERSE: `http://127.0.0.1:${(web.address() as { port: number }).port}` });
fs.cpSync(casa, en('datos/typst'), { recursive: true, filter: (f) => !f.includes('paquetes') });
const P = 'datos/typst/paquetes/preview/prueba/1.0.0';
poner(`${P}/typst.toml`, '[package]\nname = "prueba"\nversion = "1.0.0"\nentrypoint = "lib.typ"\nauthors = ["Ana"]\nlicense = "MIT"\ndescription = "x"\n[template]\npath = "template"\nentrypoint = "main.typ"\nthumbnail = "t.png"\n');
poner(`${P}/lib.typ`, '#let libro(c) = { set page(fill: aqua); c }'); poner(`${P}/LICENSE`, 'Licencia MIT de Ana'); poner(`${P}/template/main.typ`, '#import "@preview/prueba:1.0.0": libro\n#show: libro\n= Hola\n#pagebreak()\nAdiós');

const { crearApp } = await import('../src/api/app.js');
const { prohibido } = await import('../src/productos/adaptar.js');
const app = crearApp(), pl = '/plantillas';
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown) => { const r = await app.fetch(new Request(`http://localhost/api/productos${ruta}`, { method: metodo, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) })); const b = Buffer.from(await r.arrayBuffer()); return { estado: r.status, b, x: (() => { try { return JSON.parse(b.toString()); } catch { return null; } })() as any }; };
const cola = (...xs: string[]) => { poner('cola', JSON.stringify(xs)); fs.rmSync(en('recibido'), { force: true }); };
const recibido = () => fs.readFileSync(en('recibido'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) as { p: string; args: string[]; archivos: string[] }[];
const acabar = async () => { for (let i = 0; i < 600; i++) { const x = (await pedir('GET', pl)).x; if (x.tarea.estado !== 'en_curso') return x; await new Promise((r) => setTimeout(r, 100)); } throw new Error('no acaba'); };
const propias = (x: any) => x.plantillas.filter((p: any) => p.de);

// El catálogo: solo lo que sirve y se puede vender, con la última versión, y guardado.
const cat = (await pedir('GET', `${pl}/catalogo`)).x;
assert.deepEqual(cat.map((p: any) => [p.paquete, p.version, p.tipo, p.puesta]), [['prueba', '1.0.0', 'libro', false], ['manual-claro', '1.0.0', 'guia', false]]);
assert.equal(cat[0].autores, 'Ana, Luis');
caido = true; const antes = visitas; assert.equal((await pedir('GET', `${pl}/catalogo`)).x.length, 2); assert.equal(visitas, antes);
fs.utimesSync(en('datos/plantillas/catalogo.json'), 0, 0); assert.equal((await pedir('GET', `${pl}/catalogo`)).x.length, 2, 'sin conexión vale el último');

// Lo que no puede llevar lo que escribe la IA.
const crema = fs.readFileSync(path.resolve(import.meta.dirname, '../plantillas/crema.typ'), 'utf8');
const buena = `// texto: Azul y con mucho aire.\n// color: #1D5FA8\n${crema}`, bloque = (c: string) => `Aquí va:\n\`\`\`typst\n${c}\n\`\`\``;
assert.equal(prohibido(buena), null);
for (const [mal, dice] of [['#import "@preview/x:1.0.0": *', /paquete/], ['#read("/etc/passwd")', /read/], ['#image("a.png")', /image/], ['#include "otra.typ"', /importar/], ['#import "otra.typ": *', /importar/], ['#eval("1")', /eval/], ['#plugin("a.wasm")', /plugin/], ['#sys.inputs', /sys/]] as const) assert.match(prohibido(`${buena}\n${mal}`)!, dice);
assert.match(prohibido(crema)!, /dos primeras/); assert.match(prohibido(buena.replace('#cuerpo(', '#nada('))!, /cuerpo/);

// Adaptar: primero falla, se corrige, la mira, la retoca y queda guardada con su licencia.
assert.match((await pedir('POST', pl, { paquete: 'no-a' })).x.error, /no está en el catálogo/);
cola(bloque(`${buena}\n#read("a")`), bloque(`${buena}\n#noexiste()`), bloque(buena), bloque(buena.replace('Azul', 'Celeste')), 'Está BIEN.');
assert.equal((await pedir('POST', pl, { paquete: 'prueba' })).x.tarea.estado, 'en_curso');
assert.match((await pedir('POST', pl, { paquete: 'manual-claro' })).x.error, /ya está pidiendo/);
let x = await acabar();
assert.equal(x.tarea.estado, 'lista', x.tarea.paso);
const r = recibido();
assert.equal(r.length, 5);
assert.match(r[0].p, /fill: aqua/); assert.ok(r[0].archivos.includes('original.png')); assert.ok(!r[0].p.includes('Adiós'), 'el ejemplo va como imagen');
assert.match(r[1].p, /Falla: no puede usar read/); assert.match(r[2].p, /noexiste/); assert.ok(!r[2].p.includes(tmp), 'sin rutas del ordenador'); assert.ok(r[3].archivos.includes('queda.png'));
for (const y of r) assert.ok(!/Bash|Write|WebSearch|WebFetch/.test(y.args[y.args.indexOf('--allowedTools') + 1] ?? ''), 'solo puede leer');
const [mia] = propias(x);
assert.deepEqual([mia.id, mia.nombre, mia.texto, mia.color, mia.grupo, mia.vez, mia.de.licencia], ['mia-prueba', 'Prueba', 'Celeste y con mucho aire', '#1d5fa8', 'mia', 1, 'MIT']);
assert.match(fs.readFileSync(en('datos/plantillas/mia-prueba.licencia.txt'), 'utf8'), /Licencia MIT de Ana/);
const m1 = (await pedir('GET', `${pl}/mia-prueba/muestra`)).b; assert.equal(m1.subarray(8, 12).toString(), 'WEBP');
assert.equal((await pedir('GET', `${pl}/crema/muestra`)).estado, 404); assert.equal((await pedir('GET', `${pl}/..%2F..%2Fbase/muestra`)).estado, 404);
assert.equal((await pedir('GET', `${pl}/catalogo`)).x[0].puesta, true); assert.match((await pedir('POST', pl, { paquete: 'prueba' })).x.error, /ya la tienes/);
assert.equal((await pedir('DELETE', `${pl}/tarea`)).x.tarea, null);

// Un libro la usa: se ve y se descarga.
const libro = async (nombre: string) => (await pedir('POST', '', { titulo: nombre, indice: { titulo: nombre, subtitulo: '', resultado: '', capitulos: [{ id: 'c_uno', titulo: 'Uno', resumen: '' }], otros: [], fuentes: [], por: '', aprobado: true } })).x.id as string;
const a = await libro('Pan'), b = await libro('Vino'), diseno = { plantilla: 'mia-prueba', portada: 'lisa', color: '', imagen: null, tamano: 'a5', autor: '', titulo: 'Pan', subtitulo: '' };
for (const id of [a, b]) { const y = await pedir('PUT', `/${id}/libro/diseno`, diseno); assert.equal(y.estado, 200, y.x?.error); }
{ const l = (await pedir('GET', `/${a}/libro`)).x; for (const c of l.capitulos) if (!c.bloques.length) await pedir('PUT', `/${a}/libro/capitulos/${c.id}`, { titulo: c.titulo, bloques: [{ tipo: 'texto', texto: 'Hola.' }], revision: (await pedir('GET', `/${a}/libro`)).x.revision }); }
const v1 = (await pedir('GET', `/${a}/vista`)).x; assert.ok(v1.huella, JSON.stringify(v1));
for (const que of ['pdf', 'epub']) assert.equal((await pedir('POST', `/${a}/exportar/${que}`, {})).estado, 200);

// Un cambio: se guarda la de antes, la página se rehace, y se puede deshacer y rehacer.
assert.match((await pedir('POST', `${pl}/mia-prueba/cambio`, { pide: ' ' })).x.error, /Escribe/); assert.match((await pedir('POST', `${pl}/crema/cambio`, { pide: 'x' })).x.error, /entre las tuyas/); assert.match((await pedir('POST', `${pl}/mia-prueba/volver`)).x.error, /deshacer/);
const roja = buena.replace('Azul', 'Celeste').replace('#1D5FA8', '#aa0000').replace('#portada', '#set text(tracking: 1pt)\n#portada');
cola(bloque(roja), 'BIEN'); await pedir('POST', `${pl}/mia-prueba/cambio`, { pide: 'Letras más separadas' }); x = await acabar();
assert.equal(x.tarea.estado, 'lista', x.tarea.paso); assert.match(recibido()[0].p, /Letras más separadas/); assert.match(recibido()[1].p, /Se ha hecho lo que pedía/);
assert.deepEqual([propias(x)[0].antes, propias(x)[0].vez, propias(x)[0].color], [true, 2, '#1d5fa8']);
const v2 = (await pedir('GET', `/${a}/vista`)).x; assert.notEqual(v2.huella, v1.huella); assert.notDeepEqual((await pedir('GET', `${pl}/mia-prueba/muestra`)).b, m1);
await pedir('POST', `${pl}/mia-prueba/volver`); assert.equal((await pedir('GET', `/${a}/vista`)).x.huella, v1.huella); assert.deepEqual((await pedir('GET', `${pl}/mia-prueba/muestra`)).b, m1);
x = (await pedir('POST', `${pl}/mia-prueba/volver`)).x; assert.equal((await pedir('GET', `/${a}/vista`)).x.huella, v2.huella); assert.deepEqual([propias(x)[0].vez, propias(x)[0].deshecho], [4, false]);

// Si la IA no lo consigue o se cancela, no se toca nada.
const codigo = () => fs.readFileSync(en('datos/plantillas/mia-prueba.typ'), 'utf8'), estaba = codigo();
cola(...Array(4).fill(bloque(`${buena}\n#noexiste()`))); await pedir('POST', `${pl}/mia-prueba/cambio`, { pide: 'x' }); x = await acabar(); assert.equal(x.tarea.estado, 'error'); assert.match(x.tarea.paso, /no se ha tocado nada/); assert.equal(codigo(), estaba);
cola(bloque(buena.replaceAll('#cuerpo(', '#pagebreak()\n#pagebreak(weak: false)\n#cuerpo('))); await pedir('POST', `${pl}/mia-prueba/cambio`, { pide: 'x' }); x = await acabar(); assert.equal(x.tarea.estado, 'error'); assert.match(/Falla: (.*)/.exec(recibido()[1].p)![1], /sin páginas de más/); assert.equal(codigo(), estaba);
cola('espera'); await pedir('POST', `${pl}/mia-prueba/cambio`, { pide: 'x' }); for (let i = 0; i < 100 && !fs.existsSync(en('recibido')); i++) await new Promise((s) => setTimeout(s, 100));
assert.match((await pedir('DELETE', `${pl}/mia-prueba`)).x.error, /está trabajando/); await pedir('POST', '/cancelar', {}); x = await acabar(); assert.equal(x.tarea.estado, 'cancelada'); assert.equal(codigo(), estaba);

// Quitar: no si la usa otro libro. Un libro que la tenía se sigue viendo, con la primera.
assert.match((await pedir('DELETE', `${pl}/mia-prueba?libro=${a}`)).x.error, /«Vino»/);
await pedir('PUT', `/${b}/libro/diseno`, { ...diseno, titulo: 'Vino', plantilla: 'crema' });
x = (await pedir('DELETE', `${pl}/mia-prueba?libro=${a}`)).x; assert.equal(propias(x).length, 0);
assert.deepEqual(fs.readdirSync(en('datos/plantillas')).sort(), ['catalogo.json', 'propias.json']); assert.ok((await pedir('GET', `/${a}/vista`)).x.huella);
console.log('Productos, más plantillas: todo bien');
web.close(); process.exit(0);
