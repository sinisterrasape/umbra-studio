// La figura de un personaje sobre un lienzo suelto, sin estilo ni página de vídeo: la enseña Casting y con ella se corrige la IA.
import { POSES, anda, anima, corre, enGuardia, mezclaPostura, postura } from './cuerpo.js';
import { personaje } from './personaje.js';

const TINTA = '#2a2433', respira = (t) => postura({ aI: 11 + Math.sin(t * 2), aD: 11 + Math.sin(t * 2), cI: 14, cD: 14, sI: 6, sD: 6, inclina: Math.sin(t * 2) * .7 });
/** Lo que se le puede pedir en Casting: [id, nombre]. */
export const MOVIMIENTOS = [['quieto', 'Quieto'], ['anda', 'Andar'], ['corre', 'Correr'], ['salta', 'Saltar'], ['celebra', 'Celebrar']];
const MUEVE = { quieto: respira, anda: (t) => anda(t * .9), corre: (t) => corre(t * 1.5), guardia: enGuardia, saluda: (t) => postura({ ...respira(t), bD: 20, aD: 128, cD: 38 + Math.sin(t * 6) * 16 }), celebra: (t) => mezclaPostura(POSES.gana, POSES.orgulloso, .08 + .08 * Math.sin(t * 5)),
  salta: (t) => anima(t % 2.2, [[0, 'quieto'], [.5, 'agachado', .3], [.95, 'salto', .3], [1.5, 'agachado', .35], [2, 'quieto', .4]]) };
const VISTA = { frente: 0, tres: 38, perfil: 82, espalda: 180 };

/** figura(lienzo, rasgos) → pinta({ vista, gesto, mueve, busto, t }). El lienzo queda transparente. */
export function figura(lienzo, rasgos, o = {}) {
  const c = lienzo.getContext('2d'), K = { c, k: 1, t: 0, color: (x) => (x[0] === '#' ? x : { tinta: TINTA }[x] ?? TINTA), dibujaEn: (_, f) => f(), forma: () => {} };
  K.linea = (tr, q = {}) => { c.save(); c.globalAlpha *= q.alfa ?? 1; c.strokeStyle = K.color(q.color ?? 'tinta'); c.lineWidth = q.w ?? 3; c.lineCap = q.punta ?? 'round'; c.lineJoin = 'round'; for (const s of tr.s) { c.beginPath(); s.p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (s.c) c.closePath(); c.stroke(); } c.restore(); };
  const p = personaje(K, { ...rasgos, talla: 1 }, { sombra: '#3a2a60', fuerza: .3, volumen: .01, ...o });
  return ({ vista = 'frente', gesto = 'normal', mueve = 'quieto', busto = false, t = 0 } = {}) => {
    const { width: w, height: h } = lienzo, r = p.rasgos, alto = 1 + .139 * (r.cabeza - 1) + .49 * (r.pierna - 1) + (['mono', 'cresta', 'pinchos', 'coleta'].includes(r.peinado) || 'sombrero' in r.extras || r.orejas !== 'persona' ? .07 * r.cabeza : 0) + (r.orejas === 'largas' ? .06 * r.cabeza : 0), R = .066 * r.cabeza;
    K.t = t; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    const a = busto ? Math.min(w, h) / (R * 3.9) : Math.min(h * .93 / (alto + (mueve === 'salta' ? .26 : mueve === 'celebra' ? .08 : 0)), w / .72), y = busto ? h * .56 + a * (.861 + .49 * (r.pierna - 1) + R * .9) : h * .97;
    p.pinta((s) => ({ x: w / 2, y, alto: a, g: VISTA[vista] ?? 0, pose: (MUEVE[mueve] ?? respira)(s), cara: gesto }), { t });
  };
}
