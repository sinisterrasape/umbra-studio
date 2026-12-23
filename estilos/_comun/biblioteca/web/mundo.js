// Mapas de verdad para cualquier estilo: países con su contorno (Natural Earth, dominio público), en plano o en globo.
//   const v = encuadra(['Francia', 'Alemania'], .7);              // vista que los contiene
//   paises().forEach((p) => forma(traza(p, v), 'verde'));          // todo lo que se ve
//   forma(traza(pais('Francia'), v), 'azul');  const [x, y] = v.punto([2.35, 48.85]);   // [longitud, latitud]
import { W, H, V, clamp, lerp, elige } from './base.js';
const topo = await (await fetch(new URL('./mundo.json', import.meta.url))).json(), [ex, ey] = topo.transform.scale, [ox, oy] = topo.transform.translate;
const ARCOS = topo.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * ex + ox, (y += dy) * ey + oy]); });
// Un país que cruza el meridiano 180 (Fiyi, Rusia) sigue de largo en vez de dar la vuelta al mapa con una raya.
const sigue = (r) => { let k = 0; const o = r.map(([x, y], i) => { if (i) { const d = x - r[i - 1][0]; if (d > 180) k -= 360; else if (d < -180) k += 360; } return [x + k, y]; }); return Math.abs(o[o.length - 1][0] - o[0][0]) > 1 ? r : o; };
const anillo = (is) => { const o = []; for (const i of is) { const a = i < 0 ? [...ARCOS[~i]].reverse() : ARCOS[i]; o.push(...(o.length ? a.slice(1) : a)); } return sigue(o); };
const RAROS = { 'united states of america': 'US', 'dem. rep. congo': 'CD', congo: 'CG', 'dominican rep.': 'DO', 'bosnia and herz.': 'BA', "côte d'ivoire": 'CI', 'w. sahara': 'EH', 's. sudan': 'SS', 'central african rep.': 'CF', 'eq. guinea': 'GQ', 'solomon is.': 'SB', 'falkland is.': 'FK', macedonia: 'MK', eswatini: 'SZ', turkey: 'TR', myanmar: 'MM', palestine: 'PS', 'antigua and barb.': 'AG', 'st. kitts and nevis': 'KN', 'st. vin. and gren.': 'VC', 'trinidad and tobago': 'TT', 'são tomé and principe': 'ST', 'cabo verde': 'CV', 'marshall is.': 'MH', 'faeroe is.': 'FO', 'fr. polynesia': 'PF', 'cook is.': 'CK', 'cayman is.': 'KY', vatican: 'VA', 'hong kong': 'HK', macao: 'MO', 'n. mariana is.': 'MP', 'u.s. virgin is.': 'VI', 'british virgin is.': 'VG', 'turks and caicos is.': 'TC', 'pitcairn is.': 'PN', 'st. pierre and miquelon': 'PM', 'saint helena': 'SH', 'fr. s. antarctic lands': 'TF', 'saint lucia': 'LC', 'heard i. and mcdonald is.': 'HM', 's. geo. and the is.': 'GS', 'br. indian ocean ter.': 'IO', 'wallis and futuna is.': 'WF' };
const llano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^(el|la|los|las) /, '').trim();
const en1 = new Intl.DisplayNames(['en'], { type: 'region' }), es1 = new Intl.DisplayNames(['es'], { type: 'region' }), CODIGO = {};
for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) { const c = String.fromCharCode(65 + i, 65 + j); try { const n = en1.of(c); if (n !== c) CODIGO[llano(n)] ??= c; } catch { /* código que no existe */ } }
const PAISES = topo.objects.countries.geometries.map((g) => {
  const polis = (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []).map((p) => p.map(anillo)), ing = g.properties.name, codigo = RAROS[ing.toLowerCase()] ?? CODIGO[llano(ing)] ?? null;
  const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)); let nombre = ing; if (codigo) nombre = es1.of(codigo); polis.sort((a, b) => area(b[0]) - area(a[0]));
  const cajaDe = (r) => r.reduce((c, [x, y]) => [Math.min(c[0], x), Math.min(c[1], y), Math.max(c[2], x), Math.max(c[3], y)], [180, 90, -180, -90]), mayor = polis[0]?.[0] ?? [[0, 0]], c = cajaDe(mayor);
  let A = 0, X = 0, Y = 0; mayor.forEach((p, i) => { const q = mayor[(i + 1) % mayor.length], z = p[0] * q[1] - q[0] * p[1]; A += z; X += (p[0] + q[0]) * z; Y += (p[1] + q[1]) * z; });
  return { nombre, ingles: ing, codigo, polis: polis.map((p) => ({ anillos: p, caja: cajaDe(p[0]) })), centro: A ? [X / 3 / A, Y / 3 / A] : [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2], caja: c, area: area(mayor) };
});
const OTROS = { 'estados unidos de america': 'US', eeuu: 'US', 'ee. uu.': 'US', inglaterra: 'GB', 'gran bretana': 'GB', holanda: 'NL', birmania: 'MM', 'corea del sur': 'KR', 'corea del norte': 'KP', checoslovaquia: 'CZ', 'republica checa': 'CZ', suazilandia: 'SZ', 'republica dominicana': 'DO', 'costa de marfil': 'CI', 'arabia saudi': 'SA', 'arabia saudita': 'SA', palestina: 'PS', congo: 'CD', 'macedonia del norte': 'MK', macedonia: 'MK' };
/** Todos los países: [{ nombre (español), codigo, centro: [lon, lat], caja }]. */
export const paises = () => PAISES;
/** Un país por su nombre en español, en inglés o su código de dos letras. */
export function pais(n) { const k = llano(n), p = PAISES.find((p) => llano(p.nombre) === k || llano(p.ingles) === k || p.codigo === String(n).toUpperCase() || (OTROS[k] && p.codigo === OTROS[k])); if (!p) { const r = PAISES.filter((p) => llano(p.nombre).startsWith(k.slice(0, 3))).map((p) => p.nombre); throw new Error(`No hay país «${n}»${r.length ? `. Parecidos: ${r.join(', ')}` : ''}`); } return p; }
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + clamp(lat, -84, 84) * Math.PI / 360)) * 180 / Math.PI;
/** Vista del mapa: vista({ centro: [lon, lat], ancho: grados que caben a lo ancho, tipo: 'plano' | 'globo', x, y, r }). */
export function vista(o = {}) {
  const c = o.centro ?? [0, 20], x0 = o.x ?? W / 2, y0 = o.y ?? elige(470, 760);
  if (o.tipo === 'globo') { const r = o.r ?? elige(400, 440), q = Math.PI / 180, s0 = Math.sin(c[1] * q), c0 = Math.cos(c[1] * q); return { ...o, centro: c, x: x0, y: y0, r, punto([lon, lat]) { const d = (lon - c[0]) * q, s = Math.sin(lat * q), k = Math.cos(lat * q), z = s0 * s + c0 * k * Math.cos(d); let x = k * Math.sin(d), y = c0 * s - s0 * k * Math.cos(d); if (z < 0) { const l = Math.hypot(x, y) || 1e-9; x /= l; y /= l; } return [x0 + x * r, y0 - y * r, z]; } }; }
  const a = o.ancho ?? 60, k = W / a, m = merc(c[1]); return { ...o, centro: c, ancho: a, tipo: 'plano', x: x0, y: y0, punto: ([lon, lat]) => [x0 + (lon - c[0]) * k, y0 - (merc(lat) - m) * k, 1] };
}
/** Vista que contiene esos países. margen = cuánto llenan (0,7 = 70 % de la zona libre). */
export function encuadra(lista, margen = .7, o = {}) { const cs = lista.map((p) => (Array.isArray(p) ? [p[0], p[1], p[0], p[1]] : (p.nombre ? p : pais(p)).caja)), c = [Math.min(...cs.map((q) => q[0])), Math.min(...cs.map((q) => q[1])), Math.max(...cs.map((q) => q[2])), Math.max(...cs.map((q) => q[3]))], w = Math.max(1, c[2] - c[0]), a = merc(c[1]), b = merc(c[3]), h = Math.max(1, b - a), zw = o.w ?? elige(1700, 960), zh = o.h ?? elige(780, 1050), k = Math.min(zw * margen / w, zh * margen / h), lat = (2 * Math.atan(Math.exp((a + b) / 2 * Math.PI / 180)) - Math.PI / 2) * 180 / Math.PI; return vista({ centro: [(c[0] + c[2]) / 2, lat], ancho: W / k, ...o }); }
/** Viaje suave de una vista a otra (las dos planas o las dos globo). */
export const viaja = (a, b, u) => vista({ ...a, ...b, centro: [lerp(a.centro[0], b.centro[0], u), lerp(a.centro[1], b.centro[1], u)], ...(a.ancho ? { ancho: Math.exp(lerp(Math.log(a.ancho), Math.log(b.ancho), u)) } : { r: lerp(a.r, b.r, u) }) });
/** Contorno de un país en esa vista, listo para forma() o linea(). Vacío si no se ve. */
export function traza(p, v) {
  p = typeof p === 'string' ? pais(p) : p; const s = [], glo = v.tipo === 'globo';
  for (const q of p.polis) { if (!glo) { const a = v.punto([q.caja[0], q.caja[3]]), b = v.punto([q.caja[2], q.caja[1]]); if (b[0] < -60 || a[0] > W + 60 || b[1] < -60 || a[1] > H + 60 || (b[0] - a[0] < 1.5 && b[1] - a[1] < 1.5)) continue; }
    for (const r of q.anillos) { const o = []; let ve = !glo, u = null; for (const z of r) { const m = v.punto(z); if (m[2] > 0) ve = true; if (!u || Math.hypot(m[0] - u[0], m[1] - u[1]) > 1.6) { o.push([m[0], m[1]]); u = m; } } if (ve && o.length > 2) s.push({ p: o, c: true }); } }
  return { s };
}
/** Todos los países visibles de una vez (más rápido que uno a uno). */
export const tierras = (v, menos = []) => { const m = new Set(menos.map((n) => (n.nombre ? n : pais(n)).nombre)); return { s: PAISES.filter((p) => !m.has(p.nombre)).flatMap((p) => traza(p, v).s) }; };
/** Ruta entre dos puntos [lon, lat]: arco si es plano, círculo máximo si es globo. */
export function ruta(a, b, v, alto = .22) { const n = 48, p = []; if (v.tipo === 'globo') { const q = Math.PI / 180, V3 = ([lo, la]) => [Math.cos(la * q) * Math.cos(lo * q), Math.cos(la * q) * Math.sin(lo * q), Math.sin(la * q)], A = V3(a), B = V3(b), w = Math.acos(clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1)) || 1e-6; for (let i = 0; i <= n; i++) { const s = Math.sin((1 - i / n) * w) / Math.sin(w), t = Math.sin(i / n * w) / Math.sin(w), c = A.map((z, j) => z * s + B[j] * t), m = v.punto([Math.atan2(c[1], c[0]) / q, Math.asin(clamp(c[2], -1, 1)) / q]); if (m[2] > -.02) p.push([m[0], m[1]]); } return { s: [{ p: p.length > 1 ? p : [[0, 0], [0, 0]], c: false }] }; } const A = v.punto(a), B = v.punto(b), d = Math.hypot(B[0] - A[0], B[1] - A[1]); for (let i = 0; i <= n; i++) { const f = i / n; p.push([lerp(A[0], B[0], f), lerp(A[1], B[1], f) - Math.sin(Math.PI * f) * d * alto]); } return { s: [{ p, c: false }] }; }
/** Kilómetros en línea recta entre dos puntos [lon, lat]. */
export const km = (a, b) => { const q = Math.PI / 180, s = Math.sin((b[1] - a[1]) * q / 2) ** 2 + Math.cos(a[1] * q) * Math.cos(b[1] * q) * Math.sin((b[0] - a[0]) * q / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
