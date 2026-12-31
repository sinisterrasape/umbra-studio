// Productos: el diseño del libro y las descargas en PDF, EPUB y ZIP. No usa IA: npx tsx test/productos-exportar.test.ts
// Necesita el Typst de datos/typst; si esta copia de Umbra no lo tiene, solo prueba el diseño.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exportar-')), en = (f: string) => path.join(tmp, f), typstDeAqui = path.resolve(import.meta.dirname, '../../../datos/typst');
if (fs.existsSync(typstDeAqui)) fs.cpSync(typstDeAqui, en('datos/typst'), { recursive: true });
Object.assign(process.env, { PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos') });
const { crearApp } = await import('../src/api/app.js');
const { ejecutar } = await import('../src/util.js');
const { leerDeZip } = await import('../src/zip.js');
const app = crearApp();
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, cabeceras = {}) => {
  const r = await app.fetch(new Request(ruta.startsWith('/api') ? `http://localhost${ruta}` : `http://localhost/api/productos${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : cuerpo instanceof Uint8Array ? cuerpo as BodyInit : JSON.stringify(cuerpo) }));
  const b = Buffer.from(await r.arrayBuffer());
  return { estado: r.status, b, r, x: (() => { try { return JSON.parse(b.toString()); } catch { return null; } })() as any };
};

const indice = { titulo: 'Pan & masa: «guía» <1>', subtitulo: 'Sin máquinas', resultado: '', capitulos: [{ id: 'c_uno', titulo: 'La primera & única', resumen: '' }, { id: 'c_dos', titulo: 'Sin escribir', resumen: '' }], otros: [], fuentes: [], por: '', aprobado: false };
const p = (await pedir('POST', '', { titulo: 'Pan', indice })).x, id = p.id as string;
const subir = async (nombre: string, medida: string) => {
  assert.equal((await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc=s=${medida}`, '-frames:v', '1', en(nombre)])).codigo, 0);
  return (await pedir('POST', `/${id}/material`, fs.readFileSync(en(nombre)), { 'x-nombre': encodeURIComponent(nombre) })).x.material.at(-1).id as string;
};
const foto = await subir('foto.png', '300x200'), web = await subir('grande.webp', '2400x1200'), tapa = await subir('tapa.jpg', '800x1200');
const bloques = [
  { id: 'b_1', tipo: 'texto', texto: 'Hola **mundo** & <b>nada</b>\u0001 [la web](https://a.es/x?y=1&z=ñ).\n\nSegundo *párrafo*.' }, { id: 'b_2', tipo: 'apartado', texto: 'La **masa** & más' },
  { id: 'b_3', tipo: 'lista', numerada: true, items: ['Mezcla', '', 'Reposa'] }, { id: 'b_4', tipo: 'aviso', titulo: 'Ojo', texto: 'Quema' },
  { id: 'b_5', tipo: 'tabla', filas: [['Harina', 'Agua'], ['500 g', '']], pie: 'Medidas' }, { id: 'b_6', tipo: 'imagen', material: foto, pie: 'Una "foto"' }, { id: 'b_7', tipo: 'imagen', material: web, pie: '' }, { id: 'b_8', tipo: 'texto', texto: ' ' }];
assert.ok((await pedir('PUT', `/${id}/libro/capitulos/c_uno`, { titulo: 'La primera & única', bloques, revision: (await pedir('GET', `/${id}`)).x.producto.revision })).x.revision);

// ---- El diseño
const catalogo = (await pedir('GET', '/plantillas')).x;
assert.equal(catalogo.plantillas.length, 12); assert.equal(catalogo.portadas.length, 9);
let l = (await pedir('GET', `/${id}/libro`)).x;
assert.deepEqual(l.diseno, { plantilla: 'moderna', portada: 'lisa', color: '', imagen: null, tamano: 'a5', autor: '' });
const base = { ...l.diseno, titulo: indice.titulo, subtitulo: 'Sin máquinas ni prisas' }, disenar = (x: object) => pedir('PUT', `/${id}/libro/diseno`, { ...base, ...x });
for (const [malo, dice] of [[{ plantilla: '../x' }, /plantilla no existe/], [{ portada: 'x' }, /portada no existe/], [{ tamano: 'a3' }, /Tamaño/], [{ color: 'red' }, /Color/], [{ titulo: ' ' }, /título/]] as const) assert.match((await disenar(malo)).x.error, dice);
l = (await disenar({ plantilla: 'noche', portada: 'foto-entera', color: '#F2C14E', imagen: tapa, autor: 'Ana' })).x;
assert.deepEqual(l.diseno, { plantilla: 'noche', portada: 'foto-entera', color: '#f2c14e', imagen: tapa, tamano: 'a5', autor: 'Ana' });
assert.equal(l.subtitulo, 'Sin máquinas ni prisas'); assert.equal(l.capitulos[0].bloques.length, 8);
assert.match((await pedir('DELETE', `/${id}/material/${tapa}`)).x.error, /la portada/); assert.match((await pedir('DELETE', `/${id}/material/${foto}`)).x.error, /el capítulo «La primera/);
// Una versión guarda el diseño; guardar la ficha no lo pierde; una copia usa su propia imagen.
await pedir('POST', `/${id}/libro/versiones`, { nota: 'Con foto' });
l = (await disenar({ plantilla: 'crema' })).x; assert.equal(l.diseno.plantilla, 'crema');
l = (await pedir('POST', `/${id}/libro/versiones/${l.versiones.find((v: any) => v.nota === 'Con foto').numero}/recuperar`)).x; assert.equal(l.diseno.plantilla, 'noche'); assert.equal(l.diseno.imagen, tapa);
const ficha = (await pedir('GET', `/${id}`)).x.producto; assert.equal(ficha.diseno, undefined);
await pedir('PUT', `/${id}`, { ...ficha, nicho: 'Cocina' }); assert.equal((await pedir('GET', `/${id}/libro`)).x.diseno.autor, 'Ana');
const copia = (await pedir('POST', `/${id}/duplicar`)).x, lc = (await pedir('GET', `/${copia.id ?? copia.producto.id}/libro`)).x;
assert.equal(lc.diseno.plantilla, 'noche'); assert.notEqual(lc.diseno.imagen, tapa); assert.ok(lc.imagenes.some((m: any) => m.id === lc.diseno.imagen));

// ---- Las descargas
if (!fs.existsSync(typstDeAqui)) { console.log('productos-exportar: ok (sin Typst: las descargas no se han probado)'); process.exit(0); }
assert.match((await pedir('POST', `/${id}/exportar/pdf`)).x.error, /Aprueba el índice/);
{ const f = (await pedir('GET', `/${id}`)).x.producto; await pedir('PUT', `/${id}`, { ...f, indice: { ...f.indice, aprobado: true } }); }
assert.match((await pedir('POST', `/${id}/exportar/exe`)).x.error, /no existe/);
// Con un capítulo vacío no se descarga.
assert.match((await pedir('POST', `/${id}/exportar/pdf`)).x.error, /fallo grave/);
{ const x = (await pedir('GET', `/${id}/libro`)).x; for (const c of x.capitulos.filter((y: any) => !y.bloques.length)) await pedir('PUT', `/${id}/libro/capitulos/${c.id}`, { titulo: c.titulo, bloques: [{ tipo: 'texto', texto: 'Ya escrito.' }], revision: (await pedir('GET', `/${id}/libro`)).x.revision }); }
const bajar = async (que: string) => {
  const e = (await pedir('POST', `/${id}/exportar/${que}`)).x; assert.ok(e.url, JSON.stringify(e));
  const d = await pedir('GET', e.url); assert.equal(d.b.length, e.tam); assert.equal(decodeURIComponent(d.r.headers.get('content-disposition')!.split("''")[1]), `Pan & masa «guía» 1.${que}`);
  return d;
};
const pdf = await bajar('pdf'); assert.equal(pdf.b.toString('latin1', 0, 5), '%PDF-'); assert.equal(pdf.r.headers.get('content-type'), 'application/pdf');
const epub = await bajar('epub'), ruta = en('libro.epub'); fs.writeFileSync(ruta, epub.b);
assert.equal(epub.b.toString('latin1', 30, 58), 'mimetypeapplication/epub+zip'); assert.equal(epub.b.readUInt16LE(8), 0);

// Un XML está bien escrito si cada etiqueta se cierra y no quedan & ni < sueltos.
const archivo = (n: string) => { const b = leerDeZip(ruta, n, 50e6); assert.ok(b, `falta ${n}`); return b; };
function xml(n: string) {
  const t = archivo(n).toString('utf8'), pila: string[] = [], resto = t.replace(/<\?xml[^>]*\?>|<!DOCTYPE html>/g, '').replace(/<(\/?)([\w:]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g, (_, cierra, e, __, solo) => { if (cierra) assert.equal(pila.pop(), e, n); else if (!solo) pila.push(e); return ''; });
  assert.deepEqual(pila, [], n); assert.ok(!resto.includes('<') && !/&(?!amp;|lt;|gt;|quot;)/.test(t) && !/[\u0000-\u0008]/.test(t), n);
  return t;
}
assert.match(xml('META-INF/container.xml'), /OEBPS\/libro\.opf/);
const opf = xml('OEBPS/libro.opf'), items = [...opf.matchAll(/<item id="([^"]+)" href="([^"]+)" media-type="([^"]+)"/g)].map((m) => ({ id: m[1], href: m[2], tipo: m[3] }));
assert.equal(new Set(items.map((i) => i.id)).size, items.length); assert.match(opf, /<dc:creator>Ana</); assert.match(opf, /<dc:title id="titulo">Pan &amp; masa: «guía» &lt;1&gt;</);
for (const m of opf.matchAll(/idref="([^"]+)"/g)) assert.ok(items.some((i) => i.id === m[1]));
const paginas = new Map(items.filter((i) => i.tipo.includes('xml')).map((i) => [i.href, xml(`OEBPS/${i.href}`)]));
for (const i of items) archivo(`OEBPS/${i.href}`);
// Todo lo que se enlaza existe, también los apartados.
for (const [n, t] of paginas) for (const m of t.matchAll(/(?:href|src)="(?!https?:)([^"#]*)(?:#([^"]+))?"/g)) { assert.ok(items.some((i) => i.href === m[1]), `${n} → ${m[1]}`); if (m[2]) assert.ok(paginas.get(m[1])!.includes(`id="${m[2]}"`)); }
const uno = paginas.get('capitulo-1.xhtml')!;
for (const x of ['<strong>mundo</strong> &amp; &lt;b&gt;nada&lt;/b&gt;', 'href="https://a.es/x?y=1&amp;z=%C3%B1"', '<ol><li>Mezcla</li><li>Reposa</li></ol>', '<th>Harina</th>', 'alt="Una &quot;foto&quot;"']) assert.ok(uno.includes(x), x);
fs.writeFileSync(en('w.png'), archivo(`OEBPS/${web}.png`));
assert.equal((await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height', '-of', 'csv=p=0', en('w.png')])).salida.trim(), 'png,1600,800');
fs.writeFileSync(en('p.jpg'), archivo('OEBPS/portada.jpg'));
const alto = Number((await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'stream=height', '-of', 'csv=p=0', en('p.jpg')])).salida.trim()); assert.ok(alto > 2400 && alto < 2600, String(alto));

// El ZIP lo abre Windows, no solo Umbra.
fs.writeFileSync(en('todo.zip'), (await bajar('zip')).b); fs.mkdirSync(en('fuera'));
assert.equal((await ejecutar(process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'unzip', process.platform === 'win32' ? ['-xf', en('todo.zip'), '-C', en('fuera')] : ['-q', en('todo.zip'), '-d', en('fuera')])).codigo, 0);
assert.deepEqual(fs.readdirSync(en('fuera')).sort(), ['Imágenes', 'Pan & masa «guía» 1.epub', 'Pan & masa «guía» 1.pdf', 'Portada.jpg']); assert.deepEqual(fs.readdirSync(en('fuera/Imágenes')).sort(), ['foto.png', 'grande.webp']);
assert.ok(fs.readFileSync(en('fuera/Pan & masa «guía» 1.epub')).equals(epub.b));

// Las doce plantillas, las nueve portadas y los tres tamaños salen con este libro.
const tamanos = ['a5', '15x23', 'a4'];
for (const [n, t] of catalogo.plantillas.entries()) {
  await disenar({ plantilla: t.id, portada: catalogo.portadas[n % 9].id, tamano: tamanos[n % 3], imagen: n % 2 ? tapa : null });
  const v = (await pedir('GET', `/${id}/vista`)).x; assert.ok(v.paginas >= 4 && v.marcas.c_dos, `${t.id}: ${JSON.stringify(v)}`);
}
assert.equal((await pedir('GET', `/${id}/descarga/..%2F..%2Fx/pdf`)).estado, 404); assert.equal((await pedir('GET', `/${id}/descarga/0123456789abcdef/pdf`)).estado, 404);
console.log('productos-exportar: ok');
process.exit(0);
