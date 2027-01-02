// El boceto de un personaje, dibujado al momento con su ficha y sin gastar IA. Vale hasta que la IA hace el suyo.
// Devuelve SVG: solo entran colores #rrggbb y opciones de listas cerradas, nunca lo que escribe la persona.
import { tono, type Ficha, type Gesto } from '../../../server/src/casting/rasgos';

export type Vista = 'frente' | 'perfil' | 'espalda';
type P = [number, number];
const TRAZO = '#2a2433', W = 3.2;
/** Hombro y codo de cada brazo, y las dos piernas, en grados desde abajo. */
const POSES = { parado: [[14, 8], [-14, -8], 5, -5], saluda: [[14, 8], [-140, -165], 5, -5], celebra: [[150, 165], [-150, -165], 12, -12] } as const;
const hasta = ([x, y]: P, largo: number, g: number): P => [x - Math.sin((g * Math.PI) / 180) * largo, y + Math.cos((g * Math.PI) / 180) * largo];
const sombra = (c: string) => tono(c, -0.24);

export function boceto({ colores: c, peinado, complemento }: Pick<Ficha, 'colores' | 'peinado' | 'complemento'>, { vista = 'frente', gesto = 'normal', pose = 'parado', busto = false }: { vista?: Vista; gesto?: Gesto; pose?: keyof typeof POSES; busto?: boolean } = {}): string {
  const [izq, der, pi, pd] = POSES[pose], giro = vista === 'perfil' ? 13 : 0, atras = vista === 'espalda', animal = peinado === 'orejas', pelo = animal ? c.piel : c.pelo;
  const mancha = (d: string, color: string) => `<path d="${d}" fill="${color}" stroke="${TRAZO}" stroke-width="${W}" stroke-linejoin="round"/>`;
  const barra = (a: P, b: P, r: number, color: string) => [[r * 2 + W * 2, TRAZO], [r * 2, color]].map(([w, k]) => `<path d="M${a}L${b}" stroke="${k}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
  const brazo = (x: number, [h, k]: readonly [number, number]) => { const a: P = [x, 133], b = hasta(a, 27, h), m = hasta(b, 25, k); return barra(b, m, 7.5, c.ropa) + barra(a, b, 8.5, c.ropa) + `<circle cx="${m[0]}" cy="${m[1]}" r="8.5" fill="${c.piel}" stroke="${TRAZO}" stroke-width="${W}"/>`; };
  const pierna = (x: number, h: number) => { const a: P = [x, 188], b = hasta(a, 34, h), p = hasta(b, 34, h); return barra(a, b, 11, c.pantalon) + barra(b, p, 10, c.pantalon) + barra([p[0] - 2, p[1] + 4], [p[0] + (giro || h < 0 ? 9 : -9), p[1] + 5], 7, tono(c.pantalon, -0.45)); };
  let s = '';
  if (animal) s += mancha('M124 186C160 190 156 140 184 130C196 172 180 214 128 202Z', pelo);
  if (peinado === 'melena') s += mancha('M48 70C44 8 156 8 152 70C154 96 156 112 146 124C120 130 80 130 54 124C44 112 46 96 48 70Z', pelo);
  s += pierna(88, pi) + pierna(112, pd) + brazo(76, izq) + mancha('M76 122Q100 114 124 122Q132 156 132 192Q100 202 68 192Q68 156 76 122Z', c.ropa);
  s += `<path d="M116 126Q126 158 126 194L132 192Q132 156 124 122Z" fill="${sombra(c.ropa)}"/>`;
  if (!atras) s += `<path d="M100 130V194" stroke="${TRAZO}" stroke-width="1.8" opacity=".7"/>`;
  if (complemento === 'bolso') s += `<path d="M78 126L126 176" stroke="${c.acento}" stroke-width="6"/>` + mancha('M112 164H138V188H112Z', c.acento);
  s += brazo(124, der);
  if (animal) s += mancha('M62 56L58 12L90 36Z', pelo) + mancha('M138 56L142 12L110 36Z', pelo);
  s += mancha('M58 70C58 34 142 34 142 70C142 100 122 116 100 116C78 116 58 100 58 70Z', c.piel);
  const t = (x: number) => x + giro;
  if (!atras) {
    if (animal) s += `<path d="M${t(70)} 92Q${t(100)} 74 ${t(130)} 92Q${t(122)} 114 ${t(100)} 115Q${t(78)} 114 ${t(70)} 92Z" fill="${tono(c.piel, 0.75)}"/><ellipse cx="${t(100)}" cy="88" rx="5" ry="3.600" fill="${TRAZO}"/>`;
    for (const k of [-1, 1]) {
      const x = t(100 + k * (giro ? 16 : 19)), rx = giro && k > 0 ? 4.2 : 6, ry = gesto === 'sorpresa' ? 9.6 : 8, ceja = gesto === 'serio' ? k * 4 : 0, sube = gesto === 'sorpresa' ? -5 : 0;
      s += gesto === 'alegre' ? `<path d="M${x - 8} 79Q${x} 67 ${x + 8} 79" stroke="${TRAZO}" stroke-width="4" stroke-linecap="round"/>`
        : `<ellipse cx="${x}" cy="76" rx="${rx + 1.5}" ry="${ry + 1}" fill="#fff"/><ellipse cx="${x}" cy="77" rx="${rx}" ry="${ry}" fill="${TRAZO}"/><circle cx="${x - 2.5}" cy="72" r="2.400" fill="#fff"/>`;
      s += `<path d="M${x - 8} ${61 - ceja + sube}L${x + 8} ${61 + ceja + sube}" stroke="${TRAZO}" stroke-width="3" stroke-linecap="round"/>`;
      if (complemento === 'gafas') s += `<circle cx="${x}" cy="76" r="14" stroke="${c.acento}" stroke-width="3.500"/>`;
    }
    if (complemento === 'gafas') s += `<path d="M${t(96)} 76h8" stroke="${c.acento}" stroke-width="3.500"/>`;
    s += gesto === 'sorpresa' ? `<ellipse cx="${t(100)}" cy="101" rx="5" ry="6" fill="${TRAZO}"/>` : `<path d="M${t(92)} 99Q${t(100)} ${{ alegre: 110, serio: 96, normal: 104 }[gesto]} ${t(108)} 99" stroke="${TRAZO}" stroke-width="3.200" stroke-linecap="round"${gesto === 'alegre' ? ' fill="#b5304a"' : ''}/>`;
  }
  if (peinado === 'melena') s += mancha(atras ? 'M52 70C50 14 150 14 148 70L146 116Q100 126 54 116Z' : 'M54 82C50 20 150 16 146 82Q140 60 126 52Q112 66 92 54Q78 64 64 58Q58 66 54 82Z', pelo);
  if (peinado === 'corto' || peinado === 'pinchos') s += atras ? mancha('M58 76C50 18 150 18 142 76Q130 100 100 100Q70 100 58 76Z', pelo) : peinado === 'corto' ? mancha('M57 76C50 18 150 18 143 76Q140 58 128 50Q100 44 72 50Q60 58 57 76Z', pelo) : '';
  if (peinado === 'pinchos') s += mancha('M54 76L44 44L62 46L62 16L84 32L102 6L116 30L140 16L138 44L156 48L146 76L128 52L108 62L90 50L70 62Z', pelo);
  if (complemento === 'sombrero') s += mancha('M66 46L72 10Q100 2 128 10L134 46Z', c.acento) + mancha('M36 44Q100 32 164 44Q162 56 100 58Q38 56 36 44Z', c.acento);
  else if (!atras) s += '<path d="M78 34Q94 24 112 28" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>';
  if (complemento === 'bufanda') s += mancha('M70 114Q100 128 130 114Q136 128 126 132Q100 142 74 132Q64 128 70 114Z', c.acento) + (atras ? '' : mancha('M76 130L92 134Q92 154 84 172L66 166Q76 148 76 130Z', c.acento));
  return `<svg viewBox="${busto ? '34 0 132 132' : '10 0 190 275'}" fill="none" aria-hidden="true">${s}</svg>`;
}

// ---- Uno al azar, con partes que combinan
const uno = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
/** Nombres que valen para cualquiera y oficios que no dicen si es hombre o mujer. */
const NOMBRES = ['Luma', 'Nilo', 'Ariel', 'Noa', 'Brisa', 'Cometa', 'Tango', 'Kai', 'Duna', 'Rumbo', 'Menta', 'Zafi'];
const OFICIOS = ['Vigía del faro', 'Detective de cosas perdidas', 'Astronauta de barrio', 'Periodista sin suerte', 'Piloto de globos', 'Guía de montaña', 'Artista de circo', 'Cazatormentas'];
const PIELES = ['#f6d3b3', '#e8b48a', '#c98a5e', '#8d5a3a', '#5f3b28'], PELAJES = ['#ee8136', '#a9aeb8', '#d9b48a', '#6b4a3a', '#f0e6d6'], PELOS = ['#2b2230', '#5a3524', '#b5532a', '#e6c25a', '#2f6f8f', '#d8d4cf'];
const TRAJES: [string, string, string][] = [['#e9a23b', '#33507e', '#d8342f'], ['#2f7d6b', '#4b3a33', '#f0c419'], ['#3566b8', '#2b2f45', '#ff8a3d'], ['#8a4fc0', '#3a2f55', '#ffd23e'], ['#d95f6a', '#3c4a5a', '#2a9d8f'], ['#f2f0ea', '#5a6b4a', '#2a7fd0']];
export function alAzar(): Ficha {
  const peinado = uno(['melena', 'corto', 'pinchos', 'orejas'] as const), [ropa, pantalon, acento] = uno(TRAJES);
  return { nombre: uno(NOMBRES), oficio: uno(OFICIOS), peinado, complemento: uno(['bufanda', 'gafas', 'bolso', 'sombrero', 'nada'] as const), caracter: uno(['curioso', 'alegre', 'serio', 'miedoso'] as const), colores: { piel: uno(peinado === 'orejas' ? PELAJES : PIELES), pelo: uno(PELOS), ropa, pantalon, acento }, rasgos: '', siempre: '' };
}
export const PROPUESTAS = { piel: [...PIELES, ...PELAJES.slice(0, 2)], pelo: PELOS, ropa: TRAJES.map((t) => t[0]), pantalon: TRAJES.map((t) => t[1]), acento: TRAJES.map((t) => t[2]) };
export const FICHA_NUEVA: Ficha = { nombre: '', oficio: '', peinado: 'corto', complemento: 'nada', caracter: 'curioso', colores: { piel: PIELES[1], pelo: PELOS[1], ropa: TRAJES[0][0], pantalon: TRAJES[0][1], acento: TRAJES[0][2] }, rasgos: '', siempre: '' };
