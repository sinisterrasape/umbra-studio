// El libro terminado: PDF (lo hace Typst), EPUB (se escribe aquí) y un ZIP con todo. No gasta IA.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ejecutar } from '../util.js';
import { crearZip } from '../zip.js';
import { catalogo } from './catalogo.js';
import { libro, producto, type Bloque, type Libro } from './almacen.js';
import { archivoDe, carpetaDe, materiales, pngDe, type Material } from './material.js';
import { exigir, malEpub, malPdf, revisar as revisarCon } from './revisar.js';
import { legible } from './svg.js';
import { archivo, compilar, creditosDe, hayMaqueta, rutaDe, trozos, vista, type Trozo } from './pagina.js';

const QUE = ['pdf', 'epub', 'zip'] as const;
type Que = (typeof QUE)[number];
const cual = (que: string): Que => { const q = QUE.find((x) => x === que); if (!q) throw new Error('Ese formato no existe'); return q; };
/** Un nombre de archivo que vale en Windows y en Mac. */
const paraArchivo = (t: string) => t.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100).replace(/[. ]+$/, '') || 'Libro';
const nombreDe = (id: string) => { const l = libro(id); return paraArchivo(l.titulo || l.nombre); };

export async function exportar(id: string, que: string): Promise<{ url: string; tam: number }> {
  const q = cual(que), l = libro(id);
  if (!l.aprobado) throw new Error('Aprueba el índice antes de descargar el libro');
  exigir(id);
  const { huella } = await vista(id), hacer = { pdf, epub, zip }[q];
  const ruta = await hacer(id, huella), mal = [...(q === 'epub' ? [] : malPdf(await pdf(id, huella))), ...(q === 'pdf' ? [] : malEpub(await epub(id, huella)))];
  if (mal.length) throw new Error(`El archivo no ha salido bien y no se descarga: ${mal[0]}`);
  return { url: `/api/productos/${id}/descarga/${huella}/${q}`, tam: fs.statSync(ruta).size };
}
/** Revisa el libro con los mismos archivos que después se descargan. */
export const revisar = (id: string) => revisarCon(id, async () => { const { huella, paginas } = await vista(id); return { huella, paginas, pdf: await pdf(id, huella), epub: await epub(id, huella) }; });
export function descarga(id: string, huella: string, que: string) {
  hayMaqueta(id, huella);
  const ruta = rutaDe(id, huella, `.${cual(que)}`);
  if (!fs.existsSync(ruta)) throw new Error('Ese archivo ya no está: vuelve a prepararlo');
  return { ruta, nombre: `${nombreDe(id)}.${que}` };
}

const pdf = (id: string, huella: string) => archivo(id, huella, '.pdf', (d) => compilar(id, huella, d));
/** La portada en grande, de unos 2500 píxeles de alto: vale para las tiendas. */
const portada = (id: string, huella: string) => archivo(id, huella, '-portada.jpg', async (d) => {
  const png = await archivo(id, huella, '-portada.png', (x) => compilar(id, huella, x, '--pages', '1', '--ppi', { a5: '302', '15x23': '278', a4: '214' }[libro(id).diseno.tamano]));
  await imagen(png, d, ['-q:v', '2']);
});
async function imagen(de: string, a: string, args: string[]) {
  const r = await ejecutar('ffmpeg', ['-y', '-v', 'error', '-i', de, '-frames:v', '1', ...args, a], { timeoutMs: 60_000 });
  if (r.codigo !== 0) throw new Error('No se pudo preparar una de las imágenes');
}
const zip = (id: string, huella: string) => archivo(id, huella, '.zip', async (d) => {
  const n = nombreDe(id), l = libro(id), usadas = imagenesDe(id, l), nombres = new Set<string>();
  const unico = (m: Material) => { const { name, ext } = path.parse(paraArchivo(m.dibujo ? `${m.nombre.slice(0, 80)}.png`.replace(/[. ]+\.png$/, '.png') : m.nombre)); let x = `${name}${ext}`; for (let k = 2; nombres.has(x.toLowerCase()); k++) x = `${name} (${k})${ext}`; nombres.add(x.toLowerCase()); return x; };
  crearZip(d, [
    { nombre: `${n}.pdf`, datos: { ruta: await pdf(id, huella) } }, { nombre: `${n}.epub`, datos: { ruta: await epub(id, huella) }, tal: true }, { nombre: 'Portada.jpg', datos: { ruta: await portada(id, huella) }, tal: true },
    ...await Promise.all(usadas.map(async (m) => ({ nombre: `Imágenes/${unico(m)}`, datos: { ruta: m.dibujo ? await pngDe(id, m) : archivoDe(id, m) }, tal: true }))),
  ]);
});
/** Las imágenes que salen en el libro, una vez cada una. */
const imagenesDe = (id: string, l: Libro) => {
  const ids = new Set(l.capitulos.flatMap((c) => c.bloques).flatMap((b) => (b.tipo === 'imagen' ? [b.material] : [])));
  return materiales(id).filter((m) => m.tipo === 'imagen' && ids.has(m.id));
};

// ---- EPUB 3, con el índice antiguo (toc.ncx) para los lectores viejos
/** Para XML: escapa y quita los caracteres de control, que harían ilegible el archivo. */
const x = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const rico = (t: string) => conTrozos(trozos(t.trim()));
const conTrozos = (ts: Trozo[]) => ts.map((z) => {
  let h = x(z.t).replaceAll('\n', '<br/>');
  if (z.n) h = `<strong>${h}</strong>`;
  if (z.c) h = `<em>${h}</em>`;
  return z.e ? `<a href="${x(encodeURI(z.e).replace(/%25([0-9a-f]{2})/gi, '%$1'))}">${h}</a>` : h;
}).join('');
const liso = (t: string) => x(trozos(t.trim()).map((z) => z.t).join(''));
const lleno = (t: string) => !!t.trim();
function bloque(b: Bloque, imagenes: Map<string, string>): string {
  switch (b.tipo) {
    case 'apartado': return lleno(b.texto) ? `<h2 id="${b.id}">${rico(b.texto)}</h2>` : '';
    case 'texto': return b.texto.trim().split(/\n\s*\n/).filter(lleno).map((t) => `<p>${rico(t)}</p>`).join('\n');
    case 'lista': { const li = b.items.filter(lleno).map((t) => `<li>${rico(t)}</li>`).join(''), e = b.numerada ? 'ol' : 'ul'; return li && `<${e}>${li}</${e}>`; }
    case 'aviso': return lleno(b.titulo + b.texto) ? `<aside class="aviso"><p>${lleno(b.titulo) ? `<strong>${rico(b.titulo)}</strong> ` : ''}${rico(b.texto)}</p></aside>` : '';
    case 'tabla': {
      if (!b.filas.flat().some(lleno)) return '';
      const [cabeza, ...resto] = b.filas, fila = (f: string[], e: string) => `<tr>${f.map((t) => `<${e}>${rico(t)}</${e}>`).join('')}</tr>`;
      return `<figure>${lleno(b.pie) ? `<figcaption>${rico(b.pie)}</figcaption>` : ''}<table><thead>${fila(cabeza, 'th')}</thead>${resto.length ? `<tbody>${resto.map((f) => fila(f, 'td')).join('')}</tbody>` : ''}</table></figure>`;
    }
    case 'imagen': { const f = imagenes.get(b.material); return f ? `<figure><img src="${f}" alt="${liso(b.pie)}"/>${lleno(b.pie) ? `<figcaption>${rico(b.pie)}</figcaption>` : ''}</figure>` : ''; }
  }
}
const pagina = (titulo: string, dentro: string, clase = '') => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es">
<head><meta charset="utf-8"/><title>${x(titulo)}</title><link rel="stylesheet" type="text/css" href="estilo.css"/></head>
<body${clase && ` class="${clase}"`}>
${dentro}
</body>
</html>`;
const CSS = (c: string) => `body { line-height: 1.5; margin: 0 3%; }
h1 { color: ${c}; font-size: 1.7em; line-height: 1.2; margin: 1.5em 0 1em; }
h1 small { display: block; font-size: .55em; font-weight: normal; margin-bottom: .4em; }
h2 { color: ${c}; font-size: 1.25em; line-height: 1.3; margin: 1.6em 0 .6em; }
h1, h2, figcaption { page-break-after: avoid; break-after: avoid; hyphens: none; }
a { color: ${c}; }
li { margin: .3em 0; }
.aviso { border-left: .25em solid ${c}; margin: 1.3em 0; padding: .1em 0 .1em 1em; }
figure { margin: 1.4em 0; text-align: center; }
figure img { max-width: 100%; max-height: 90vh; }
figcaption { font-size: .85em; margin: .5em 0; }
table { border-collapse: collapse; font-size: .9em; margin: 0 auto; text-align: left; width: 100%; }
th, td { border-bottom: 1px solid #999; padding: .4em .5em; vertical-align: top; }
th { border-bottom: 2px solid ${c}; }
.portada { margin: 0; padding: 0; text-align: center; }
.portada img { height: 100%; max-height: 100vh; max-width: 100%; }
nav ol { list-style: none; padding-left: 1em; }
`;
const TIPOS: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
const epub = (id: string, huella: string) => archivo(id, huella, '.epub', async (d) => {
  const l = libro(id), p = producto(id), titulo = l.titulo || l.nombre, tapa = await portada(id, huella), temporal = fs.mkdtempSync(path.join(carpetaDe(id), 'epub-'));
  try {
    // Los lectores viejos no abren WebP, y una foto enorme hace pesado el archivo: se ajustan a 1600 píxeles.
    const imagenes = new Map<string, string>(), archivos: { nombre: string; ruta: string; tipo: string }[] = [];
    for (const m of imagenesDe(id, l)) {
      const ext = m.dibujo || m.ext === '.webp' ? '.png' : m.ext, grande = m.detalle.split('×').some((n) => Number(n) > 1600), nombre = `${m.id}${ext}`;
      let ruta = m.dibujo ? await pngDe(id, m) : archivoDe(id, m);
      if (!m.dibujo && (grande || ext !== m.ext)) await imagen(ruta, ruta = path.join(temporal, nombre), ['-vf', "scale='min(1600,iw)':'min(1600,ih)':force_original_aspect_ratio=decrease", ...(ext === '.png' ? [] : ['-q:v', '3'])]);
      imagenes.set(m.id, nombre); archivos.push({ nombre, ruta, tipo: TIPOS[ext] });
    }
    const caps = l.capitulos.map((c, n) => ({ ...c, n: n + 1, archivo: `capitulo-${n + 1}.xhtml`, apartados: c.bloques.flatMap((b) => (b.tipo === 'apartado' && lleno(b.texto) ? [{ id: b.id, titulo: liso(b.texto) }] : [])) }));
    const creditos = creditosDe(id, l);
    const h = crypto.createHash('sha1').update(id).digest('hex'), uid = `urn:uuid:${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
    const color = legible(l.diseno.color || (catalogo().plantillas.find((t) => t.id === l.diseno.plantilla) ?? catalogo().plantillas[0]).color);
    let orden = 0;
    // El de fuera se numera antes que los de dentro.
    const punto = (texto: string, a: string, dentro: { id: string; titulo: string }[] = []): string => { const n = ++orden; return `<navPoint id="n${n}" playOrder="${n}"><navLabel><text>${texto}</text></navLabel><content src="${a}"/>${dentro.map((z) => punto(z.titulo, `${a}#${z.id}`)).join('')}</navPoint>`; };
    const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="es">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="uid">${uid}</dc:identifier>
<dc:title id="titulo">${x(titulo)}</dc:title><meta refines="#titulo" property="title-type">main</meta>
${l.subtitulo ? `<dc:title id="subtitulo">${x(l.subtitulo)}</dc:title><meta refines="#subtitulo" property="title-type">subtitle</meta>\n` : ''}<dc:language>es</dc:language>
${l.diseno.autor ? `<dc:creator>${x(l.diseno.autor)}</dc:creator>\n` : ''}<meta property="dcterms:modified">${new Date(p.actualizado).toISOString().slice(0, 19)}Z</meta>
<meta name="cover" content="tapa"/>
</metadata>
<manifest>
<item id="nav" href="indice.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="css" href="estilo.css" media-type="text/css"/>
<item id="tapa" href="portada.jpg" media-type="image/jpeg" properties="cover-image"/>
<item id="portada" href="portada.xhtml" media-type="application/xhtml+xml"/>
${caps.map((c) => `<item id="cap${c.n}" href="${c.archivo}" media-type="application/xhtml+xml"/>`).join('\n')}${creditos.length ? '\n<item id="creditos" href="creditos.xhtml" media-type="application/xhtml+xml"/>' : ''}
${archivos.map((a) => `<item id="${a.nombre.replace('.', '-')}" href="${a.nombre}" media-type="${a.tipo}"/>`).join('\n')}
</manifest>
<spine toc="ncx"><itemref idref="portada"/><itemref idref="nav"/>${caps.map((c) => `<itemref idref="cap${c.n}"/>`).join('')}${creditos.length ? '<itemref idref="creditos"/>' : ''}</spine>
</package>`;
    const en = (nombre: string, datos: string) => ({ nombre: `OEBPS/${nombre}`, datos });
    crearZip(d, [
      { nombre: 'mimetype', datos: 'application/epub+zip', tal: true },
      { nombre: 'META-INF/container.xml', datos: '<?xml version="1.0"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/libro.opf" media-type="application/oebps-package+xml"/></rootfiles></container>' },
      en('libro.opf', opf), en('estilo.css', CSS(color)),
      en('portada.xhtml', pagina(titulo, `<section epub:type="cover"><img src="portada.jpg" alt="Portada de ${x(titulo)}"/></section>`, 'portada')),
      en('indice.xhtml', pagina('Índice', `<nav epub:type="toc" id="toc"><h1>Índice</h1><ol>${caps.map((c) => `<li><a href="${c.archivo}">${c.n}. ${x(c.titulo)}</a>${c.apartados.length ? `<ol>${c.apartados.map((a) => `<li><a href="${c.archivo}#${a.id}">${a.titulo}</a></li>`).join('')}</ol>` : ''}</li>`).join('')}</ol></nav>`)),
      en('toc.ncx', `<?xml version="1.0" encoding="utf-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${uid}"/></head><docTitle><text>${x(titulo)}</text></docTitle><navMap>${caps.map((c) => punto(`${c.n}. ${x(c.titulo)}`, c.archivo, c.apartados)).join('')}</navMap></ncx>`),
      ...caps.map((c) => en(c.archivo, pagina(c.titulo, `<section epub:type="chapter">\n<h1><small>Capítulo ${c.n}</small> ${x(c.titulo)}</h1>\n${c.bloques.map((b) => bloque(b, imagenes)).filter(Boolean).join('\n')}\n</section>`))),
      ...(creditos.length ? [en('creditos.xhtml', pagina('Créditos de las imágenes', `<section>\n<h2>Créditos de las imágenes</h2>\n<ul>${creditos.map((z) => `<li>${conTrozos(z)}</li>`).join('\n')}</ul>\n</section>`))] : []),
      { nombre: 'OEBPS/portada.jpg', datos: { ruta: tapa }, tal: true }, ...archivos.map((a) => ({ nombre: `OEBPS/${a.nombre}`, datos: { ruta: a.ruta }, tal: true })),
    ]);
  } finally { fs.rmSync(temporal, { recursive: true, force: true }); }
});
