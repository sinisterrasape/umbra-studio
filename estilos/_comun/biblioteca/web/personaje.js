// Personajes de Casting «adaptados al estilo»: cuerpo.js pone las articulaciones y aquí se dibujan con las herramientas del propio estilo.
//   const nika = personaje(K, rasgos, { modo: 'tinta' | 'pincel', … });  nika.pinta((t) => ({ x, y, alto, g, pose, cara }), { viento });   // x, y = pies; g = 0 de frente, 90 hacia la derecha
//   nika.maqueta(M, (t) => ({ x, y, z, alto, g, pose, cara }));                                                                            // en los estilos 3D
import { TAU, clamp, hash, lerp } from './base.js';
import { huesos, mas, por } from './cuerpo.js';
import { PL, SU } from './taller.js';
const G = Math.PI / 180, entre = (a, b, u) => [0, 1, 2].map((i) => lerp(a[i], b[i], u));
/** Cáscara convexa: con ella se hace cada trozo del cuerpo, se mire desde donde se mire. */
function casco(p) { p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const m = (l) => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...m(p), ...m(p.reverse())]; }
const RUEDA = Array.from({ length: 12 }, (_, i) => [Math.cos(i * TAU / 12), Math.sin(i * TAU / 12)]);

/** rasgos: { piel, pelo, ropa, venda, cinta (colores), musculo, hombros, caderas, pierna, cabeza, peinado: 'coleta' | 'cresta' | 'rapado', top, ancho } */
export const RASGOS = { piel: '#f2cdb4', pelo: '#efe6d2', ropa: '#6d3f8c', venda: '#efe9dc', cinta: null, ojos: '#5a4a7a', musculo: 1, hombros: 1, caderas: 1, pierna: 1, cabeza: 1, peinado: 'coleta', top: true };

/**
 * LEY: lo que identifica al personaje (prendas, color de la ropa, pelo y complementos) se respeta en TODOS los estilos, también en los de blanco y negro.
 * El estilo decide cómo se pinta, no de qué color va vestido: solo puede poner su propia piel y sus vendas (neutros) y apagar un poco los tonos (apaga, hasta .35).
 */
const SENAS = ['ropa', 'pelo', 'cinta', 'top', 'peinado'], APAGA = .35;

/** Mechones en la cabeza: [raíz, punta, ancho, detrás, cuánto se mueve]. Cabeza de radio 1 centrada en el cráneo. */
const MECHONES = { coleta: [
  [[-.1, 1.02, .5], [-.52, .12, 1.14], .34, 0, .3], [[.12, 1.02, .5], [.04, -.04, 1.2], .36, 0, .3], [[.3, 1, .5], [.5, .16, 1.1], .32, 0, .3], [[-.3, .98, .46], [-.16, -.02, 1.2], .3, 0, .3], [[-.5, .9, .4], [-.9, .0, .8], .32, 0, .4], [[.5, .9, .4], [.88, -.02, .8], .32, 0, .4],
  [[-.8, .6, .2], [-1.08, -.92, .22], .32, 0, .6], [[.8, .6, .2], [1.08, -.96, .22], .32, 0, .6], [[-.86, .5, 0], [-1.18, -.7, .1], .36, 0, .5], [[.86, .5, 0], [1.18, -.74, .1], .36, 0, .5], [[-.82, .3, -.3], [-1.08, -1, -.2], .36, 1, .5], [[.82, .3, -.3], [1.08, -1, -.2], .36, 1, .5],
  [[-.45, .1, -.85], [-.56, -1.12, -.86], .42, 1, .5], [[0, .1, -.95], [.04, -1.24, -.92], .46, 1, .5], [[.45, .1, -.85], [.6, -1.1, -.86], .42, 1, .5], [[-.5, .9, -.1], [-1.14, .02, -.3], .3, 1, .3], [[.5, .9, -.1], [1.14, -.02, -.3], .3, 1, .3]],
  cresta: Array.from({ length: 6 }, (_, i) => { const a = (.95 - i * .38) * 1.1; return [[0, Math.cos(a) * .92, Math.sin(a) * .92], [0, Math.cos(a - .12) * 1.62, Math.sin(a - .12) * 1.62 - .1], .42, 0, .25]; }), rapado: [] };

/** El cuerpo en trozos: cadenas de bolas [centro, radio, color] y, en el tronco, óvalos [centro, ejes, ancho, fondo, color]. */
function trozos(E, r) {
  const m = r.musculo, l = {}, ropa = r.ropa, piel = r.piel, V = r.venda;
  for (const s of ['I', 'D']) {
    const b = E.brazo[s], p = E.pierna[s], A = (u, k, c) => [entre(b.h, b.c, u), k * m, c], F = (u, k, c) => [entre(b.c, b.m, u), k * m, c], mq = m ** .6, Q = (u, k, c) => [entre(p.a, p.r, u), k * mq, c], S = (u, k, c, d = 0) => [mas(entre(p.r, p.t, u), por(p.S, [0, 0, 1]), -d * m), k * m, c], mk = Math.sqrt(m);
    l[`brazo${s}`] = { z: entre(b.c, b.m, .6), bolas: [A(0, .037, piel), A(.2, .042, piel), A(.5, .036, piel), A(.82, .028, piel), A(1, .026, piel), F(.24, .0315, piel), F(.55, .027, piel)], encima: [F(.5, .0285, V), F(1, .0205, V), [b.d, .03 * mk, V]], hasta: [0] };
    const talon = mas(p.t, por([1, 0, 0, 0, 1, 0, 0, 0, 1], p.pie), -.022); talon[1] -= .012; const punta = mas(p.t, p.pie, .082); punta[1] -= .019;
    l[`pierna${s}`] = { z: entre(p.r, p.t, .3), pie: [[talon, .02 * mk, piel], [mas(p.t, p.pie, .03), .0235 * mk, piel], [punta, .0155 * mk, piel]], bolas: [Q(0, .061, piel), Q(.25, .063, piel), Q(.6, .051, piel), Q(.9, .037, piel), S(.02, .0365, piel), S(.3, .0435, piel, .012), S(.68, .029, piel, .007), S(1, .0205, piel)], encima: [Q(-.02, .066, ropa), Q(.25, .069, ropa), Q(.46, .065, ropa)] };
  }
  const { pelvis: P, cintura: C, pecho: B } = E.ejes, hm = r.hombros, cd = r.caderas, N = (c, e, a, b, col, d = 0) => [mas(c, por(e, [0, 0, 1]), d), e, a * Math.sqrt(m), b * Math.sqrt(m), col], baja = (v, e, d) => mas(v, por(e, [0, d, 0])), busto = r.top ? .016 : .006;
  l.tronco = { z: E.costillas, nivel: [N(baja(E.pelvis, P, -.052), P, .062 * cd, .05, ropa), N(baja(E.pelvis, P, -.01), P, .09 * cd, .068, ropa, -.006), N(baja(E.pelvis, P, .045), C, .076 * cd, .056, ropa), N(E.cintura, C, .066, .047, piel), N(E.costillas, B, .08 * hm, .057, r.top ? ropa : piel, .004), N(baja(E.pecho, B, -.018), B, .094 * hm, .06, r.top ? ropa : piel, busto), N(baja(E.pecho, B, .022), B, .1 * hm, .052, r.top ? ropa : piel, .006), N(baja(E.pecho, B, .05), B, .088 * hm, .04, piel), N(baja(E.cuello, B, .002), B, .036, .032, piel)], cuello: [[E.cuello, .029 * m, piel], [mas(E.nuca, por(E.ejes.cabeza, [0, .03, 0])), .027 * m, piel]] };
  return l;
}
/** Un punto sobre la piel del tronco: nivel (con decimales) y ángulo desde el frente. */
const sobre = (niv, n, a) => { const i = Math.min(niv.length - 2, Math.floor(n)), u = n - i, f = (q) => mas(mas(q[0], por(q[1], [1, 0, 0]), q[2] * Math.sin(a)), por(q[1], [0, 0, 1]), q[3] * Math.cos(a)); return entre(f(niv[i]), f(niv[i + 1]), u); };
const CARAS = { serio: { ojo: .8, ceja: 13, boca: 'recta' }, enfado: { ojo: .78, ceja: 22, boca: 'dientes' }, decidida: { ojo: .86, ceja: 15, boca: 'media' }, normal: { ojo: 1, ceja: 2, boca: 'media' }, sorpresa: { ojo: 1.25, ceja: -12, boca: 'o' }, dolor: { ojo: .06, ceja: 16, boca: 'dientes' }, dormida: { ojo: 0, ceja: -5, boca: 'recta' }, triste: { ojo: .7, ceja: -16, boca: 'triste' }, alegre: { ojo: 0, ceja: -8, boca: 'risa', feliz: true } };

export function personaje(K, rasgos, o = {}) {
  const suyos = { ...RASGOS, ...rasgos }, r = { ...suyos, ...Object.fromEntries(Object.entries(o.neutros ?? {}).filter(([k]) => !SENAS.includes(k))) }, R0 = .066 * r.cabeza, me = { hombros: r.hombros, caderas: r.caderas, pierna: r.pierna, cabeza: r.cabeza };
  const tono = new Map(), hex = (c) => { const v = K.color(c).replace('#', ''); return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)); }, une = (a, b, u) => { const A = hex(a), B = hex(b); return `#${A.map((x, i) => Math.round(lerp(x, B[i], u)).toString(16).padStart(2, '0')).join('')}`; };
  const col = (c) => { let v = tono.get(c); if (!v) { const base = o.apaga && [r.ropa, r.pelo, r.cinta].includes(c) ? une(c, o.neutro ?? '#8d8a82', Math.min(APAGA, o.apaga)) : c, luz = o.tinte ? une(base, o.tinte, o.cuanto ?? .3) : K.color(base); tono.set(c, v = { luz, sombra: une(luz, o.sombra ?? '#2a1a50', o.fuerza ?? .45), filo: une(c, o.contra ?? '#ffffff', .75) }); } return v; };
  /** Datos comunes de un momento: huesos, proyección, cabeza y pelo con su retraso. */
  function estado(fn, t, viento = [0, 0, 0]) {
    const q = fn(t), E = huesos(q.pose, me), g = (q.g ?? 0) * G, cg = Math.cos(g), sg = Math.sin(g), plano = !('z' in q), alto = q.alto;
    const ancla = (s) => { const p = fn(s), e = huesos(p.pose, me), h = mas(e.cabeza, por(e.ejes.cabeza, [0, 1, -.6]), R0), a = (p.g ?? 0) * G; return plano ? [p.x / alto + h[0] * Math.cos(a) + h[2] * Math.sin(a), h[1] - p.y / alto, 0] : [p.x / alto + h[0] * Math.cos(a) + h[2] * Math.sin(a), h[1] + p.y / alto, p.z / alto - h[0] * Math.sin(a) + h[2] * Math.cos(a)]; };
    const A0 = ancla(t), atras = [1, 2, 3, 4, 5].map((i) => { const a = ancla(t - i * .035).map((x, j) => x - A0[j] - (viento[j] ?? 0) * i * .035); return [a[0] * cg - a[2] * sg, a[1], a[0] * sg + a[2] * cg].map((x) => clamp(x, -.3, .3)); });
    return { q, E, atras, pelo: pelo(E, atras, t), t };
  }
  /** Mechones y coleta en el espacio del cuerpo: hojas [[punto, ancho]…]. */
  function pelo(E, atras, t) {
    const C = E.ejes.cabeza, c = E.cabeza, v = (p) => mas(c, por(C, p), R0), tira = Math.hypot(...atras[1]), corto = atras[1].map((x) => x * Math.min(.5, R0 * .55 / (tira || 1))), l = MECHONES[r.peinado].map(([a, b, w, de, mu], i) => { const A = v(a), B = mas(mas(v(b), corto, mu), [Math.sin(t * 3 + i) * .002, 0, 0]), M = mas(entre(A, B, .5), mas(entre(A, B, .5), c, -1), .34); return { de, hoja: [[A, w * R0], [M, w * R0 * (r.peinado === 'cresta' ? .7 : .92)], [entre(M, B, .6), w * R0 * .5], [B, 0]] }; });
    const cola = []; if (r.peinado === 'coleta') { const raiz = v([0, 1.02, -.5]), dir = por(C, [0, .62, -.78]); for (let k = 0; k < 6; k++) { const ab = (k - 2.5) * .36, lar = (.235 - Math.abs(k - 2.5) * .022) * (1 + hash(k) * .2); let p = raiz, d = mas(dir, por(C, [1, 0, 0]), ab * .5); const ho = [[p, .012]]; for (let i = 1; i <= 5; i++) { d = mas(mas(d, [0, -1, 0], .3 + .1 * i + k * .035), atras[Math.min(4, i - 1)], 5.5); const n = Math.hypot(...d) || 1; d = d.map((x) => x / n); p = mas(mas(p, d, lar / 5), por(C, [1, 0, 0]), ab * .006 + Math.sin(t * 5 - i + k) * .0016); if (p[1] < .016) { p[1] = .016 + k * .002; d[1] = 0; } ho.push([p, [0, .021, .025, .021, .013, 0][i]]); } cola.push(ho); } return { l, cola, raiz }; }
    return { l, cola, raiz: null };
  }
  let F = null;
  /** Dibuja el personaje plano, con contorno, sombra dura y filo de luz ('tinta') o a pincel ('pincel'). */
  function pinta(fn, op = {}) {
    const t = op.t ?? K.t, s = estado(fn, t, op.viento), { q, E } = s, a = q.alto, g = (q.g ?? 0) * G, cg = Math.cos(g), sg = Math.sin(g), c = K.c, pin = o.modo === 'pincel', wi = Math.min((o.w ?? .0062) * a, o.wmax ?? (pin ? 4.6 : 7.5)) * (op.w ?? 1);
    const P = (v) => [q.x + (v[0] * cg + v[2] * sg) * a, q.y - v[1] * a], Z = (v) => v[2] * cg - v[0] * sg;
    if (!F || F.canvas.width !== c.canvas.width || F.canvas.height !== c.canvas.height) { const d = document.createElement('canvas'); d.width = c.canvas.width; d.height = c.canvas.height; F = d.getContext('2d'); }
    const bola = ([v, k]) => { const [x, y] = P(v); return RUEDA.map(([m, n]) => [x + m * k * a, y + n * k * a]); }, ovalo = ([v, e, w, h]) => { const X = por(e, [w, 0, 0]), Y = por(e, [0, 0, h]); return RUEDA.map(([m, n]) => P([0, 1, 2].map((i) => v[i] + X[i] * m + Y[i] * n))); };
    const cadena = (l, f = bola) => l.slice(1).map((x, i) => ({ p: casco([...f(l[i]), ...f(x)]), c: f === bola ? l[i][2] : x[4] === r.piel || l[i][4] === r.piel ? r.piel : x[4] }));
    const ruta = (g2, p, dx = 0, dy = 0) => { g2.beginPath(); p.forEach(([x, y], i) => (i ? g2.lineTo(x + dx, y + dy) : g2.moveTo(x + dx, y + dy))); g2.closePath(); };
    const la = o.lado ?? 1, tinta = K.color(o.tinta ?? 'tinta');
    /** Un grupo de trozos que se ven como una sola pieza: contorno por fuera y luz por dentro. */
    const grupo = (ps, w = 1, som = 1) => {
      if (!ps.length) return; if (!pin) { c.save(); c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = tinta; c.lineWidth = wi * 2 * w; for (const p of ps) { ruta(c, p.p); c.stroke(); } c.restore(); }
      F.setTransform(1, 0, 0, 1, 0, 0); F.globalCompositeOperation = 'source-over'; F.globalAlpha = 1; F.clearRect(0, 0, F.canvas.width, F.canvas.height); F.setTransform(c.getTransform()); F.lineJoin = 'round';
      const pasa = (k, dx, dy) => { for (const p of ps) { F.fillStyle = F.strokeStyle = col(p.c)[k]; ruta(F, p.p, dx * a, dy * a); F.fill(); F.lineWidth = .8; F.stroke(); } };
      const d = (o.volumen ?? .012) * som; if (o.contra) { pasa('filo', 0, 0); F.globalCompositeOperation = 'source-atop'; pasa('sombra', -la * .0042, .001); } else { pasa('sombra', 0, 0); F.globalCompositeOperation = 'source-atop'; } if (pin) F.filter = `blur(${(a * .006).toFixed(1)}px)`; pasa('luz', -la * d * -1, -d * .8); F.filter = 'none';
      if (pin) { F.globalAlpha = .5; K.dibujaEn(F, () => { F.setTransform(c.getTransform()); K.forma(PL([[q.x - a, q.y - a * 1.5], [q.x + a, q.y - a * 1.5], [q.x + a, q.y + a * .2], [q.x - a, q.y + a * .2]]), o.agua ?? '#8d8a82', { borde: false, alfa: .16 }); }); }
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (o.alfa && pin) c.globalAlpha *= o.alfa; c.drawImage(F.canvas, 0, 0); c.restore();
    };
    const trazo = (pts, w = 1, al, cl) => { if (pts.length > 1) K.linea(pts.length > 2 ? SU(pts, false, 5) : PL(pts, false), { w: wi * (pin ? 1.5 : 1.15) * w * (pin ? K.k ** .45 : K.k), color: cl ?? o.tinta ?? 'tinta', alfa: al, mano: pin ? .8 : 0 }); };
    /** Los dos lados de una cadena, para las pinceladas. */
    const lados = (l, f = bola) => { const m = l.map((x) => P(x[0])), L = [], D = []; l.forEach((x, i) => { const u = m[Math.max(0, i - 1)], v = m[Math.min(m.length - 1, i + 1)], n = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = -(v[1] - u[1]) / n, ny = (v[0] - u[0]) / n, h = f(x), y = h.map((p) => (p[0] - m[i][0]) * nx + (p[1] - m[i][1]) * ny), A = Math.max(...y), B = Math.min(...y); L.push([m[i][0] + nx * A, m[i][1] + ny * A]); D.push([m[i][0] + nx * B, m[i][1] + ny * B]); }); return [L, D]; };
    const T = trozos(E, r), capas = [];
    for (const n of ['I', 'D']) {
      const b = T[`brazo${n}`], p = T[`pierna${n}`];
      capas.push([Z(b.z) + .01, () => { const pu = bola(b.encima[2]), pulgar = [mas(b.encima[2][0], por(E.brazo[n].F, [n === 'I' ? -.012 : .012, .006, .022])), .013, r.venda]; grupo([...cadena(b.bolas), ...cadena(b.encima), { p: casco(bola(pulgar)), c: r.venda }]); if (pin) for (const l of [...lados(b.bolas), ...lados(b.encima)]) trazo(l); if (pin) trazo([...pu, pu[0]], .8);
        const hb = [[E.brazo[n].h, .029 * r.musculo, r.piel], [mas(mas(E.pecho, por(E.ejes.pecho, [n === 'I' ? .052 : -.052, .046, 0])), por(E.ejes.pecho, [0, 0, 1]), 0), .018 * r.musculo, r.piel]]; if (!pin) for (const z of cadena(hb)) { c.save(); ruta(c, z.p); c.fillStyle = col(r.piel).luz; c.fill(); c.restore(); }
        if (pin) { const [hx, hy] = P(E.brazo[n].h), d = Math.sign(hx - P(E.pecho)[0]) || 1, k = .039 * r.musculo * a; trazo([0, .5, 1, 1.5].map((u) => [hx + d * Math.cos(u) * k, hy - Math.sin(u) * k]), .9); }
        for (const u of [0, .28, .52, .76]) { const v = entre(b.encima[0][0], b.encima[1][0], u), k = lerp(.0285, .0205, u) * r.musculo, [A, B] = lados([b.encima[0], [v, k], b.encima[1]]); trazo([A[1], [(A[1][0] + B[1][0]) / 2, (A[1][1] + B[1][1]) / 2 + a * .004], B[1]], .45, .75); } }]);
      capas.push([Z(p.z), () => { grupo([...cadena(p.pie), ...cadena(p.bolas), ...cadena(p.encima)]); if (pin) { for (const l of [...lados(p.bolas.slice(2)), ...lados(p.pie)]) trazo(l); for (const l of lados(p.encima)) trazo(l, 1.1); } const [A, B] = lados(p.encima); trazo([A[2], B[2]], .8); const w = lados(p.bolas); if (!pin || a > 400) trazo([w[0][4], w[0][5], w[0][6]].map((v, i) => [lerp(v[0], w[1][4 + i][0], .3), lerp(v[1], w[1][4 + i][1], .3)]), .4, .55); }]);
    }
    capas.push([0, () => {
      const niv = T.tronco.nivel, fr = [1, .6]; void fr; grupo([...cadena(T.tronco.cuello), ...cadena(niv.slice(6), ovalo), ...cadena(niv.slice(2, 5), ovalo), ...cadena(niv.slice(4, 7), ovalo), ...cadena(niv.slice(0, 3), ovalo)]); if (pin) { const L = lados(niv.slice(0, 8), ovalo); trazo(L[0]); trazo(L[1]); for (const l of lados(T.tronco.cuello)) trazo(l, .8); }
      // Lo que se ve según hacia dónde mire cada punto: tirantes, abdominales, costura y cintura.
      const Ze = (n, an) => { const e = niv[Math.min(niv.length - 1, Math.round(n))][1]; return Z(por(e, [Math.sin(an), 0, Math.cos(an)])); }, pega = (l, w, al, cl) => { let b = []; for (const [n, an] of l) { if (Ze(n, an) > .04) b.push(P(sobre(niv, n, an))); else { trazo(b, w, al, cl); b = []; } } trazo(b, w, al, cl); };
      const aro = (n, w, al) => pega(Array.from({ length: 25 }, (_, i) => [n, (i / 24 * 2 - 1) * Math.PI]), w, al);
      if (r.top) { aro(6, .55, .8); for (const k of [-1, 1]) for (const de of [0, 1]) for (const fuera of [1, 0]) { const l = [[fuera ? 6.05 : 5.6, k * .5 + de * Math.PI], [6.6, k * .58 + de * Math.PI], [7.25, k * .9 + de * Math.PI]].filter(([n, an]) => Ze(n, an) > .04).map(([n, an]) => P(sobre(niv, n, an))); if (l.length > 1) K.linea(SU(l, false, 4), { w: (a * .026 + (fuera ? wi * 1.7 : 0)) * K.k, color: fuera ? tinta : col(r.ropa).luz, mano: 0, pincel: false, punta: 'butt' }); } aro(3.95, .7); }
      else { for (const k of [-1, 1]) pega([[4.7, k * .15], [4.5, k * .6], [4.9, k * 1.2]], .7, .7); }
      aro(2.05, .7); pega([[2.5, 0], [3, 0], [r.top ? 3.8 : 4.6, 0]], .5, .6); for (const n of r.top ? [3.2, 3.55] : [3.2, 3.7, 4.2]) for (const k of [-1, 1]) pega([[n, k * .12], [n - .06, k * .6]], .45, .5); for (const k of [-1, 1]) pega([[7.5, k * .25], [7.3, k * 1]], .45, .55); pega([[4.2, Math.PI], [5.5, Math.PI], [7, Math.PI]], .5, .5);
    }]);
    const C = E.ejes.cabeza, v = (p) => mas(E.cabeza, por(C, p), R0), Zc = (n) => Z(por(C, n)), hoja = (ho) => { const m = ho.map(([p, w]) => [P(p), w * a * .5]), A = [], B = []; m.forEach(([p, w], i) => { const u = m[Math.max(0, i - 1)][0], x = m[Math.min(m.length - 1, i + 1)][0], n = Math.hypot(x[0] - u[0], x[1] - u[1]) || 1; A.push([p[0] - (x[1] - u[1]) / n * w, p[1] + (x[0] - u[0]) / n * w]); B.push([p[0] + (x[1] - u[1]) / n * w, p[1] - (x[0] - u[0]) / n * w]); }); return SU([...A, ...B.reverse().slice(1)], false, 4).s[0].p; };
    const mechon = (ho, w = .8) => { const p = hoja(ho); grupo([{ p, c: r.pelo }], w, .7); if (pin) { const n = p.length; trazo(p.slice(0, n / 2 | 0).filter((_, i) => i % 3 === 0), .6); if (a > 700) trazo(p.slice(n / 2 | 0).filter((_, i) => i % 3 === 0), .4, .6); } const e = ho.map(([x]) => P(x)); if (a > 380) trazo([e[0], e[1], e[2]].map((x, i) => [x[0] + a * .002 * i, x[1]]), .32, .5); };
    const cola = () => { for (const h of s.pelo.cola) mechon(h); if (s.pelo.raiz) { const b = bola([s.pelo.raiz, .0135, r.cinta ?? r.ropa]); grupo([{ p: b, c: r.cinta ?? r.ropa }], .8); } };
    const mirando = Zc([0, 0, 1]), zc = Z(mas(E.cabeza, E.costillas, -1)), zq = s.pelo.raiz ? Z(por(C, [0, .1, -.9])) : 0;
    if (s.pelo.raiz && zq < .25) capas.push([zc + .055, cola]); // la coleta, detrás de la cabeza
    capas.push([zc + .06, () => {
      const esf = (f) => { const l = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 16; j++) { const b = (i / 8 - .5) * Math.PI, h = j * TAU / 16, n = [Math.cos(b) * Math.sin(h), Math.sin(b), Math.cos(b) * Math.cos(h)]; if (f(n)) l.push(P(v([n[0] * 1.03, n[1] * 1.06, n[2] * 1.05]))); } return l; }, cae = (n) => n[1] * .74 - n[2] * .67 > .12, atras = s.pelo.l.filter((m) => m.de), fre = s.pelo.l.filter((m) => !m.de), con = r.peinado === 'coleta';
      if (con) { for (const m of mirando > -.2 ? atras : []) mechon(m.hoja); const t1 = esf(cae); if (t1.length > 2) grupo([{ p: casco(t1), c: r.pelo }]); }
      // Cráneo, mandíbula y nariz.
      const pu = (x, y, z, k) => bola([v([x, y, z]), k * R0]), ma = r.top ? 1 : 1.22, cab = [{ p: casco([...pu(0, .1, 0, .96), ...pu(.42 * ma, -.42, .3, .3), ...pu(-.42 * ma, -.42, .3, .3), ...pu(0, -.95, .5, .19 * ma)]), c: r.piel }]; if (Math.abs(mirando) < .97) cab.push({ p: casco([...pu(0, .05, .88, .1), ...pu(0, -.24, 1.13, .05), ...pu(0, -.34, .9, .08)]), c: r.piel }); if (!con) for (const k of [-1, 1]) if (Zc([k, 0, 0]) > -.3) cab.push({ p: casco([...pu(k * .97, .05, -.05, .16), ...pu(k * .93, -.22, 0, .1)]), c: r.piel });
      grupo(cab, 1, .8); if (pin) { const q2 = cab[0].p; trazo([...q2, q2[0]].filter((_, i) => i % 2 === 0), .8); }
      if (mirando > -.25) cara(v, Zc, P, a, { ...CARAS[q.cara ?? 'serio'] }, t);
      if (con) { const t2 = esf((n) => cae(n) && Zc(n) > -.02); if (t2.length > 2) grupo([{ p: casco(t2), c: r.pelo }], mirando > .2 ? .0 : .9); if (mirando < -.2) for (const m of atras) mechon(m.hoja); }
      const orden = fre.map((m) => [Z(mas(m.hoja[2][0], E.cabeza, -1)), m]).sort((x, y) => x[0] - y[0]); for (const [z, m] of orden) if (z > -.035) mechon(m.hoja);
    }]);
    if (s.pelo.raiz && zq >= .25) capas.push([zc + .07, cola]);
    capas.sort((x, y) => x[0] - y[0]).forEach((x) => x[1]());
  }
  /** Ojos, cejas, nariz y boca, pegados a la cara y girados con ella. */
  function cara(v, Zc, P, a, e, t) {
    const c = K.c, k0 = R0 * a, abre = e.ojo > .1 && (t * .37 + .2) % 1 < .025 ? .06 : e.ojo, pin = o.modo === 'pincel', tin = K.color(o.tinta ?? 'tinta');
    const en = (p, n, f) => { const z = Zc(n); if (z < .02) return; const O = P(v(p)), X = P(v([p[0] + 1, p[1], p[2] - n[0] * .9])), Y = P(v([p[0], p[1] - 1, p[2]])), m = Math.min(1, .25 + z * 1.1); c.save(); let ux = (X[0] - O[0]) / k0, uy = (X[1] - O[1]) / k0; const l = Math.hypot(ux, uy) || 1; if (l < .3) { ux *= .3 / l; uy *= .3 / l; } c.transform(ux, uy, (Y[0] - O[0]) / k0, (Y[1] - O[1]) / k0, O[0], O[1]); c.scale(k0, k0); c.globalAlpha *= clamp(m * 1.6); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = tin; f(); c.restore(); };
    const B = (w, ...l) => { c.lineWidth = w; c.beginPath(); c.moveTo(l[0], l[1]); if (l.length === 4) c.lineTo(l[2], l[3]); else if (l.length === 6) c.quadraticCurveTo(...l.slice(2)); else c.bezierCurveTo(...l.slice(2)); c.stroke(); };
    for (const k of [-1, 1]) en([k * .4, -.1, .9], [k * .42, 0, .9], () => {
      c.scale(k, 1); const h = .17 * abre, gr = r.top ? .075 : .06; // hacia fuera = +x
      if (abre < .1) { if (e.feliz) B(gr, -.2, .05, 0, -.16, .24, .05); else B(gr, -.2, .02, 0, .1, .25, 0); } else {
        c.save(); c.beginPath(); c.moveTo(-.2, .05); c.quadraticCurveTo(-.06, -h * 1.35, .25, -h * .75); c.quadraticCurveTo(.2, h * .8, .02, h * .95); c.quadraticCurveTo(-.14, h * .8, -.2, .05); c.fillStyle = pin ? '#f6f2e8' : une('#ffffff', o.tinte ?? '#ffffff', .25); c.fill(); c.clip(); c.fillStyle = pin ? tin : K.color(r.ojos); c.beginPath(); c.ellipse(.02, 0, .105, .15, 0, 0, 7); c.fill(); c.fillStyle = tin; c.beginPath(); c.ellipse(.02, -.01, .055, .08, 0, 0, 7); c.fill(); c.beginPath(); c.rect(-.3, -.4, .7, .4 - h * .55); c.globalAlpha *= .35; c.fill(); c.globalAlpha /= .35; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(.055, -.055, .03, 0, 7); c.fill(); c.restore();
        B(gr, -.21, .04, -.06, -h * 1.45, .28, -h * .85); B(.025, -.08, h * 1.02, .06, h * 1.2, .2, h * .7); }
      c.save(); c.translate(.02, -.3 - Math.max(0, abre - .9) * .25); c.rotate(-e.ceja * G); B(r.top ? .06 : .1, -.25, .03, 0, -.07, .28, .0); c.restore();
    });
    en([0, -.3, 1.02], [0, 0, 1], () => B(.03, -.02, 0, .05, .045));
    en([0, -.62, .84], [0, -.1, 1], () => { const b = e.boca; if (b === 'recta') B(.045, -.14, 0, .14, 0); else if (b === 'media') B(.045, -.15, .0, .02, .05, .17, -.045); else if (b === 'triste') B(.045, -.15, .04, 0, -.05, .15, .04); else if (b === 'o') { c.beginPath(); c.ellipse(0, .04, .09, .14, 0, 0, 7); c.fill(); } else { const ri = b === 'risa', y = ri ? -.06 : .03; c.beginPath(); c.moveTo(-.22, y); c.quadraticCurveTo(0, ri ? 0 : -.1, .22, y); c.quadraticCurveTo(.14, ri ? .28 : .17, 0, ri ? .28 : .15); c.quadraticCurveTo(-.14, ri ? .28 : .17, -.22, y); c.fillStyle = ri ? (pin ? tin : '#7a2340') : '#ffffff'; c.fill(); c.lineWidth = .04; c.stroke(); if (ri) { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-.18, y + .02); c.quadraticCurveTo(0, .03, .18, y + .02); c.quadraticCurveTo(0, .12, -.18, y + .02); c.fill(); } else B(.025, -.2, .05, .2, .05); } });
  }
  /** El mismo cuerpo en piezas 3D facetadas, para los estilos de maqueta. */
  function maqueta(M, fn, op = {}) {
    const t = op.t ?? K.t, s = estado(fn, t, op.viento), { q, E } = s, a = q.alto, g = (q.g ?? 0) * G, cg = Math.cos(g), sg = Math.sin(g), D = (v) => [v[0] * cg + v[2] * sg, v[1], v[2] * cg - v[0] * sg], P = (v) => { const d = D(v); return [q.x + d[0] * a, q.y + d[1] * a, q.z + d[2] * a]; }, n = o.lados ?? 7;
    const cadena = (l) => l.forEach((x, i) => { M.bola(P(x[0]), x[1] * a * (i && i < l.length - 1 ? .9 : .97), x[2]); if (i) M.tramo(P(l[i - 1][0]), P(x[0]), l[i - 1][1] * a, x[1] * a, l[i - 1][2], { lados: n }); });
    const T = trozos(E, r); for (const k of ['I', 'D']) { const b = T[`brazo${k}`], p = T[`pierna${k}`]; cadena(b.bolas); cadena(b.encima.map(([x, k2, c], i) => [x, k2 * (i === 2 ? 1.25 : 1.12), c])); cadena(p.pie.map(([x, k2, c]) => [x, k2 * 1.15, c])); cadena(p.bolas); cadena(p.encima.map(([x, k2, c]) => [x, k2 * 1.04, c])); }
    const niv = T.tronco.nivel; for (let i = 1; i < niv.length; i++) { const [u, w] = [niv[i - 1], niv[i]]; M.tramo(P(u[0]), P(w[0]), u[2] * a, w[2] * a, i === 7 ? r.piel : i <= 2 ? r.ropa : u[4], { lados: 8, frente: D(por(w[1], [0, 0, 1])), fondo: ((u[3] + w[3]) / (u[2] + w[2])) }); } cadena(T.tronco.cuello);
    if (r.top) for (const k of [-1, 1]) for (const de of [0, 1]) M.tramo(P(sobre(niv, 5.9, k * .5 + de * Math.PI)), P(sobre(niv, 7.3, k * .9 + de * Math.PI)), .014 * a, .012 * a, r.ropa, { lados: 5 });
    const C = E.ejes.cabeza, v = (p) => P(mas(E.cabeza, por(C, p), R0)), R = R0 * a, e = CARAS[q.cara ?? 'serio'], X = D(por(C, [1, 0, 0])), Y = D(por(C, [0, 1, 0])), Zz = D(por(C, [0, 0, 1])), base = [X, Y, Zz], ma = r.top ? 1 : 1.2;
    M.pieza('gema', v([0, .1, 0]), [X, Y, Zz], [1.94 * R, 1.98 * R, 1.94 * R], r.piel); M.tramo(v([0, .1, .1]), v([0, -.86, .3]), .9 * R, .42 * ma * R, r.piel, { lados: 8, frente: Zz, fondo: .92 }); M.pieza('gema', v([0, -.26, 1]), base, [.16 * R, .22 * R, .2 * R], r.piel);
    const gira = (an) => { const c = Math.cos(an), z = Math.sin(an); return [X.map((x, i) => x * c + Y[i] * z), Y.map((x, i) => x * c - X[i] * z), Zz]; }, abre = e.ojo > .1 && (t * .37 + .2) % 1 < .025 ? .06 : e.ojo, tin = o.tinta ?? 'tinta';
    for (const k of [-1, 1]) { if (abre >= .1) { M.pieza('esfera', v([k * .37, -.1, .87]), base, [.3 * R, .42 * abre * R, .16 * R], '#fffaf2', 'plastico'); M.pieza('esfera', v([k * .35, -.1, .935]), base, [.19 * R, .32 * abre * R, .1 * R], tin, 'plastico'); M.pieza('esfera', v([k * .35 + .05, -.03, .985]), base, [.06 * R, .07 * R, .04 * R], '#ffffff', 'luz'); } else M.pieza('caja', v([k * .37, -.12, .92]), gira(e.feliz ? 0 : k * .1), [.34 * R, .06 * R, .08 * R], tin); M.pieza('caja', v([k * .37, .2, .93]), gira(k * e.ceja * G), [.42 * R, .09 * R, .1 * R], r.peinado === 'coleta' ? '#8a7f70' : r.pelo); }
    const bo = e.boca; if (bo === 'risa' || bo === 'o' || bo === 'dientes') { M.pieza('esfera', v([0, -.58, .78]), base, [(bo === 'o' ? .22 : .46) * R, (bo === 'dientes' ? .2 : .3) * R, .16 * R], bo === 'dientes' ? '#fffaf2' : '#7a2a3c'); } else M.pieza('caja', v([0, -.6, .82]), gira(bo === 'media' ? .08 : 0), [.3 * R, .05 * R, .08 * R], '#8a4a44');
    if (r.peinado === 'coleta') { M.pieza('gema', v([0, .24, -.16]), base, [2.14 * R, 2 * R, 2.06 * R], r.pelo); M.bola(P(s.pelo.raiz), .019 * a * r.cabeza ** .5, r.cinta ?? r.ropa, 7); } else if (r.peinado === 'rapado') M.pieza('gema', v([0, .2, -.12]), base, [1.98 * R, 1.94 * R, 1.94 * R], r.pelo);
    const pico = (h, k = 1) => { for (let i = 1; i < h.length; i++) M.tramo(P(h[i - 1][0]), P(h[i][0]), h[i - 1][1] * a * k, Math.max(.001, h[i][1] * a * k), r.pelo, { lados: 5, fondo: .7 }); };
    for (const m of s.pelo.l) pico(m.de || m.hoja[3][0][1] < E.cabeza[1] - R0 * .5 ? [m.hoja[0], m.hoja[1], m.hoja[3]] : [m.hoja[0], m.hoja[1], [entre(m.hoja[1][0], m.hoja[3][0], .5), 0]], .62); for (const [i, h] of s.pelo.cola.entries()) if (i % 2 === 0) pico(h.map(([p, w]) => [p, w * r.cabeza ** .6]), 1.15);
  }
  return { rasgos: r, pinta, maqueta, estado, huesos: (p) => huesos(p, me) };
}
