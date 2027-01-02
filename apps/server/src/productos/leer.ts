// Saca el texto de lo que se sube a un producto: PDF, Word, texto y vídeos de YouTube. Todo en este PC.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { idiomasSubtitulos, vttATexto, YTDLP } from '../ingest/entrada.js';
import { compactar } from '../tendencias/desmontaje.js';
import { Frenado } from '../tendencias/youtube.js';
import { ejecutar, idDeVideo } from '../util.js';
import { leerDeZip } from '../zip.js';

const LEER_PDF = fileURLToPath(new URL('../../scripts/leer-pdf.mjs', import.meta.url));
export interface Leido { texto: string; detalle: string; aviso?: string }

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const sinEntidades = (s: string) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (todo, d, h, n) => (n ? ENTIDADES[n] ?? todo : String.fromCodePoint(Math.min(0x10ffff, d ? Number(d) : parseInt(h, 16)))));

/** Cambia cada trozo entre dos etiquetas. Lo recorre una sola vez: un archivo con miles de etiquetas sin cerrar no frena Umbra. */
function cambiarTrozos(xml: string, abre: string, cierra: string, f: (trozo: string) => string): string {
  const r: string[] = [];
  let desde = 0;
  for (let a = xml.indexOf(abre); a >= 0; a = xml.indexOf(abre, a)) {
    if (/\w/.test(xml[a + abre.length] ?? '')) { a += abre.length; continue; }
    const b = xml.indexOf(cierra, a);
    if (b < 0) break;
    r.push(xml.slice(desde, a), f(xml.slice(a, b + cierra.length)));
    desde = a = b + cierra.length;
  }
  return r.join('') + xml.slice(desde);
}

/** Los párrafos de un .docx, con sus títulos y listas marcados. Sin lo borrado con control de cambios. */
export function textoDeWord(ruta: string): string {
  let xml: string | undefined;
  try { xml = leerDeZip(ruta, 'word/document.xml', 60_000_000)?.toString('utf8'); } catch { /* no es un ZIP, o está roto */ }
  if (!xml) throw new Error('No se pudo abrir ese documento de Word. Ábrelo en Word, guárdalo otra vez como .docx y súbelo');
  // Cada fila de una tabla, en una línea.
  const filas = (fila: string) => `<w:p><w:t>${fila.split('</w:tc>').map((c) => [...c.matchAll(/<w:t(?:\s[^<>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('').trim()).filter(Boolean).join(' | ')}</w:t></w:p>`;
  return cambiarTrozos(cambiarTrozos(xml, '<mc:Fallback>', '</mc:Fallback>', () => ''), '<w:tr', '</w:tr>', filas).split('</w:p>').map((p) => {
    const t = [...p.matchAll(/<w:t(?:\s[^<>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr)\b[^<>]*\/>/g)].map((m) => (m[2] ? (m[2] === 'tab' ? '\t' : '\n') : sinEntidades(m[1]))).join('').trim();
    const nivel = p.match(/<w:pStyle w:val="(?:heading|t[ií]?tulo)\s?([1-6])"/i)?.[1];
    return !t ? '' : nivel ? `${'#'.repeat(Number(nivel))} ${t}` : p.includes('<w:numPr>') ? `- ${t}` : t;
  }).filter(Boolean).join('\n\n');
}

export function textoPlano(b: Buffer): string {
  const utf16 = b[0] === 0xff && b[1] === 0xfe;
  let t: string;
  try { t = new TextDecoder(utf16 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); }
  if (t.includes('\0')) throw new Error('Ese archivo no es de texto');
  return t.replace(/\r\n?/g, '\n').trim();
}

async function textoDePdf(ruta: string): Promise<Leido> {
  const r = await ejecutar(process.execPath, [LEER_PDF, ruta], { timeoutMs: 120_000 });
  const j = (() => { try { return JSON.parse(r.salida) as { paginas?: string[]; error?: string }; } catch { return {}; } })();
  if (j.error === 'clave') throw new Error('Ese PDF tiene contraseña: quítasela y vuelve a subirlo');
  if (!j.paginas) throw new Error('No se pudo abrir ese PDF: puede estar dañado');
  const n = j.paginas.length, vacias = j.paginas.filter((p) => p.trim().length < 20).length, texto = j.paginas.map((p) => p.trim()).filter(Boolean).join('\n\n');
  if (!texto) throw new Error('Ese PDF no tiene texto que leer: parece escaneado. Sube sus páginas como imágenes');
  return { texto, detalle: `${n} ${n === 1 ? 'página' : 'páginas'}`, ...(vacias > n / 3 ? { aviso: `${vacias} de sus ${n} páginas casi no tienen texto: pueden ser imágenes, y eso la IA no lo lee.` } : {}) };
}

export const EXT_DOCUMENTO = /^\.(pdf|docx|txt|md|markdown|csv)$/;
export async function leerDocumento(ruta: string, ext: string): Promise<Leido> {
  if (ext === '.pdf') return textoDePdf(ruta);
  const texto = ext === '.docx' ? textoDeWord(ruta) : textoPlano(fs.readFileSync(ruta));
  if (!texto) throw new Error('Ese documento está vacío');
  return { texto, detalle: palabras(texto) };
}
export function palabras(t: string) {
  const n = t.split(/\s+/).filter(Boolean).length;
  return `${n.toLocaleString('es')} ${n === 1 ? 'palabra' : 'palabras'}`;
}

export { idDeVideo };

/** Lo que dice un vídeo, por sus subtítulos: no se baja el vídeo. «carpeta» es de usar y tirar. */
export async function leerVideo(id: string, carpeta: string): Promise<Leido & { titulo: string }> {
  const [cmd, ...previos] = YTDLP;
  const correr = async (args: string[]) => {
    const r = await ejecutar(cmd, [...previos, '--ignore-config', '--skip-download', ...args], { cwd: carpeta, timeoutMs: 90_000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    if (/not a bot|HTTP Error 429|too many requests/i.test(r.error)) throw new Frenado();
    return r.codigo === 0;
  };
  let info: any = null;
  if (await correr(['--write-info-json', '-o', 'original.%(ext)s', `https://www.youtube.com/watch?v=${id}`])) try { info = JSON.parse(fs.readFileSync(path.join(carpeta, 'original.info.json'), 'utf8')); } catch { /* sin ficha */ }
  if (!info) throw new Error('No se pudo abrir ese vídeo: puede ser privado, un directo o tener límite de edad');
  // De uno en uno, como en los vídeos: pedir varios idiomas a la vez hace que YouTube frene.
  for (const idioma of idiomasSubtitulos(info)) {
    await correr(['--write-subs', '--write-auto-subs', '--sub-langs', idioma, '--sub-format', 'vtt', '-o', 'subs.%(ext)s', '--load-info-json', 'original.info.json']);
    const f = fs.readdirSync(carpeta).find((x) => x.endsWith('.vtt')), texto = f ? compactar(vttATexto(fs.readFileSync(path.join(carpeta, f), 'utf8'))) : '';
    if (texto) return { titulo: String(info.title ?? 'Vídeo'), texto: `Vídeo de ${info.channel ?? info.uploader ?? 'YouTube'}. Entre corchetes, el minuto.\n\n${texto}`, detalle: `Vídeo, ${palabras(texto)}` };
  }
  throw new Error('Ese vídeo no tiene subtítulos, así que no hay texto que leer');
}
