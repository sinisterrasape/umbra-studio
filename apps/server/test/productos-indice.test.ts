// Productos: material, propuesta de índice e ideas, con YouTube y la IA simulados: npx tsx test/productos-indice.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'indice-'));
const en = (f: string) => path.join(tmp, f), poner = (f: string, t: string) => { fs.writeFileSync(en(f), t); return en(f); };
const ytdlp = poner('ytdlp.mjs', `
import fs from 'node:fs';
const a = process.argv.slice(2), modo = fs.existsSync(${JSON.stringify(en('yt'))}) ? fs.readFileSync(${JSON.stringify(en('yt'))}, 'utf8') : '';
if (modo === 'frenado') { process.stderr.write("ERROR: Sign in to confirm you're not a bot"); process.exit(1); }
if (a.includes('--write-info-json')) fs.writeFileSync('original.info.json', JSON.stringify({ title: 'Volcanes', channel: 'Autor', automatic_captions: modo === 'mudo' ? {} : { 'es-orig': [] } }));
else if (a.includes('--write-subs')) fs.writeFileSync('subs.es-orig.vtt', 'WEBVTT\\n\\n00:00:00.000 --> 00:00:02.000\\nEl volcán despierta\\n');
else process.stdout.write(JSON.stringify({ channel_id: 'UC', channel: 'Mi canal', entries: [{ id: 'aaaaaaaaaaa', title: 'Pan sin horno', view_count: 900, duration: 600 }] }));`);
// La IA: guarda lo que recibe y contesta lo que diga «respuesta», o tarda si dice «espera».
const claude = poner('claude.mjs', `
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
fs.writeFileSync(${JSON.stringify(en('recibido'))}, JSON.stringify({ p, args: process.argv.slice(2), archivos: fs.readdirSync('.') }));
const result = fs.readFileSync(${JSON.stringify(en('respuesta'))}, 'utf8');
if (result === 'espera') await new Promise((r) => setTimeout(r, 20000));
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 's', result }) + '\\n');`);
Object.assign(process.env, { PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_YTDLP_FAKE: ytdlp, PLATAFORMA_CLAUDE_FAKE: claude });
const { crearApp } = await import('../src/api/app.js');
const { db } = await import('../src/db.js');
const app = crearApp();
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, cabeceras = {}) => {
  const body = cuerpo === undefined ? undefined : cuerpo instanceof Uint8Array ? cuerpo : JSON.stringify(cuerpo);
  const r = await app.fetch(new Request(`http://localhost/api/productos${ruta}`, { method: metodo, headers: cabeceras, body: body as BodyInit }));
  const t = await r.text();
  return { estado: r.status, x: (() => { try { return JSON.parse(t); } catch { return t; } })() as any };
};
const subir = (id: string, nombre: string, datos: Uint8Array | string) => pedir('POST', `/${id}/material`, typeof datos === 'string' ? Buffer.from(datos) : datos, { 'x-nombre': encodeURIComponent(nombre) });
const acabar = async (leer: () => Promise<any>) => { for (let i = 0; i < 200; i++) { const t = await leer(); if (t.estado !== 'en_curso') return t; await new Promise((r) => setTimeout(r, 50)); } throw new Error('no acaba'); };
const recibido = () => JSON.parse(fs.readFileSync(en('recibido'), 'utf8')) as { p: string; args: string[]; archivos: string[] };
const responder = (x: unknown) => poner('respuesta', typeof x === 'string' ? x : `Aquí va:\n${JSON.stringify(x)}`);
/** Un .docx mínimo, comprimido como los de Word. */
function docx(xml: string) {
  const n = Buffer.from('word/document.xml'), d = Buffer.from(xml), z = deflateRawSync(d), local = Buffer.alloc(30), central = Buffer.alloc(46), fin = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt16LE(n.length, 26);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(crc32(d), 16); central.writeUInt32LE(z.length, 20); central.writeUInt32LE(d.length, 24); central.writeUInt16LE(n.length, 28);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(46 + n.length, 12); fin.writeUInt32LE(30 + n.length + z.length, 16);
  return Buffer.concat([local, n, z, central, n, fin]);
}
/** Un PDF de dos páginas; la segunda, sin texto. */
const pdf = (t: string) => {
  const s = `BT /F1 12 Tf 72 720 Td (${t}) Tj 0 -20 Td (Segunda linea) Tj ET`;
  return Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R 6 0 R]/Count 2>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length ${s.length}>>stream\n${s}\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n6 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF`, 'latin1');
};

const ficha = { titulo: 'Pan', idea: '', publico: '', extension: 'corta' };
const id = (await pedir('POST', '', ficha)).x.id as string;
const carpeta = en(`datos/productos/${id}`);

// Sin nada de lo que partir no se gasta IA.
assert.match((await pedir('POST', `/${id}/indice`, {})).x.error, /algo de lo que partir/);
assert.match((await pedir('POST', `/${id}/indice`, { cambio: 'x' })).x.error, /no hay un índice/);

// ---- Material
let d = (await subir(id, 'C:\\notas\\Receta ñ.docx', docx('<w:document><w:p><w:pPr><w:pStyle w:val="Ttulo1"/></w:pPr><w:r><w:t>Masa &amp; reposo</w:t></w:r></w:p><w:p><w:pPr><w:numPr></w:numPr></w:pPr><w:r><w:t xml:space="preserve">Harina </w:t></w:r><w:r><w:t>fuerte</w:t></w:r><w:r><w:delText>borrado</w:delText></w:r></w:p></w:document>'))).x;
assert.equal(d.material[0].nombre, 'Receta ñ.docx'); assert.equal(d.material[0].tipo, 'documento');
assert.equal((await pedir('GET', `/${id}/material/${d.material[0].id}`)).x, '# Masa & reposo\n\n- Harina fuerte');
d = (await subir(id, 'guia.pdf', pdf('Hornear a 230 grados durante media hora'))).x;
assert.equal(d.material[1].detalle, '2 páginas'); assert.match(d.material[1].aviso, /1 de sus 2/);
assert.match((await pedir('GET', `/${id}/material/${d.material[1].id}`)).x, /^Hornear a 230 grados.*\s+Segunda linea$/);
d = (await subir(id, 'viejo.txt', Buffer.from('Panadería', 'latin1'))).x;
assert.equal((await pedir('GET', `/${id}/material/${d.material[2].id}`)).x, 'Panadería');
const { execFileSync } = await import('node:child_process');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=1600x900', '-frames:v', '1', en('foto.png')]);
d = (await subir(id, 'foto.png', fs.readFileSync(en('foto.png')))).x;
assert.equal(d.material[3].detalle, '1600×900'); assert.ok(fs.existsSync(path.join(carpeta, `${d.material[3].id}.png`)));
d = (await pedir('POST', `/${id}/material/nota`, { nombre: '', texto: ' Con masa madre\nmucho mejor ' })).x;
assert.equal(d.material[4].nombre, 'Con masa madre'); assert.equal(d.material[4].detalle, 'Nota, 5 palabras');
d = (await pedir('POST', `/${id}/material/video`, { enlace: 'youtu.be/abcdefghijk?t=3' })).x;
assert.equal(d.material[5].nombre, 'Volcanes'); assert.match((await pedir('GET', `/${id}/material/${d.material[5].id}`)).x, /Vídeo de Autor[\s\S]*El volcán despierta/);
for (const [r, dice] of [
  [subir(id, 'viejo.doc', 'x'), /antiguo/], [subir(id, 'virus.exe', 'x'), /no se puede leer/], [subir(id, 'roto.docx', 'no es zip'), /roto\.docx.*Word/], [subir(id, 'roto.pdf', 'nada'), /roto\.pdf.*dañado/],
  [subir(id, 'escaneado.pdf', pdf('').toString('latin1').replace('(Segunda linea) Tj', '')), /escaneado/], [subir(id, 'mala.png', 'x'), /imagen/], [subir(id, 'vacio.txt', '  '), /vacío/], [subir(id, 'binario.txt', Buffer.from([1, 0, 2, 0])), /no es de texto/],
  [pedir('POST', `/${id}/material/nota`, { texto: ' ' }), /texto/], [pedir('POST', `/${id}/material/video`, { enlace: 'https://otra.com/watch?v=abcdefghijk' }), /YouTube/], [pedir('POST', `/${id}/material/video`, { enlace: 'https://www.youtube.com/watch?v=abcdefghijk' }), /ya está/],
  [subir('pr_nada', 'a.txt', 'x'), /No existe/],
] as const) { const x = await r; assert.equal(x.estado, 400); assert.match(x.x.error, dice); }
poner('yt', 'mudo'); assert.match((await pedir('POST', `/${id}/material/video`, { enlace: 'https://youtube.com/shorts/bbbbbbbbbbb' })).x.error, /subtítulos/);
poner('yt', 'frenado'); assert.match((await pedir('POST', `/${id}/material/video`, { enlace: 'https://youtube.com/shorts/bbbbbbbbbbb' })).x.error, /pausa/); fs.rmSync(en('yt'));
// De lo que falla no queda nada en el disco.
assert.equal((await pedir('GET', `/${id}`)).x.material.length, 6);
assert.deepEqual(fs.readdirSync(carpeta).filter((f) => /^(llega|video|m_.*(doc|pdf))/.test(f)), []); assert.equal(fs.readdirSync(carpeta).length, 7);
// La IA de verdad no se toca con otra web por medio.
assert.equal((await pedir('POST', `/${id}/indice`, {}, { origin: 'https://otra.web' })).estado, 403);

// ---- El índice
const cap = (titulo: string, mas = {}) => ({ titulo, resumen: `De ${titulo}`, ...mas });
const propuesta = { titulo: 'Pan en casa', subtitulo: 'Sin prisa', resultado: 'Hacer pan', capitulos: [cap('Harina'), cap('Horno', { id: 'c_inventado' }), cap('')], otros: ['Pan en casa', 'Tu pan', 3], fuentes: [{ titulo: 'Mal', url: 'javascript:x' }] };
responder(propuesta);
assert.equal((await pedir('POST', `/${id}/indice`, { ia: 'nadie' })).estado, 400);
assert.equal((await pedir('POST', `/${id}/indice`, {})).x.tarea.estado, 'en_curso');
const tarea = () => pedir('GET', `/${id}`).then((r) => r.x.tarea);
assert.equal((await acabar(tarea)).estado, 'lista');
let p = (await pedir('GET', `/${id}`)).x.producto, r = recibido();
assert.deepEqual(p.indice.capitulos.map((c: any) => c.titulo), ['Harina', 'Horno']); assert.notEqual(p.indice.capitulos[1].id, 'c_inventado');
assert.deepEqual([p.indice.otros, p.indice.fuentes, p.indice.por, p.indice.aprobado], [['Tu pan'], [], 'Claude', false]);
for (const t of ['Masa & reposo', 'Hornear a 230', 'El volcán despierta', 'imagen-1.jpg', 'entre 4 y 6', 'No busques en la web']) assert.ok(r.p.includes(t), t);
assert.ok(r.archivos.includes('imagen-1.jpg')); assert.ok(!r.args.includes('--allowedTools')); assert.ok(!fs.existsSync(path.join(carpeta, 'ia')));
assert.equal((await pedir('GET', `/${id}`)).x.versiones.length, 0);

// Cambios: con la web, los capítulos que siguen conservan su id y lo de antes queda en una versión.
p = (await pedir('PUT', `/${id}`, { ...p, web: true })).x;
const [harina] = p.indice.capitulos;
responder({ ...propuesta, titulo: '', capitulos: [cap('Harinas', { id: harina.id }), cap('Copia', { id: harina.id }), cap('Nuevo')], fuentes: [{ titulo: 'Web', url: 'https://pan.es/a' }, { titulo: 'Otra vez', url: 'https://pan.es/a' }] });
await pedir('POST', `/${id}/indice`, { cambio: 'Junta los dos' }); await acabar(tarea);
d = (await pedir('GET', `/${id}`)).x; r = recibido();
assert.equal(d.producto.indice.titulo, 'Pan en casa'); assert.equal(d.producto.indice.capitulos[0].id, harina.id); assert.equal(new Set(d.producto.indice.capitulos.map((c: any) => c.id)).size, 3);
assert.deepEqual(d.producto.indice.fuentes, [{ titulo: 'Web', url: 'https://pan.es/a' }]);
assert.ok(r.p.includes('Junta los dos') && r.p.includes(harina.id)); assert.equal(r.args[r.args.indexOf('--allowedTools') + 1], 'WebSearch');
assert.deepEqual(d.versiones.map((v: any) => v.nota), ['Antes de pedir cambios a la IA']);
d = (await pedir('POST', `/${id}/versiones/1/recuperar`)).x; assert.equal(d.producto.indice.capitulos[0].titulo, 'Harina');

// Aprobar pide que esté completo; aprobado, la IA no lo toca.
p = d.producto;
for (const [mal, dice] of [[{ titulo: '' }, /título al libro/], [{ capitulos: [] }, /no tiene capítulos/], [{ capitulos: [cap('A'), cap(' ')] }, /capítulo 2/], [{ aprobado: false, capitulos: Array(41).fill(cap('A')) }, /40/]] as const) {
  const x = await pedir('PUT', `/${id}`, { ...p, indice: { ...p.indice, aprobado: true, ...mal } }); assert.equal(x.estado, 400); assert.match(x.x.error, dice);
}
p = (await pedir('PUT', `/${id}`, { ...p, indice: { ...p.indice, aprobado: true } })).x; assert.equal(p.indice.aprobado, true);
assert.match((await pedir('POST', `/${id}/indice`, {})).x.error, /aprobado/);
p = (await pedir('PUT', `/${id}`, { ...p, indice: { ...p.indice, aprobado: false } })).x;

// Una respuesta sin índice no borra el que hay; sin IA se dice; cancelar funciona y, mientras tanto, no se borra ni se pide otra cosa.
for (const [resp, dice] of [['{"capitulos": []}', /sin un índice/], ['no sé', /Ninguna de tus IA/]] as const) {
  responder(resp); await pedir('POST', `/${id}/indice`, {}); const t = await acabar(tarea);
  assert.equal(t.estado, 'error'); assert.match(t.paso, dice);
}
responder('espera'); await pedir('POST', `/${id}/indice`, {});
assert.match((await pedir('DELETE', `/${id}`)).x.error, /está trabajando/); assert.match((await pedir('POST', '/ideas', { tema: 'x' })).x.error, /otro producto/); assert.match((await pedir('POST', `/${id}/versiones/1/recuperar`)).x.error, /está trabajando/);
await new Promise((x) => setTimeout(x, 400)); await pedir('POST', '/cancelar');
assert.equal((await acabar(tarea)).estado, 'cancelada'); assert.deepEqual((await pedir('GET', `/${id}`)).x.producto.indice, p.indice);

// Material enorme: el principio en la pregunta y el resto en un archivo. Lo corto, entero.
responder(propuesta); await subir(id, 'largo.txt', `INICIO ${'palabra '.repeat(40000)} FINAL`); await pedir('POST', `/${id}/indice`, {});
let t = await acabar(tarea); r = recibido();
assert.match(t.avisos[0], /muy largo/); assert.ok(r.p.length < 130_000 && r.p.includes('INICIO') && !r.p.includes('FINAL') && r.p.includes('Con masa madre')); assert.ok(r.archivos.some((f) => /^material-\d\.txt$/.test(f)));

// ---- Desde un canal
const canal = { id: `UC${'x'.repeat(22)}`, nombre: 'Mi canal' };
const c1 = (await pedir('POST', '', { ...ficha, canal })).x; assert.deepEqual(c1.canal, canal);
await pedir('POST', `/${c1.id}/indice`, {}); t = await acabar(() => pedir('GET', `/${c1.id}`).then((x) => x.x.tarea));
assert.equal(t.estado, 'lista'); assert.ok(recibido().p.includes('Pan sin horno'));
poner('yt', 'frenado'); await pedir('POST', `/${c1.id}/indice`, {}); t = await acabar(() => pedir('GET', `/${c1.id}`).then((x) => x.x.tarea));
assert.match(t.paso, /no ha dejado leer/);
await pedir('PUT', `/${c1.id}`, { ...(await pedir('GET', `/${c1.id}`)).x.producto, idea: 'Pan' }); await pedir('POST', `/${c1.id}/indice`, {}); t = await acabar(() => pedir('GET', `/${c1.id}`).then((x) => x.x.tarea));
assert.equal(t.estado, 'lista'); assert.match(t.avisos[0], /sale sin ellos/); fs.rmSync(en('yt'));

// ---- Ideas
assert.equal((await pedir('GET', '/ideas')).x, null); assert.match((await pedir('POST', '/ideas', { tema: ' ' })).x.error, /tema o elige/);
const idea = { titulo: 'Pan fácil', idea: 'Una guía', publico: 'Gente sin tiempo', porque: 'Ahorra' }, lasIdeas = () => pedir('GET', '/ideas').then((x) => x.x);
responder({ ideas: [idea, { titulo: 'Sin idea' }, idea, idea, idea, idea, idea] }); await pedir('POST', '/ideas', { tema: 'pan', canal });
t = await acabar(lasIdeas); assert.equal(t.ideas.length, 5); assert.deepEqual(t.ideas[0], idea); assert.deepEqual([t.tema, t.canal, t.por], ['pan', 'Mi canal', 'Claude']); assert.ok(recibido().p.includes('Pan sin horno'));
responder('no'); await pedir('POST', '/ideas', { tema: 'otro' }); t = await acabar(lasIdeas); assert.equal(t.estado, 'error'); assert.equal(t.ideas.length, 5); assert.equal(t.tema, 'pan');

// ---- Copiar se lleva el material aparte; quitar y borrar limpian el disco.
const copia = (await pedir('POST', `/${id}/duplicar`)).x; d = (await pedir('GET', `/${copia.id}`)).x;
assert.equal(d.material.length, 7); assert.equal(d.producto.indice.titulo, 'Pan en casa');
const foto = d.material.find((m: any) => m.tipo === 'imagen');
assert.equal((await pedir('DELETE', `/${copia.id}/material/${foto.id}`)).x.material.length, 6); assert.equal(fs.readdirSync(en(`datos/productos/${copia.id}`)).length, 6);
assert.equal((await pedir('GET', `/${copia.id}/material/${foto.id}`)).estado, 404); assert.equal((await pedir('GET', `/${copia.id}/material/..%2F..%2Fplataforma.db`)).estado, 404);
assert.equal((await pedir('DELETE', `/${copia.id}`)).estado, 200); assert.ok(!fs.existsSync(en(`datos/productos/${copia.id}`))); assert.equal((await pedir('GET', `/${id}`)).x.material.length, 7);
db.close(); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
console.log('productos-indice: ok');
