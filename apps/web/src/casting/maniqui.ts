// El maniquí de las plantillas para Google Flow. Cada casilla es una postura: ángulos en grados desde abajo, hacia la derecha.
import type { Lamina } from '../../../server/src/casting/laminas';
import { tono } from '../../../server/src/casting/rasgos';

type P = [number, number]; type A = [number, number];
const CLARO = '#e3e3e6', MEDIO = '#c6c6cc', LEJOS = '#a9a9b1', TRAZO = '#3a3a42', COSA = '#f7f3e8', W = 2.4;
const ir = ([x, y]: P, largo: number, g: number): P => [x + Math.sin((g * Math.PI) / 180) * largo, y + Math.cos((g * Math.PI) / 180) * largo];
const hueso = (a: P, b: P, r: number, c: string) => [[r * 2 + W * 2, TRAZO], [r * 2, c]].map(([w, k]) => `<path d="M${a}L${b}" stroke="${k}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
const forma = (d: string, c = CLARO, w = W) => `<path d="${d}" fill="${c}" stroke="${TRAZO}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const raya = (d: string, w = W) => `<path d="${d}" stroke="${TRAZO}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** «i» es lo que queda a la izquierda de la imagen; de lado, lo más lejano. */
interface Postura { giro?: 'frente' | 'tres' | 'lado' | 'espalda'; inclina?: number; sube?: number; bi: A; bd: A; pi?: A; pd?: A; cabeza?: number; cosa?: 'caja' | 'movil' | 'libro' | 'taza'; mano?: 'dedo' | 'alto' | 'pulgar'; medio?: boolean; /** Cuánto se aparta del centro para caber. */ x?: number }
const Q: A = [-9, -4], R: A = [9, 4];
const POSTURAS: Record<string, Postura> = {
  'angulos-frente': { bi: Q, bd: R }, 'angulos-tres': { giro: 'tres', bi: [-7, 0], bd: [10, 8] }, 'angulos-lado': { giro: 'lado', bi: [6, 14], bd: [-4, 8], pi: [3, 1], pd: [-2, -2] }, 'angulos-espalda': { giro: 'espalda', bi: Q, bd: R },
  'poses-saluda': { bi: Q, bd: [118, 168] }, 'poses-senala': { bi: Q, bd: [90, 90], mano: 'dedo', x: -32 }, 'poses-camina': { giro: 'lado', inclina: 3, bi: [28, 48], bd: [-28, -6], pi: [-24, -38], pd: [24, 10] }, 'poses-corre': { giro: 'lado', inclina: 16, sube: 8, bi: [52, 135], bd: [-58, 30], pi: [-22, -88], pd: [64, 2] },
  'poses-sentado': { giro: 'lado', sube: -38, bi: [30, 62], bd: [22, 58], pi: [86, 2], pd: [82, -4] }, 'poses-explica': { bi: [-28, -98], bd: [28, 98] }, 'poses-celebra': { bi: [-142, -166], bd: [142, 166], pi: [-12, -10], pd: [12, 10] }, 'poses-duda': { bi: [-34, -122], bd: [34, 122], cabeza: 9 },
  'accion-salta': { sube: -24, bi: [-138, -158], bd: [138, 158], pi: [-44, 22], pd: [44, -22] }, 'accion-cae': { giro: 'lado', inclina: -46, sube: -34, bi: [112, 96], bd: [-96, -70], pi: [72, 44], pd: [54, 82], cabeza: -8 }, 'accion-empuja': { giro: 'lado', inclina: 26, sube: -10, bi: [76, 92], bd: [68, 90], pi: [-36, -32], pd: [44, -16] },
  'accion-carga': { bi: [-26, 26], bd: [26, -26], cosa: 'caja' }, 'accion-agachado': { giro: 'lado', inclina: 20, sube: -72, bi: [44, 74], bd: [30, 78], pi: [98, -36], pd: [88, -42] }, 'accion-arriba': { giro: 'lado', inclina: -5, bi: [10, 18], bd: [-8, 2], cabeza: -22 },
  'manos-movil': { medio: true, bi: Q, bd: [26, 142], cosa: 'movil' }, 'manos-libro': { medio: true, bi: [-22, 30], bd: [22, -30], cosa: 'libro' }, 'manos-taza': { medio: true, bi: Q, bd: [30, 128], cosa: 'taza' },
  'manos-dedo': { medio: true, bi: Q, bd: [42, 170], mano: 'dedo' }, 'manos-alto': { medio: true, bi: Q, bd: [50, 158], mano: 'alto' }, 'manos-pulgar': { medio: true, bi: Q, bd: [34, 128], mano: 'pulgar' },
};

/** Cuerpo entero con los pies en y=0 y 300 de alto. */
function cuerpo(q: Postura): string {
  const giro = q.giro ?? 'frente', lado = giro === 'lado', ancho = lado ? 5 : giro === 'tres' ? 25 : 34, cadera: P = [0, -132 - (q.sube ?? 0)], inc = q.inclina ?? 0, arriba = 180 - inc;
  const cuello = ir(cadera, 98, arriba), dx = Math.cos((inc * Math.PI) / 180), dy = Math.sin((inc * Math.PI) / 180), en = (o: P, k: number): P => [o[0] + dx * k, o[1] + dy * k];
  const pierna = (k: -1 | 1, [a, b]: A, c: string) => {
    const o = en(cadera, k * (lado ? 2 : giro === 'tres' ? 11 : 15)), r = ir(o, 62, a), t = ir(r, 58, b), pie: P = lado ? ir([t[0], t[1] + 4], 17, b + 82) : giro === 'tres' ? [t[0] + 13, t[1] + 6] : giro === 'espalda' ? [t[0] + k * 3, t[1] + 4] : [t[0] + k * 8, t[1] + 6];
    return hueso(t, pie, 7.5, c) + hueso(o, r, 12.5, c) + hueso(r, t, 9.5, c) + `<circle cx="${r[0]}" cy="${r[1]}" r="6" stroke="${TRAZO}" stroke-width="1.4"/>`;
  };
  const punta: P[] = [];
  const brazo = (k: -1 | 1, [a, b]: A, c: string) => {
    const o = en(ir(cuello, 9, inc ? -inc : 0), k * ancho), e = ir(o, 47, a), m = ir(e, 43, b), d = ir(m, 9, b), ab = (g: number, l: number, r = 3) => hueso(d, ir(d, l, b + g), r, c); punta[k < 0 ? 0 : 1] = d;
    const dedos = k > 0 && q.mano === 'dedo' ? ab(0, 20) : k > 0 && q.mano === 'alto' ? [-34, -14, 4, 22].map((g) => ab(g, 18)).join('') + ab(-78, 14) : k > 0 && q.mano === 'pulgar' ? hueso(d, [d[0], d[1] - 19], 3.4, c) : '';
    return hueso(o, e, 9, c) + hueso(e, m, 7.5, c) + dedos + `<circle cx="${d[0]}" cy="${d[1]}" r="9.5" fill="${c}" stroke="${TRAZO}" stroke-width="${W}"/><circle cx="${e[0]}" cy="${e[1]}" r="5" stroke="${TRAZO}" stroke-width="1.4"/>`;
  };
  const a = ancho + (lado ? 15 : 4), b = lado ? 15 : giro === 'tres' ? 21 : 26, [c1, c2, c3, c4] = [en(cuello, -a), en(cuello, a), en(ir(cadera, 9, -inc), b), en(ir(cadera, 9, -inc), -b)], talle = ir(cadera, 46, arriba), t1 = en(talle, b * 0.86), t2 = en(talle, -b * 0.86);
  const tronco = forma(`M${c1}Q${ir(cuello, 9, arriba)} ${c2}Q${t1} ${c3}Q${ir(cadera, 17, -inc)} ${c4}Q${t2} ${c1}Z`, MEDIO), eje = giro === 'espalda' ? raya(`M${ir(cuello, 12, -inc)}L${ir(cadera, 20, arriba)}`, 1.6) : giro === 'lado' ? '' : raya(`M${en(ir(cuello, 14, -inc), giro === 'tres' ? 10 : 0)}L${en(ir(cadera, 6, arriba), giro === 'tres' ? 7 : 0)}`, 1.4);
  const ca = inc + (q.cabeza ?? 0), centro = ir(ir(cuello, 6, arriba), 36, 180 - ca), cabeza = hueso(cuello, ir(cuello, 16, 180 - ca / 2), 8, MEDIO) + `<g transform="translate(${centro}) rotate(${ca})">${craneo(giro)}</g>`;
  const pi = q.medio ? '' : pierna(-1, q.pi ?? [-3, -2], lado ? LEJOS : CLARO), pd = q.medio ? '' : pierna(1, q.pd ?? [3, 2], CLARO), bi = brazo(-1, q.bi, lado ? LEJOS : CLARO), bd = brazo(1, q.bd, CLARO), [i, d] = punta;
  const cosa = q.cosa === 'caja' ? forma(`M-36 -196H36V-142H-36ZM-7 -196V-178H7V-196`, COSA) : q.cosa === 'movil' ? `<g transform="translate(${d[0]} ${d[1] - 15}) rotate(-12)">${forma('M-9 -17H9V17H-9Z', COSA)}</g>` : q.cosa === 'libro' ? forma(`M0 ${i[1] - 8}Q-18 ${i[1] - 20} -34 ${i[1] - 12}V${i[1] - 48}Q-18 ${i[1] - 56} 0 ${i[1] - 44}ZM0 ${i[1] - 8}Q18 ${i[1] - 20} 34 ${i[1] - 12}V${i[1] - 48}Q18 ${i[1] - 56} 0 ${i[1] - 44}Z`, COSA)
    : q.cosa === 'taza' ? forma(`M${d[0] - 12} ${d[1] - 26}H${d[0] + 12}V${d[1] + 2}Q${d[0]} ${d[1] + 7} ${d[0] - 12} ${d[1] + 2}ZM${d[0] + 12} ${d[1] - 20}q13 1 11 10q-2 8 -11 7`, COSA) : '';
  const mano = (k: P) => `<circle cx="${k[0]}" cy="${k[1]}" r="9.5" fill="${CLARO}" stroke="${TRAZO}" stroke-width="${W}"/>`;
  return pi + (lado ? bi : '') + pd + tronco + eje + cabeza + (lado ? '' : bi) + bd + cosa + (q.cosa === 'caja' ? mano([-34, -146]) + mano([34, -146]) : q.cosa === 'libro' ? mano([-31, i[1] - 12]) + mano([31, i[1] - 12]) : q.cosa ? mano(d) : '');
}
/** Cabeza pequeña con las guías que dicen adónde mira. */
function craneo(giro: string): string {
  const base = giro === 'lado' ? forma('M-22 -6C-22 -34 18 -36 21 -10L26 2L20 6C20 20 10 27 0 27C-14 27 -22 12 -22 -6Z') : forma('M-22 -6C-22 -36 22 -36 22 -6C22 14 12 28 0 28C-12 28 -22 14 -22 -6Z');
  const ojo = (x: number, rx = 2.6) => `<ellipse cx="${x}" cy="-3" rx="${rx}" ry="3.6" fill="${TRAZO}"/>`;
  return base + (giro === 'lado' ? ojo(12, 2) + raya('M11 15H19', 1.8) : giro === 'espalda' ? raya('M0 -26V8', 1.4) : giro === 'tres' ? ojo(1) + ojo(15, 2) + raya('M10 2L13 7H9M4 15H14', 1.8) : ojo(-8) + ojo(8) + raya('M0 1V7M-5 15H5', 1.8));
}

// ---- Caras: cabeza de 200 de alto, centrada en 0,0
const ojos = (ry = 15, mx = 0, my = 0, r = 7) => [-34, 34].map((x) => `<ellipse cx="${x}" cy="-8" rx="15" ry="${ry}" fill="#fff" stroke="${TRAZO}" stroke-width="3.500"/><circle cx="${x + mx}" cy="${-8 + my}" r="${r}" fill="${TRAZO}"/>`).join('');
/** «dentro»: cuánto baja la ceja por el lado de la nariz. */
const cejas = (dentro: number, y = -38) => [-1, 1].map((k) => raya(`M${k * 50} ${y - dentro / 2}Q${k * 34} ${y - 7} ${k * 18} ${y + dentro / 2}`, 5)).join('');
const boca = (d: string, c = '#77777f') => forma(d, c, 4);
const sonrisa = raya('M-20 48Q0 60 20 48', 4.5), DIENTES = '#fff';
const CARAS: Record<string, string> = {
  'gestos-normal': ojos() + cejas(0) + sonrisa, 'gestos-alegre': [-34, 34].map((x) => raya(`M${x - 16} -4Q${x} -26 ${x + 16} -4`, 5)).join('') + cejas(-4, -46) + boca('M-32 38H32Q26 76 0 76Q-26 76 -32 38Z'),
  'gestos-serio': ojos(10) + cejas(5, -32) + raya('M-20 54H20', 4.5), 'gestos-sorpresa': ojos(22, 0, 0, 5) + cejas(-2, -56) + boca('M0 36C18 36 18 76 0 76C-18 76 -18 36 0 36Z'),
  'gestos-triste': ojos(13, 0, 5) + cejas(-17, -36) + raya('M-22 62Q0 42 22 62', 4.5), 'gestos-enfado': ojos(11) + cejas(20, -28) + boca('M-28 44Q0 36 28 44V62Q0 56 -28 62Z', DIENTES) + raya('M-14 41V59M0 39V58M14 41V59', 3),
  'gestos-miedo': ojos(20, 0, 2, 4) + cejas(-18, -50) + raya('M-28 56q7 -11 14 0t14 0t14 0t14 0', 4.5), 'gestos-piensa': ojos(15, 7, -7) + raya('M-50 -36Q-34 -42 -18 -36M18 -48Q34 -62 50 -52', 5) + raya('M-4 54Q10 46 24 50', 4.5),
};
const BOCAS: Record<string, string> = {
  cerrada: sonrisa, a: boca('M-28 34Q0 24 28 34Q28 78 0 80Q-28 78 -28 34Z') + forma('M-22 34Q0 27 22 34V41Q0 37 -22 41Z', DIENTES, 2), e: boca('M-36 40Q0 32 36 40Q32 64 0 65Q-32 64 -36 40Z') + forma('M-31 41Q0 34 31 41L29 50Q0 46 -29 50Z', DIENTES, 2),
  o: boca('M0 32C22 32 22 76 0 76C-22 76 -22 32 0 32Z'), u: boca('M0 42C12 42 12 64 0 64C-12 64 -12 42 0 42Z', MEDIO) + `<circle cx="0" cy="53" r="4" fill="${TRAZO}"/>`, m: raya('M-22 53Q-11 49 0 53Q11 49 22 53M-14 62Q0 66 14 62', 4.5),
};
const cabezon = (dentro: string) => forma('M-72 -20C-78 -40 -92 -32 -88 -10C-86 6 -78 14 -70 12ZM72 -20C78 -40 92 -32 88 -10C86 6 78 14 70 12Z', MEDIO, 3.5) + forma('M-76 -18C-76 -122 76 -122 76 -18C76 52 40 96 0 96C-40 96 -76 52 -76 -18Z', CLARO, 3.5) + raya('M0 6Q6 22 -3 24', 3.5) + dentro;
const hombros = forma('M-22 78V112C-60 118 -98 128 -106 166Q0 182 106 166C98 128 60 118 22 112V78Z', MEDIO, 3.5);
const PRENDAS: Record<string, string> = {
  arriba: forma('M-34 -88L-94 -54L-76 0L-52 -12V88H52V-12L76 0L94 -54L34 -88Q0 -62 -34 -88Z', CLARO, 3.5), abajo: forma('M-50 -92H50L60 92H12L0 -18L-12 92H-60Z', CLARO, 3.5) + raya('M-50 -74H50', 3), calzado: [-62, 62].map((x) => `<g transform="translate(${x} 0)">${forma('M-26 -44H20V4Q50 12 50 34V46H-26Z', CLARO, 3.5)}${raya('M-26 32H50M2 -20H20M2 -6H20', 3)}</g>`).join(''),
  cabeza: forma('M-62 30C-66 -70 66 -70 62 30Z', CLARO, 3.5) + forma('M-98 30Q0 8 98 30Q92 54 0 56Q-92 54 -98 30Z', MEDIO, 3.5), complemento: raya('M-40 -14C-44 -100 44 -100 40 -14', 9) + forma('M-66 -18H66L74 72H-74Z', CLARO, 3.5) + raya('M-68 14H68', 3), objeto: `<circle cx="0" cy="0" r="62" fill="${CLARO}" stroke="${TRAZO}" stroke-width="3.500"/><circle cx="0" cy="0" r="46" stroke="${TRAZO}" stroke-width="3"/>` + forma('M0 -34L12 0L0 34L-12 0Z', MEDIO, 3),
};

export const ANCHO = 1920, ALTO = 1080;
/** La plantilla en SVG. «letras»: con los nombres, para verla en Umbra; a Flow va sin ellos, porque los copiaría. */
export function plantilla(l: Lamina, color: string, letras = false): string {
  const cw = ANCHO / l.columnas, ch = ALTO / l.filas;
  const dibujos = l.casillas.map(([id, nombre], n) => {
    const x = (n % l.columnas + 0.5) * cw, y = (Math.floor(n / l.columnas) + 0.5) * ch, clave = `${l.id}-${id}`, q = POSTURAS[clave];
    const [dentro, alto, medio] = q?.medio ? [cuerpo(q), 205, -205] : q ? [cuerpo(q), 352, -150] : l.id === 'gestos' ? [hombros + cabezon(CARAS[clave]), 330, 34] : l.id === 'bocas' ? [cabezon(ojos() + cejas(0) + BOCAS[id]), 250, 0] : [PRENDAS[id], 250, 0];
    const k = Math.min((ch * 0.97) / alto, (cw * 0.97) / (q?.medio ? 190 : q ? (l.id === 'angulos' ? 150 : 205) : 250));
    return `<g transform="translate(${x} ${y}) scale(${k.toFixed(3)}) translate(${q?.x ?? (q?.medio && q.cosa !== 'libro' ? -20 : 0)} ${-medio})">${dentro}</g>${letras ? `<text x="${x - cw / 2 + 18}" y="${y - ch / 2 + 44}" font-family="system-ui, sans-serif" font-size="34" font-weight="700" fill="#fff" stroke="#0008" stroke-width="6" paint-order="stroke">${nombre}</text>` : ''}`;
  }).join('');
  const lineas = [...Array(l.columnas - 1)].map((_, i) => `M${(i + 1) * cw} 0V${ALTO}`).join('') + [...Array(l.filas - 1)].map((_, i) => `M0 ${(i + 1) * ch}H${ANCHO}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}" width="${ANCHO}" height="${ALTO}" fill="none"><rect width="${ANCHO}" height="${ALTO}" fill="${color}"/>${lineas && `<path d="${lineas}" stroke="${tono(color, -0.3)}" stroke-width="4"/>`}${dibujos}</svg>`;
}
/** La descarga en PNG. Se pinta en el navegador. */
export async function enPng(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const i = new Image(); i.src = url; await i.decode();
    const c = document.createElement('canvas'); c.width = ANCHO; c.height = ALTO; c.getContext('2d')!.drawImage(i, 0, 0);
    return await new Promise((bien, mal) => c.toBlob((b) => (b ? bien(b) : mal(new Error('No se pudo preparar la plantilla'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}
