// Terminal de letras: lo dibujado se convierte en caracteres por brillo, en un tubo curvo de fósforo.
import { H, TAU, W, clamp, elige, hash } from './base.js';
import { paso } from './gpu.js';
import { E, R, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
const LETRAS = `float gl(int n,vec2 p){p=floor(p*vec2(5.,6.));if(p.x<0.||p.x>4.||p.y<0.||p.y>4.)return 0.;int b=int(p.x)+int(4.-p.y)*5;return float((n>>b)&1);}
vec3 f(vec2 c,vec3 l){vec2 s=vec2(9.,15.),k=floor(c/s);vec3 a=(im((k+.3)*s)+im((k+.7)*s)+im((k+vec2(.3,.7))*s)+im((k+vec2(.7,.3))*s))*.25;float g=max(a.r,max(a.g,a.b));g=pow(g,.8);int n=0;float z=g+(h1(k)-.5)*.05;if(z>.07)n=4;if(z>.14)n=131072;if(z>.2)n=4+131072;if(z>.28)n=14336;if(z>.36)n=145536;if(z>.45)n=459200;if(z>.54)n=332772;if(z>.63)n=15255086;if(z>.72)n=11512810;if(z>.82)n=15000479;if(z>.92)n=33061407;float m=gl(n,fract(c/s));return a/max(g,.001)*m*(.45+.75*g)+a*.09;}`;
export const K = taller({
  pal: { papel: '#040605', tinta: '#040605', claro: '#e8f6ff', oscuro: '#0a120e', rojo: '#ff5a48', naranja: '#ff9a30', amarillo: '#ffbe3c', verde: '#4dff8c', azul: '#58c8ff', morado: '#a08cff', rosa: '#ff8cc0', marron: '#a86a28', gris: '#7a8c84', piel: '#ffc890', pelo: '#5a4a3a' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: .45, fuente: 'VT323, monospace', titulo: 'VT323, monospace', letra: 'plano', acabado: [LETRAS, paso.brillo(.3, 10, .55), paso.tubo(.55, .09), paso.vineta(.4, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Fondo negro con estrellas o rejilla tenue. */
export const fondo = (o = {}) => { K.forma(R(-W, -H, W * 3, H * 3), 'papel'); if (o.estrellas !== false) for (let i = 0; i < 90; i++) K.forma(E(hash(i) * W, hash(i + 50) * H, 4 + hash(i) * 5), 'gris', { volumen: false, alfa: .3 + .7 * Math.abs(Math.sin(K.t + i)) }); };
/** Bola con luz lateral, para planetas, células o cabezas: bola(x, y, r, 'azul', { manchas: 'verde', giro }). */
export function bola(x, y, r, col, o = {}) { const c = K.c; K.recorta(E(x, y, r), () => { K.forma(E(x, y, r), col, { volumen: false }); if (o.manchas) for (let i = 0; i < 11; i++) { const lo = hash(i) * TAU + K.t * (o.giro ?? .4), la = (hash(i + 5) - .5) * 2.2, z = Math.cos(lo) * Math.cos(la); if (z > -.2) K.forma(E(x + Math.sin(lo) * Math.cos(la) * r, y - Math.sin(la) * r, r * (.12 + hash(i + 2) * .2) * Math.max(.2, z), r * (.1 + hash(i + 3) * .16)), o.manchas, { volumen: false }); } const g = c.createRadialGradient(x - r * .45, y - r * .4, r * .1, x - r * .1, y - r * .1, r * 1.15); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(.35, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.94)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }); }
/** Relieve de terreno en franjas que avanza: relieve(y, 'amarillo', velocidad). */
export const relieve = (y, col = 'amarillo', v = 1) => { for (let i = 0; i < 26; i++) { const f = (i + (K.t * v) % 1) / 26, yy = y + Math.pow(f, 2.2) * (H - y + 80), p = []; for (let j = 0; j <= 60; j++) { const x = (j / 60 - .5) * W * 1.1 / (.25 + f * .75) + W / 2, n = Math.floor(K.t * v) - i; p.push([x, yy - (hash(j * .31 + n * 13) + hash(j + n * 7)) * 46 * f]); } K.linea({ s: [{ p, c: false }] }, { w: 5 + f * 7, color: col, alfa: .25 + f * .75 }); } };
/** Texto de consola nítido, con cursor. Las líneas van saliendo con u. */
export function consola(s, x, y, size, u, o = {}) { if (u <= 0) return; K.nitido(() => { const c = K.c, col = o.color ?? 'amarillo', n = Math.floor(s.length * clamp(u)), tx = s.slice(0, n) + (Math.floor(K.t * 3) % 2 || u < 1 ? '█' : ''); c.save(); c.shadowColor = K.color(col); c.shadowBlur = size * .22; K.texto(tx, x, y, size, { color: col, max: o.max, align: o.align, alto: size * .92, libre: u < 1 }); c.restore(); }); }
/** Marco de línea doble con título. */
export const marco = (x, y, w, h, tit, u = 1, col = 'verde') => K.nitido(() => { K.linea(R(x, y, w, h), { w: 3, color: col, u }); K.linea(R(x + 9, y + 9, w - 18, h - 18), { w: 2, color: col, u }); if (tit && u > .8) { const z = elige(46, 46), a = K.mide(tit, z); K.forma(R(x + 34, y - 20, a + 32, 40), 'papel'); K.texto(tit, x + 50, y + 16, z, { color: col }); } });
/** Barra de carga por bloques. */
export const carga = (x, y, n, v, col = 'verde') => K.nitido(() => { K.texto(`[${'█'.repeat(Math.round(n * clamp(v))).padEnd(n, '·')}] ${Math.round(clamp(v) * 100)}%`, x, y, elige(52, 50), { color: col, libre: true }); });
