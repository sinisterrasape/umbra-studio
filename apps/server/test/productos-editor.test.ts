// Productos: el texto por bloques, los cambios con IA de un bloque y la página real. La IA es simulada: npx tsx test/productos-editor.test.ts
// La página usa el Typst de datos/typst; si esta copia de Umbra no lo tiene, esa parte se salta. Con --instalar, lo baja de verdad.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-')), en = (f: string) => path.join(tmp, f), instalar = process.argv.includes('--instalar');
const claude = en('claude.mjs');
fs.writeFileSync(claude, `
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
fs.writeFileSync(${JSON.stringify(en('recibido'))}, p);
const result = fs.readFileSync(${JSON.stringify(en('respuesta'))}, 'utf8');
if (result === 'espera') await new Promise((r) => setTimeout(r, 20000));
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 's', result }) + '\\n');`);
const typstDeAqui = path.resolve(import.meta.dirname, '../../../datos/typst');
if (!instalar && fs.existsSync(typstDeAqui)) fs.cpSync(typstDeAqui, en('datos/typst'), { recursive: true });
Object.assign(process.env, { PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_CLAUDE_FAKE: claude });
const { crearApp } = await import('../src/api/app.js');
const { trozos } = await import('../src/productos/pagina.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, cabeceras = {}) => {
  const r = await app.fetch(new Request(`http://localhost/api/productos${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : cuerpo instanceof Uint8Array ? cuerpo as BodyInit : JSON.stringify(cuerpo) }));
  const b = Buffer.from(await r.arrayBuffer());
  return { estado: r.status, b, x: (() => { try { return JSON.parse(b.toString()); } catch { return null; } })() as any };
};
const acabar = async (id: string) => { for (let i = 0; i < 200; i++) { const l = (await pedir('GET', `/${id}/libro`)).x; if (l.propuesta?.estado !== 'en_curso') return l; await new Promise((r) => setTimeout(r, 50)); } throw new Error('no acaba'); };
const responder = (x: unknown) => fs.writeFileSync(en('respuesta'), typeof x === 'string' ? x : JSON.stringify(x));

// ---- Los textos con formato
assert.deepEqual(trozos('Abre **Ajustes** y *mira* [la web](https://a.es/x?y=1).'), [{ t: 'Abre ' }, { t: 'Ajustes', n: true }, { t: ' y ' }, { t: 'mira', c: true }, { t: ' ' }, { t: 'la web', e: 'https://a.es/x?y=1' }, { t: '.' }]);
assert.deepEqual(trozos('**[uno](https://a.es)**'), [{ t: 'uno', n: true, e: 'https://a.es' }]);
for (const raro of ['2 * 3 * 4', 'sin ** cerrar', '[x](javascript:alert(1))', '#import "x" $a$ <b> \\']) assert.deepEqual(trozos(raro), [{ t: raro }]);

// ---- Guardar capítulos
const indice = { titulo: 'Pan en casa', subtitulo: 'Sin máquinas', resultado: '', capitulos: [{ id: 'c_uno', titulo: 'Uno', resumen: '' }, { id: 'c_dos', titulo: 'Dos', resumen: '' }], otros: [], fuentes: [], por: '', aprobado: true };
const p = (await pedir('POST', '', { titulo: 'Pan', indice })).x, id = p.id as string;
const png = en('foto.png'); assert.equal((await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:s=300x200', '-frames:v', '1', png])).codigo, 0);
const foto = (await pedir('POST', `/${id}/material`, fs.readFileSync(png), { 'x-nombre': 'foto.png' })).x.material[0].id as string;
const bloques = [
  { id: 'b_1', tipo: 'texto', texto: 'Hola **mundo** #panic("no") $x$ \\ @nada.\n\nSegundo párrafo.' }, { id: 'b_2', tipo: 'apartado', texto: 'La masa' },
  { id: 'b_3', tipo: 'lista', numerada: true, items: ['Mezcla', '', 'Reposa'] }, { id: 'b_4', tipo: 'aviso', titulo: 'Ojo', texto: 'Quema' },
  { id: 'b_5', tipo: 'tabla', filas: [['Harina', 'Agua', 'Sal'], ['500 g']], pie: 'Medidas' }, { id: 'b_6', tipo: 'imagen', material: foto, pie: '' }, { id: 'b_7', tipo: 'texto', texto: '   ' }];
const capitulo = (c: string) => `/${id}/libro/capitulos/${c}`;
let r = (await pedir('PUT', capitulo('c_uno'), { titulo: 'La primera masa', bloques, revision: p.revision })).x;
assert.equal(r.revision, p.revision + 1);
let l = (await pedir('GET', `/${id}/libro`)).x;
assert.equal(l.capitulos[0].titulo, 'La primera masa'); assert.equal(l.capitulos[0].bloques.length, 7); assert.deepEqual(l.capitulos[0].bloques[4].filas[1], ['500 g', '', '']); assert.deepEqual(l.imagenes, [{ id: foto, nombre: 'foto.png', dibujo: false }]);
assert.match((await pedir('PUT', capitulo('c_uno'), { titulo: 'x', bloques, revision: p.revision })).x.error, /otra ventana/);
assert.match((await pedir('PUT', capitulo('c_uno'), { titulo: '', bloques, revision: r.revision })).x.error, /no tiene título/);
assert.match((await pedir('PUT', capitulo('c_no'), { titulo: 'x', bloques, revision: r.revision })).x.error, /ya no está/);
assert.match((await pedir('PUT', capitulo('c_uno'), { titulo: 'x', bloques: [{ tipo: 'guion' }], revision: r.revision })).x.error, /no válido/);
assert.match((await pedir('PUT', capitulo('c_uno'), { titulo: 'x', bloques: [{ tipo: 'texto', texto: 'a'.repeat(20_001) }], revision: r.revision })).x.error, /pártelo/);

// La ficha no enseña el texto ni lo borra al guardarse; una imagen en uso no se puede quitar.
let d = (await pedir('GET', `/${id}`)).x;
assert.equal(d.producto.textos, undefined); assert.equal((await pedir('GET', '')).x[0].textos, undefined);
d = (await pedir('PUT', `/${id}`, { ...d.producto, idea: 'otra' })).x;
assert.equal((await pedir('GET', `/${id}/libro`)).x.capitulos[0].bloques.length, 7);
assert.match((await pedir('DELETE', `/${id}/material/${foto}`)).x.error, /La primera masa/);
// Quitar del índice un capítulo escrito guarda antes una versión, y volver a ella devuelve su texto.
await pedir('PUT', `/${id}`, { ...d, indice: { ...d.indice, capitulos: d.indice.capitulos.slice(1) } });
l = (await pedir('GET', `/${id}/libro`)).x;
assert.equal(l.capitulos.length, 1); assert.match(l.versiones[0].nota, /Antes de quitar «La primera masa»/);
l = (await pedir('POST', `/${id}/libro/versiones/${l.versiones[0].numero}/recuperar`)).x;
assert.equal(l.capitulos[0].bloques.length, 7);
l = (await pedir('POST', `/${id}/libro/capitulos`)).x; assert.equal(l.capitulos.at(-1).titulo, 'Capítulo nuevo'); assert.equal(l.capitulos[0].bloques.length, 7);

// La copia lleva el texto, y sus imágenes son las suyas.
const copia = (await pedir('POST', `/${id}/duplicar`)).x.id, lc = (await pedir('GET', `/${copia}/libro`)).x;
assert.equal(lc.capitulos[0].bloques[0].texto, bloques[0].texto); assert.notEqual(lc.capitulos[0].bloques[5].material, foto); assert.equal(lc.capitulos[0].bloques[5].material, lc.imagenes[0].id);

// ---- Un cambio con IA
const cambio = (bloque: string, pide = 'Más corto') => pedir('POST', `/${id}/libro/propuesta`, { capitulo: 'c_uno', bloque, pide });
assert.match((await cambio('b_5')).x.error, /solo cambia/); assert.match((await cambio('b_7')).x.error, /Escribe algo/); assert.match((await cambio('b_1', ' ')).x.error, /qué quieres/); assert.match((await cambio('b_99')).x.error, /ya no está/);
responder({ texto: 'Hola.' });
assert.equal((await cambio('b_1')).x.propuesta.estado, 'en_curso');
l = await acabar(id);
assert.equal(l.propuesta.despues.texto, 'Hola.'); assert.equal(l.propuesta.por, 'Claude'); assert.equal(l.capitulos[0].bloques[0].texto, bloques[0].texto, 'el libro no cambia hasta aceptarlo');
const recibido = fs.readFileSync(en('recibido'), 'utf8'); assert.match(recibido, /Más corto/); assert.match(recibido, /Reposa/);
assert.equal((await pedir('DELETE', `/${id}/libro/propuesta`)).x.propuesta, null);
responder({ items: ['Mezcla todo', 'Reposa'] }); await cambio('b_3'); assert.deepEqual((await acabar(id)).propuesta.despues.items, ['Mezcla todo', 'Reposa']);
responder({ titulo: 'Cuidado', texto: 'Está caliente' }); await cambio('b_4'); assert.equal((await acabar(id)).propuesta.despues.titulo, 'Cuidado');
responder({ nada: 1 }); await cambio('b_1'); assert.match((await acabar(id)).propuesta.paso, /sin un texto/);
responder('espera'); await cambio('b_1');
assert.match((await cambio('b_3')).x.error, /ya está pidiendo/); assert.match((await pedir('DELETE', `/${id}`)).x.error, /está trabajando/);
await pedir('POST', '/cancelar'); assert.equal((await acabar(id)).propuesta.estado, 'cancelada');

// ---- La página
const hayTypst = async () => (await pedir('GET', '/typst')).x as { instalado: boolean; instalando: string | null; error: string };
if (instalar) { await pedir('POST', '/typst'); let e = await hayTypst(); while (e.instalando) { await new Promise((s) => setTimeout(s, 300)); e = await hayTypst(); } assert.equal(e.error, ''); assert.ok(e.instalado); console.log('typst instalado de verdad'); }
if ((await hayTypst()).instalado) {
  const v = (await pedir('GET', `/${id}/vista`)).x;
  assert.equal(v.error, undefined, v.error); assert.equal(v.marcas.c_uno, 3); assert.ok(v.marcas.b_6 >= v.marcas.b_1); assert.equal(v.marcas.b_7, undefined); assert.ok(v.paginas >= 5);
  for (const b of ['b_1', 'b_2', 'b_3', 'b_4', 'b_5', 'b_6', 'c_dos']) assert.ok(v.marcas[b] >= 3, b);
  const [a, b] = await Promise.all([pedir('GET', `/${id}/vista/${v.huella}/3`), pedir('GET', `/${id}/vista/${v.huella}/3`)]);
  assert.equal(a.estado, 200); assert.ok(a.b.subarray(1, 4).equals(Buffer.from('PNG'))); assert.ok(a.b.equals(b.b));
  assert.equal((await pedir('GET', `/${id}/vista`)).x.huella, v.huella, 'si no cambia nada, no se maqueta otra vez');
  for (const mala of [`${v.huella}/999`, `${v.huella}/0`, '..%2F..%2Fplataforma.db/1', 'ffffffffffffffff/1']) assert.equal((await pedir('GET', `/${id}/vista/${mala}`)).estado, 404, mala);
  // Un libro vacío y una imagen que ya no está también se maquetan.
  const vacio = (await pedir('POST', '', { titulo: 'Solo nombre' })).x.id; assert.ok((await pedir('GET', `/${vacio}/vista`)).x.paginas >= 1);
} else console.log('sin Typst en este equipo: la página no se ha probado');
assert.equal((await pedir('DELETE', `/${id}`)).estado, 200); assert.equal(fs.existsSync(en(`datos/productos/${id}`)), false);
assert.equal((await pedir('GET', `/${id}/libro`, undefined, { origin: 'https://malo.example' })).estado, 403);
console.log('productos-editor: ok');
process.exit(0);
