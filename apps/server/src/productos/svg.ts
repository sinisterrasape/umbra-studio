// Los dibujos que hace la IA para un libro. Llegan como SVG y aquí se quedan solo con formas y textos: nada de guiones,
// enlaces ni archivos. Los colores son nombres («principal», «claro»…): Umbra pone los del libro, y el trazo a mano si se eligió.
export type Aspecto = 'esquema' | 'plano' | 'mano';
export const ASPECTOS: Aspecto[] = ['esquema', 'plano', 'mano'];
export const COLORES = ['principal', 'oscuro', 'claro', 'acento', 'texto', 'gris', 'blanco'] as const;
export const ANCHO = 800;
export interface Nodo { n: string; a: Record<string, string>; d: Nodo[]; t: string }

const COMUNES = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity', 'fill-rule'];
const SUYOS: Record<string, string[]> = {
  g: [], rect: ['x', 'y', 'width', 'height', 'rx', 'ry', 'transform'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry', 'transform'], line: ['x1', 'y1', 'x2', 'y2'],
  polyline: ['points', 'transform'], polygon: ['points', 'transform'], path: ['d', 'transform'], text: ['x', 'y', 'font-size', 'font-weight', 'font-style', 'text-anchor'],
};
const NUM = /^-?\d*\.?\d+$/;
function vale(k: string, v: string, colores: readonly string[] = COLORES): boolean {
  if (k === 'fill' || k === 'stroke') return v === 'none' || colores.includes(v) || /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
  if (k === 'd') return v.length < 20_000 && /^[MmLlHhVvCcSsQqTtAaZz\d\s,.eE+-]+$/.test(v);
  if (k === 'points' || k === 'stroke-dasharray') return /^[\d\s,.eE+-]+$/.test(v);
  if (k === 'transform') return /^(?:(?:rotate|translate|scale)\([\d\s,.-]+\)\s*)+$/.test(v);
  if (k === 'font-weight') return /^(normal|bold|[1-9]00)$/.test(v);
  if (k === 'text-anchor') return /^(start|middle|end)$/.test(v);
  if (/^stroke-line|^fill-rule|^font-style/.test(k)) return /^[a-z]+$/.test(v);
  return NUM.test(v);
}
const des = (t: string) => t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff))).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff))).replace(/&(lt|gt|quot|apos|nbsp);/g, (_, n) => ({ lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[n as 'lt']!).replaceAll('&amp;', '&');
export const esc = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export interface Dibujo { alto: number; nodos: Nodo[] }
/** Lee lo que contesta la IA. Lo que no se admite se quita, y se anota en «quejas» si cambia el dibujo. Null si no hay dibujo. */
export function leerSvg(texto: string, quejas: string[] = [], { ancho = ANCHO, colores = COLORES as readonly string[], grupos = [] as string[] } = {}): Dibujo | null {
  const m = /<svg\b[^>]*>([\s\S]*?)<\/svg>/i.exec(texto);
  if (!m || m[0].length > 200_000) return null;
  const vista = /viewBox\s*=\s*["']\s*0[\s,]+0[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(m[0]);
  if (!vista || Number(vista[1]) !== ancho) { quejas.push(`El viewBox tiene que ser «0 0 ${ancho} ALTO»`); return null; }
  const raiz: Nodo = { n: 'g', a: {}, d: [], t: '' }, pila = [raiz]; let fuera = 0;
  for (const x of m[1].replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([\w:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    const [, cierra, nombre, atributos, sola, suelto] = x, aqui = pila.at(-1)!;
    if (suelto !== undefined) { if (!fuera && aqui.n === 'text') aqui.t += des(suelto); continue; }
    const n = nombre.toLowerCase(), admitido = Object.hasOwn(SUYOS, n);
    if (cierra) { if (fuera) { if (!admitido) fuera--; } else if (pila.length > 1 && aqui.n === n) pila.pop(); continue; }
    if (fuera || !admitido) { if (!admitido && !sola) fuera++; if (!['title', 'desc', 'defs'].includes(n)) quejas.push(n === 'tspan' ? 'No uses <tspan>: un <text> por línea' : `No se admite <${n}>`); continue; }
    const a: Record<string, string> = {};
    for (const [, k, v1, v2] of atributos.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const v = (v1 ?? v2).trim().replace(/^(-?[\d.]+)px$/, '$1');
      if ([...COMUNES, ...SUYOS[n]].includes(k) && vale(k, v, colores)) a[k] = v;
      else if (k === 'id' && n === 'g' && grupos.includes(v)) a.id = v;
      else if (k === 'transform' || k === 'd' || k === 'points') quejas.push(`<${n}> no admite ese «${k}»`);
      else if (k === 'fill' || k === 'stroke') quejas.push(`El color «${v.slice(0, 40)}» no se admite`);
    }
    const nodo: Nodo = { n, a, d: [], t: '' };
    aqui.d.push(nodo);
    if (!sola && (n === 'g' || n === 'text')) pila.push(nodo);
  }
  const nodos = raiz.d;
  return nodos.length ? { alto: Math.round(Math.min(900, Math.max(160, Number(vista[2])))), nodos } : null;
}

// ---- Lo que se puede comprobar sin mirarlo
interface Caja { x: number; y: number; w: number; h: number; que: string }
/** Lo que ocupa un texto, a ojo, en Lato. */
export const anchoTexto = (t: string, tam: number, gordo: boolean) => [...t].reduce((s, c) => s + (/[iljtfrI.,:;|!'()\s¡]/.test(c) ? 0.3 : /[mwMWÑ@%]/.test(c) ? 0.86 : /[A-ZÁÉÍÓÚ]/.test(c) ? 0.67 : 0.55), 0) * tam * (gordo ? 1.05 : 1);
function* todos(ns: Nodo[], de: Record<string, string> = {}): Generator<Nodo> { for (const n of ns) { const a = { ...de, ...n.a }; if (n.n === 'g') yield* todos(n.d, a); else yield { ...n, a }; } }
const num = (a: Record<string, string>, k: string, si = 0) => Number(a[k] ?? si);
export function problemas(d: Dibujo): string[] {
  const r: string[] = [], textos: Caja[] = [], cajas: Caja[] = [];
  for (const n of todos(d.nodos)) {
    if (n.n === 'rect' && !n.a.transform) cajas.push({ x: num(n.a, 'x'), y: num(n.a, 'y'), w: num(n.a, 'width'), h: num(n.a, 'height'), que: '' });
    if (n.n !== 'text' || !n.t.trim()) continue;
    const t = n.t.trim(), tam = num(n.a, 'font-size', 28), w = anchoTexto(t, tam, /bold|[6-9]00/.test(n.a['font-weight'] ?? '')), x = num(n.a, 'x') - (n.a['text-anchor'] === 'middle' ? w / 2 : n.a['text-anchor'] === 'end' ? w : 0);
    if (tam < 22) r.push(`«${t}» es demasiado pequeño para leerlo en papel: 24 o más`);
    textos.push({ x, y: num(n.a, 'y') - tam * 0.75, w, h: tam * 0.95, que: t });
  }
  if (textos.length > 40) r.push('Tiene demasiado texto: simplifica');
  for (const [i, t] of textos.entries()) {
    if (t.x < 6 || t.x + t.w > ANCHO - 6 || t.y < 4 || t.y + t.h > d.alto - 4) r.push(`«${t.que}» se sale del dibujo`);
    const suya = cajas.filter((c) => t.x + t.w / 2 > c.x && t.x + t.w / 2 < c.x + c.w && t.y + t.h / 2 > c.y && t.y + t.h / 2 < c.y + c.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    if (suya && (t.w > suya.w - 8 || t.y < suya.y - 4 || t.y + t.h > suya.y + suya.h + 4)) r.push(`«${t.que}» no cabe en su recuadro (ocupa unos ${Math.round(t.w)} de ancho y hay ${Math.round(suya.w)})`);
    for (const o of textos.slice(i + 1)) if (t.x < o.x + o.w - 3 && o.x < t.x + t.w - 3 && t.y < o.y + o.h - 3 && o.y < t.y + t.h - 3) r.push(`«${t.que}» y «${o.que}» se pisan`);
  }
  return [...new Set(r)].slice(0, 12);
}

// ---- Los colores del libro
const partes = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), junta = (v: number[]) => `#${v.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('')}`;
const mezcla = (a: string, b: string, cuanto: number) => { const x = partes(a), y = partes(b); return junta(x.map((v, i) => v * cuanto + y[i] * (1 - cuanto))); };
const luz = (c: string) => partes(c).map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
/** El color elegido, oscurecido si hace falta para que se lea sobre blanco. */
export function legible(color: string) { let c = color; while (luz(c) > .18) c = mezcla(c, '#000000', .92); return c; }
const paleta = (color: string): Record<string, string> => { const p = legible(color); return { principal: p, oscuro: mezcla(p, '#10151d', .55), claro: mezcla(p, '#ffffff', .13), acento: '#d9573a', texto: '#22303f', gris: '#667281', blanco: '#ffffff' }; };

// ---- El trazo a mano
function azar(semilla: number) { let s = semilla >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Una línea recta como la haría una mano: algo curva y sin clavar los extremos. */
function trazo(ps: [number, number][], rnd: () => number): string {
  const r = (v: number) => (v + (rnd() - .5) * 4).toFixed(1);
  return ps.slice(1).map((b, i) => { const a = ps[i], largo = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.min(7, largo * .02) * (rnd() - .5) * 2, nx = -(b[1] - a[1]) / (largo || 1), ny = (b[0] - a[0]) / (largo || 1); return `M${r(a[0])} ${r(a[1])}Q${r((a[0] + b[0]) / 2 + nx * c)} ${r((a[1] + b[1]) / 2 + ny * c)} ${r(b[0])} ${r(b[1])}`; }).join('');
}
function aMano(n: Nodo, rnd: () => number): Nodo[] {
  const a = n.a, raya = a.stroke && a.stroke !== 'none'; if (!raya || a.transform) return [n];
  let ps: [number, number][] = [];
  if (n.n === 'rect') { const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => num(a, k)); ps = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]; }
  else if (n.n === 'line') ps = [[num(a, 'x1'), num(a, 'y1')], [num(a, 'x2'), num(a, 'y2')]];
  else if (n.n === 'polyline' || n.n === 'polygon') { const v = (a.points?.match(/-?[\d.]+/g) ?? []).map(Number); for (let i = 0; i + 1 < v.length; i += 2) ps.push([v[i], v[i + 1]]); if (n.n === 'polygon' && ps.length) ps.push(ps[0]); }
  let d = '';
  if (n.n === 'circle' || n.n === 'ellipse') {
    const cx = num(a, 'cx'), cy = num(a, 'cy'), rx = num(a, n.n === 'circle' ? 'r' : 'rx'), ry = num(a, n.n === 'circle' ? 'r' : 'ry'), de = rnd() * 6, k = 10;
    const p = Array.from({ length: k + 2 }, (_, i) => { const f = 1 + (rnd() - .5) * .05, g = de + (i / k) * Math.PI * 2; return [cx + Math.cos(g) * rx * f, cy + Math.sin(g) * ry * f]; }), f = (v: number[]) => v.map((z) => z.toFixed(1)).join(' ');
    d = `M${f(p[0])}${p.slice(1, -1).map((q, i) => `Q${f(q)} ${f([(q[0] + p[i + 2][0]) / 2, (q[1] + p[i + 2][1]) / 2])}`).join('')}`;
  } else if (ps.length > 1) d = trazo(ps, rnd) + (n.n === 'rect' ? trazo(ps, rnd) : '');
  if (!d) return [n];
  const { fill: _, ...linea } = Object.fromEntries(Object.entries(a).filter(([k]) => COMUNES.includes(k)));
  return [...(a.fill !== 'none' && n.n !== 'line' ? [{ ...n, a: { ...a, stroke: 'none' } }] : []), { n: 'path', d: [], t: '', a: { ...linea, fill: 'none', d, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } }];
}

/** El dibujo terminado, con los colores del libro y su fondo de papel: se lee también en las plantillas oscuras. */
export function pintar(d: Dibujo, color: string, aspecto: Aspecto): string {
  const tonos = paleta(color), mano = aspecto === 'mano', rnd = azar(d.alto + JSON.stringify(d.nodos).length);
  const uno = (n: Nodo, de: Record<string, string>): string => {
    if (n.n === 'g') return n.d.map((x) => uno(x, { ...de, ...n.a })).join('\n');
    const a = { ...de, ...n.a };
    if (n.n === 'text') { a.fill ??= 'texto'; a['font-size'] = String(num(a, 'font-size', 28) * (mano ? 1.22 : 1)); a['font-weight'] = /bold|[6-9]00/.test(a['font-weight'] ?? '') ? '700' : '400'; }
    return (mano && n.n !== 'text' ? aMano({ ...n, a }, rnd) : [{ ...n, a }]).map((z) => { const s = Object.entries(z.a).map(([k, v]) => ` ${k}="${esc((k === 'fill' || k === 'stroke') && tonos[v] ? tonos[v] : v)}"`).join(''); return z.n === 'text' ? `<text${s} font-family="${mano ? 'Caveat' : 'Lato'}">${esc(z.t.replace(/\s+/g, ' ').trim())}</text>` : `<${z.n}${s}/>`; }).join('\n');
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${d.alto}" viewBox="0 0 ${ANCHO} ${d.alto}">\n<rect width="${ANCHO}" height="${d.alto}" rx="14" fill="${mano ? '#fffdf7' : '#ffffff'}"/>\n${d.nodos.map((n) => uno(n, {})).join('\n')}\n</svg>`;
}
