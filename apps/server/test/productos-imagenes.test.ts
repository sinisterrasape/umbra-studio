// Productos: la lista de imágenes, los dibujos, las fotos gratis y sus créditos. La IA y los bancos de fotos son simulados: npx tsx test/productos-imagenes.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imagenes-')), en = (f: string) => path.join(tmp, f);
fs.writeFileSync(en('claude.mjs'), `
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const f = ${JSON.stringify(en('cola'))}, cola = JSON.parse(fs.readFileSync(f, 'utf8')), result = cola.shift() ?? 'no sé';
fs.writeFileSync(f, JSON.stringify(cola));
fs.appendFileSync(${JSON.stringify(en('recibido'))}, JSON.stringify({ p, args: process.argv.slice(2), archivos: fs.readdirSync('.') }) + '\\n');
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 's', total_cost_usd: 0.1, result }) + '\\n');`);
const typst = path.resolve(import.meta.dirname, '../../../datos/typst');
assert.ok(fs.existsSync(typst), 'Hace falta Typst en datos/typst'); fs.cpSync(typst, en('datos/typst'), { recursive: true });
const { ejecutar } = await import('../src/util.js');
const foto = async (n: string, color: string) => { assert.equal((await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=${color}:s=1024x683`, '-frames:v', '1', en(n)])).codigo, 0); return fs.readFileSync(en(n)); };
const jpg = await foto('f.jpg', 'orange'), otra = await foto('g.png', 'green');
// ---- Los bancos de fotos, simulados
let buscadas = 0, agotado = false; const pedidas: string[] = [];
const banco = http.createServer((q, r) => {
  const u = new URL(q.url!, 'http://x'), yo = `http://127.0.0.1:${(banco.address() as any).port}`, json = (x: unknown, h = {}) => { r.writeHead(200, { 'content-type': 'application/json', ...h }); r.end(JSON.stringify(x)); };
  pedidas.push(q.url!);
  if (u.pathname === '/v1/images/') {
    if (agotado) { r.writeHead(429); return r.end('{}'); }
    buscadas++;
    const f = (id: string, license: string, mas = {}) => ({ id, title: `Pan <${id}>`, creator: 'Ana & Co', creator_url: 'https://fotos.es/ana', foreign_landing_url: `https://fotos.es/${id}`, url: `${yo}/salto/${id}.jpg`, thumbnail: `${yo}/f.jpg`, license, license_version: '2.0', license_url: 'https://creativecommons.org/licenses/by/2.0/', width: 1024, height: 683, ...mas });
    return json({ page_count: 2, results: [f('uno', 'by'), f('dos', 'cc0'), f('sa', 'by-sa'), f('nc', 'by-nc'), f('mini', 'by', { width: 300 }), f('rara', 'by', { url: 'file:///c:/x' }), f('html', 'by', { url: `${yo}/html` })] }, { 'x-ratelimit-available-anon_search': '7' });
  }
  if (u.pathname === '/v1/search') { if (q.headers.authorization !== 'clavebuena-de-pexels-123456') { r.writeHead(401); return r.end('{}'); } return json({ next_page: null, photos: [{ id: 9, url: 'https://www.pexels.com/photo/9', alt: 'Horno', photographer: 'Leo', photographer_url: 'https://www.pexels.com/@leo', width: 4000, height: 3000, src: { medium: `${yo}/f.jpg`, large2x: `${yo}/g.png` } }] }); }
  if (u.pathname.startsWith('/salto/')) { r.writeHead(302, { location: '/f.jpg' }); return r.end(); }
  if (u.pathname === '/f.jpg') { r.writeHead(200, { 'content-type': 'image/jpeg' }); return r.end(jpg); }
  if (u.pathname === '/g.png') { r.writeHead(200, { 'content-type': 'image/png' }); return r.end(otra); }
  r.writeHead(200, { 'content-type': 'text/html' }); r.end('<p>');
});
await new Promise<void>((s) => banco.listen(0, '127.0.0.1', s));
const base = `http://127.0.0.1:${(banco.address() as any).port}`;
Object.assign(process.env, { PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_CLAUDE_FAKE: en('claude.mjs'), PLATAFORMA_CLAVES: en('claves.json'), PLATAFORMA_OPENVERSE_URL: base, PLATAFORMA_PEXELS_URL: base });
const { crearApp } = await import('../src/api/app.js');
const { leerSvg, pintar, problemas } = await import('../src/productos/svg.js');
const app = crearApp();
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, cabeceras = {}) => { const r = await app.fetch(new Request(`http://localhost/api/productos${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : cuerpo instanceof Uint8Array ? cuerpo as BodyInit : JSON.stringify(cuerpo) })); const b = Buffer.from(await r.arrayBuffer()); return { estado: r.status, b, x: (() => { try { return JSON.parse(b.toString()); } catch { return null; } })() as any }; };
const cola = (...xs: string[]) => { fs.writeFileSync(en('cola'), JSON.stringify(xs)); fs.rmSync(en('recibido'), { force: true }); };
const recibido = () => fs.readFileSync(en('recibido'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) as { p: string; args: string[]; archivos: string[] }[];

// ---- Lo que se admite en un dibujo
const svg = (dentro: string, alto = 300) => `<svg viewBox="0 0 800 ${alto}" xmlns="http://www.w3.org/2000/svg">${dentro}</svg>`;
const quejas: string[] = [], malo = leerSvg(svg('<script>alert(1)</script><rect x="1" y="2" width="30" height="40" onclick="x()" style="fill:url(http://x)" fill="url(#a)" stroke="principal"/><image href="file:///c:/x"/><foreignObject><text>no</text></foreignObject><g><text x="5" y="50" fill="texto">a &amp; b &lt;c</text></g><use href="#x"/>'), quejas)!;
const limpio = pintar(malo, '#1d5fa8', 'esquema');
assert.doesNotMatch(limpio, /script|onclick|style|url\(|image|foreign|href|alert|>no</i); assert.match(limpio, /a &amp; b &lt;c/); assert.ok(quejas.some((x) => /script/.test(x)) && quejas.some((x) => /color/.test(x)));
assert.equal(leerSvg('BIEN'), null); assert.equal(leerSvg('<svg viewBox="0 0 100 100"><rect/></svg>'), null);
const cajas = (t: string, x = 40) => svg(`<rect x="${x}" y="80" width="200" height="90" rx="10" fill="claro" stroke="principal" stroke-width="2.5"/><text x="${x + 100}" y="135" font-size="28" text-anchor="middle">${t}</text>`);
assert.deepEqual(problemas(leerSvg(cajas('Idea'))!), []);
assert.match(problemas(leerSvg(cajas('Una frase larguísima que no cabe'))!).join(), /no cabe en su recuadro/); assert.match(problemas(leerSvg(cajas('Fuera', 690))!).join(), /se sale/);
assert.match(problemas(leerSvg(svg('<text x="50" y="50" font-size="28">Uno</text><text x="60" y="55" font-size="28">Dos</text><text x="50" y="200" font-size="12">mini</text>'))!).join(), /se pisan.*|pequeño/);
const m1 = pintar(leerSvg(cajas('Idea'))!, '#1d5fa8', 'mano'); assert.match(m1, /Caveat/); assert.match(m1, /<path /); assert.equal(m1, pintar(leerSvg(cajas('Idea'))!, '#1d5fa8', 'mano'), 'el trazo a mano sale siempre igual');
assert.match(pintar(leerSvg(cajas('Idea'))!, '#ffee00', 'esquema'), /stroke="#(?!ffee00)/, 'un color claro se oscurece para que se lea');

// ---- Un libro
const indice = { titulo: 'Pan en casa', subtitulo: '', resultado: '', capitulos: ['uno', 'dos'].map((t) => ({ id: `c_${t}`, titulo: `Cap ${t}`, resumen: '' })), otros: [], fuentes: [], por: '', aprobado: true };
const p = (await pedir('POST', '', { titulo: 'Pan', indice })).x, id = p.id as string, r = `/${id}/imagenes`;
assert.match((await pedir('POST', `${r}/proponer`, {})).x.error, /Escribe algún capítulo/);
const propia = (await pedir('POST', `/${id}/material`, jpg, { 'x-nombre': 'mia.jpg' })).x.material[0].id;
let l = (await pedir('GET', `/${id}/libro`)).x;
await pedir('PUT', `/${id}/libro/capitulos/c_uno`, { titulo: 'Cap uno', revision: l.revision, bloques: [{ id: 'b_a', tipo: 'texto', texto: 'Primero la masa.' }, { id: 'b_b', tipo: 'texto', texto: 'Luego el horno.' }] });
const acabar = async (que: 'tarea' | 'boceto') => { for (let i = 0; i < 600; i++) { const x = (await pedir('GET', r)).x; if (x[que]?.estado !== 'en_curso') return x; await new Promise((s) => setTimeout(s, 50)); } throw new Error('no acaba'); };
cola(JSON.stringify({ imagenes: [{ capitulo: 1, tras: 1, tipo: 'dibujo', que: 'Los pasos de la masa', pie: 'De la harina a la masa' }, { capitulo: 1, tras: 2, tipo: 'foto', que: 'Un horno', pie: '', busca: 'bread oven' }, { capitulo: 2, tras: 1, tipo: 'foto', que: 'sin texto' }, { capitulo: 1, tras: 1, tipo: 'raro', que: 'x' }, { capitulo: 1, tras: 99, tipo: 'flow', que: 'Una escena', prompt: 'A scene' }] }));
await pedir('POST', `${r}/proponer`, {}); let x = await acabar('tarea'); assert.equal(x.tarea.estado, 'lista', x.tarea.paso);
assert.deepEqual(x.lista.map((y: any) => [y.tipo, y.tras]).sort(), [['dibujo', 'b_a'], ['flow', ''], ['foto', 'b_b']]);
const [y0] = recibido(); assert.match(y0.p, /\[2\] Luego el horno/); assert.ok(y0.archivos.includes('imagen-1.jpg')); assert.equal(x.gasto.respuestas, 1);
const de = (t: string) => x.lista.find((y: any) => y.tipo === t);

// ---- Un dibujo: corrige lo que no cabe, lo mira y se retoca; se ve antes de usarlo.
cola(cajas('Esta frase no cabe de ninguna manera'), cajas('Masa'), cajas('Masa lista'));
await pedir('POST', `${r}/dibujo`, { que: 'Los pasos', capitulo: 'c_uno' }); x = await acabar('boceto'); assert.equal(x.boceto.estado, 'lista', x.boceto.paso); assert.deepEqual(x.boceto.avisos, []);
const [a, b, c] = recibido(); assert.match(a.p, /Primero la masa/); assert.match(b.p, /no cabe en su recuadro/); assert.ok(c.archivos.includes('queda.png')); assert.equal(x.gasto.respuestas, 4);
let png = await pedir('GET', `${r}/dibujo.png`); assert.equal(png.estado, 200); assert.equal(png.b.subarray(1, 4).toString(), 'PNG'); assert.equal(png.b.readUInt32BE(16), 1600);
const dib = (await pedir('POST', `${r}/dibujo/usar`, {})).x.material as string; x = (await pedir('GET', r)).x; assert.equal(x.boceto, null); assert.ok(x.imagenes.find((i: any) => i.id === dib).dibujo);
let d = (await pedir('POST', `${r}/${de('dibujo').id}/poner`, { material: dib })).x; l = (await pedir('GET', `/${id}/libro`)).x;
assert.deepEqual(l.capitulos[0].bloques.map((k: any) => k.tipo), ['texto', 'imagen', 'texto']); assert.equal(l.capitulos[0].bloques[1].pie, 'De la harina a la masa'); assert.ok(d.imagenes.lista.find((k: any) => k.tipo === 'dibujo').puesta);
// Pedir un cambio parte del que ya está en el libro. Contestar BIEN lo deja como está.
cola(cajas('Amasar'), 'BIEN'); await pedir('POST', `${r}/dibujo`, { cambio: 'Otra palabra', material: dib }); x = await acabar('boceto'); assert.equal(x.boceto.estado, 'lista', x.boceto.paso); assert.match(recibido()[0].p, /Masa lista/);
const dib2 = (await pedir('POST', `${r}/dibujo/usar`, {})).x.material; await pedir('POST', `${r}/${de('dibujo').id}/poner`, { material: dib2 });
l = (await pedir('GET', `/${id}/libro`)).x; assert.equal(l.capitulos[0].bloques.length, 3, 'cambia la imagen, no añade otra'); assert.equal(l.capitulos[0].bloques[1].material, dib2);
cola('no puedo', 'tampoco'); await pedir('POST', `${r}/dibujo`, { que: 'x' }); x = await acabar('boceto'); assert.equal(x.boceto.estado, 'error'); assert.equal((await pedir('DELETE', `${r}/dibujo`)).estado, 200);
// El color y el trazo a mano cambian el dibujo sin IA.
const antes = (await pedir('GET', `/${id}/material/${dib2}`)).b; await pedir('PUT', `${r}/aspecto`, { aspecto: 'mano' }); const mano = (await pedir('GET', `/${id}/material/${dib2}`)).b; assert.ok(!antes.equals(mano)); assert.match((await pedir('PUT', `${r}/aspecto`, { aspecto: 'x' })).x.error, /no existe/);

// ---- Las fotos
let f = (await pedir('POST', '/fotos/buscar', { servicio: 'openverse', texto: 'bread' })).x; assert.deepEqual(f.fotos.map((k: any) => [k.id, k.libre]), [['uno', false], ['dos', true], ['html', false]]); assert.equal(f.quedan, 7); assert.equal(f.hayMas, true); assert.match(pedidas.at(-1)!, /license=by%2Ccc0%2Cpdm/);
await pedir('POST', '/fotos/buscar', { servicio: 'openverse', texto: ' Bread ' }); assert.equal(buscadas, 1, 'la misma búsqueda no gasta otra');
agotado = true; assert.match((await pedir('POST', '/fotos/buscar', { texto: 'oven' })).x.error, /10 búsquedas/);
assert.match((await pedir('POST', '/fotos/buscar', { servicio: 'pexels', texto: 'oven' })).x.error, /Falta tu clave/);
assert.match((await pedir('PUT', '/fotos/pexels', { clave: 'clavemala-de-pexels-1234567' })).x.error, /no reconoce/); assert.match((await pedir('PUT', '/fotos/pexels', { clave: 'corta' })).x.error, /no parece/); assert.equal((await pedir('PUT', '/fotos/pexels', { clave: 'clavebuena-de-pexels-123456' }, { origin: 'https://malo.com' })).estado, 403);
assert.equal((await pedir('PUT', '/fotos/pexels', { clave: 'clavebuena-de-pexels-123456' })).x.hayPexels, true); assert.doesNotMatch(JSON.stringify((await pedir('GET', r)).x), /clavebuena/);
f = (await pedir('POST', '/fotos/buscar', { servicio: 'pexels', texto: 'oven' })).x; assert.equal(f.fotos[0].credito.autor, 'Leo');
assert.match((await pedir('POST', `${r}/foto`, { servicio: 'openverse', foto: 'http://malo' })).x.error, /vuelve a buscar/); assert.match((await pedir('POST', `${r}/foto`, { servicio: 'openverse', foto: 'html' })).x.error, /ya no está en su sitio/);
const uno = (await pedir('POST', `${r}/foto`, { servicio: 'openverse', foto: 'uno' })).x.material; assert.equal((await pedir('POST', `${r}/foto`, { servicio: 'openverse', foto: 'uno' })).x.material, uno, 'la misma foto no se baja dos veces');
const px = (await pedir('POST', `${r}/foto`, { servicio: 'pexels', foto: '9' })).x.material; x = (await pedir('GET', r)).x;
await pedir('POST', `${r}/${de('foto').id}/poner`, { material: uno }); assert.match((await pedir('DELETE', `/${id}/material/${uno}`)).x.error, /está en/);
const flow = (await pedir('POST', `${r}/subida`, otra, { 'x-nombre': 'flow.png', 'x-origen': 'flow' })).x.material; await pedir('POST', `${r}/${de('flow').id}/poner`, { material: flow });
assert.match((await pedir('POST', `${r}/subida`, jpg, { 'x-nombre': 'x.pdf', 'x-origen': 'flow' })).x.error, /no es una imagen/);
l = (await pedir('GET', `/${id}/libro`)).x; assert.deepEqual(l.capitulos[0].bloques.map((k: any) => k.material ?? k.id), [flow, 'b_a', dib2, 'b_b', uno]);

// ---- El libro: los créditos de lo que sale, y de nada más
const { catalogo } = await import('../src/productos/catalogo.js');
const v = (await pedir('GET', `/${id}/vista`)).x, guardado = JSON.parse(fs.readFileSync(en(`datos/productos/${id}/vista/${v.huella}.json`), 'utf8')); assert.equal(guardado.creditos.length, 1); assert.match(JSON.stringify(guardado.creditos), /Ana & Co.*CC BY 2\.0/);
const vacio = await pedir('GET', `/${id}/vista/${v.huella}/${v.paginas}`); assert.equal(vacio.estado, 200);
l = (await pedir('GET', `/${id}/libro`)).x; const conFoto = catalogo().portadas.find((k) => k.foto)!.id; await pedir('PUT', `/${id}/libro/diseno`, { ...l.diseno, titulo: l.titulo, subtitulo: '', portada: conFoto, imagen: px });
for (const t of catalogo().plantillas) { l = (await pedir('GET', `/${id}/libro`)).x; await pedir('PUT', `/${id}/libro/diseno`, { ...l.diseno, titulo: l.titulo, subtitulo: '', plantilla: t.id }); const w = await pedir('GET', `/${id}/vista`); assert.equal(w.estado, 200, `${t.id}: ${w.x?.error}`); assert.equal(JSON.parse(fs.readFileSync(en(`datos/productos/${id}/vista/${w.x.huella}.json`), 'utf8')).creditos.length, 2); }
l = (await pedir('GET', `/${id}/libro`)).x; await pedir('PUT', `/${id}/libro/capitulos/c_dos`, { titulo: 'Cap dos', revision: l.revision, bloques: [{ tipo: 'texto', texto: 'Ya escrito.' }] });
for (const q of ['pdf', 'epub', 'zip']) { const e = await pedir('POST', `/${id}/exportar/${q}`); assert.equal(e.estado, 200, e.x?.error); if (q === 'epub') { fs.writeFileSync(en('l.epub'), (await pedir('GET', e.x.url.replace('/api/productos', ''))).b); const s = await ejecutar('python', ['-c', `import zipfile,sys,xml.dom.minidom as m\nz=zipfile.ZipFile(sys.argv[1]);t=z.read('OEBPS/creditos.xhtml').decode();[m.parseString(z.read(n)) for n in z.namelist() if n.endswith(('.xhtml','.opf','.ncx'))]\nprint('Ana &amp; Co' in t,'Leo' in t,'creditos' in z.read('OEBPS/libro.opf').decode(),sum(n.endswith('.svg') for n in z.namelist()))`, en('l.epub')]); assert.match(s.salida, /True True True 0/, s.error); } }

// ---- Reescribir un capítulo conserva sus imágenes, y la copia las lleva
const relleno = 'palabra '.repeat(100);
cola(`# X\n\n${relleno}\n\n![De la harina](imagen-3.jpg)\n\nFin.`); await pedir('POST', `/${id}/escritura/cambio`, { capitulo: 'c_uno', pide: 'Más corto' });
for (let i = 0; i < 400; i++) { const e = (await pedir('GET', `/${id}`)).x.escritura.tarea; if (e.estado !== 'en_curso') { assert.equal(e.estado, 'lista', e.paso); break; } await new Promise((s) => setTimeout(s, 50)); }
assert.match(recibido()[0].p, /!\[De la harina a la masa\]\(imagen-3\.jpg\)/); assert.ok(!recibido()[0].archivos.includes('imagen-2.jpg')); l = (await pedir('GET', `/${id}/libro`)).x; assert.equal(l.capitulos[0].bloques[1].material, dib2);
const copia = (await pedir('POST', `/${id}/duplicar`, {})).x.id; l = (await pedir('GET', `/${copia}/libro`)).x; const suyo = l.capitulos[0].bloques[1].material; assert.notEqual(suyo, dib2); assert.equal((await pedir('GET', `/${copia}/material/${suyo}`)).estado, 200); assert.equal((await pedir('GET', `/${copia}/imagenes`)).x.aspecto, 'mano');
assert.equal((await pedir('DELETE', `/${id}/material/${dib}`)).estado, 200); assert.ok(!fs.readdirSync(en(`datos/productos/${id}`)).some((n) => n.startsWith(dib)));
assert.equal((await pedir('DELETE', `/${id}`)).estado, 200); assert.ok(propia);
console.log('Productos, imágenes: todo bien'); process.exit(0);
