// Lo que se puede elegir en un personaje. Lo usan el servidor y la web, así que aquí no se importa nada.
type Lista = readonly (readonly [string, string])[];
/** Un grupo de opciones por cada rasgo que Umbra sabe dibujar. Lo demás se cuenta con palabras en «rasgos» y «siempre». */
export const PARTES = {
  caracter: [['curioso', 'Curiosidad'], ['alegre', 'Alegría'], ['serio', 'Seriedad'], ['miedoso', 'Miedo a todo']],
  complexion: [['delgada', 'Delgada'], ['normal', 'Normal'], ['atletica', 'Atlética, con músculo'], ['musculosa', 'Muy musculosa'], ['ancha', 'Ancha, con tripa']],
  silueta: [['recta', 'Recta'], ['curvas', 'Con curvas'], ['hombros', 'Hombros anchos']],
  pecho: [['liso', 'Liso'], ['busto', 'Con busto']],
  facciones: [['suaves', 'Suaves'], ['marcadas', 'Marcadas']],
  proporcion: [['real', 'Real'], ['dibujos', 'De dibujos'], ['cabezon', 'Cabeza grande']],
  estatura: [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']],
  peinado: [['melena', 'Melena'], ['corto', 'Corto'], ['pinchos', 'De punta'], ['coleta', 'Coleta'], ['coletas', 'Dos coletas'], ['trenza', 'Trenza'], ['mono', 'Moño'], ['rizos', 'Rizos'], ['cresta', 'Cresta'], ['rapado', 'Rapado'], ['calvo', 'Sin pelo']],
  barba: [['nada', 'Sin barba'], ['bigote', 'Bigote'], ['barba', 'Barba']],
  orejas: [['persona', 'De persona'], ['puntiagudas', 'Animal: puntiagudas'], ['redondas', 'Animal: redondas'], ['largas', 'Animal: largas']],
  arriba: [['camiseta', 'Camiseta'], ['larga', 'Manga larga'], ['chaqueta', 'Chaqueta'], ['tirantes', 'Tirantes'], ['top', 'Top corto'], ['vestido', 'Vestido'], ['nada', 'Nada']],
  abajo: [['pantalon', 'Pantalón largo'], ['short', 'Pantalón corto'], ['mallas', 'Mallas'], ['falda', 'Falda'], ['larga', 'Falda larga']],
  calzado: [['zapatillas', 'Zapatos o zapatillas'], ['botas', 'Botas'], ['descalzo', 'Descalzo']],
  manos: [['nada', 'Libres'], ['vendas', 'Con vendas'], ['guantes', 'Con guantes']],
} as const satisfies Record<string, Lista>;
export type Parte = keyof typeof PARTES;
export const NOMBRES_PARTE: Record<Parte, string> = { caracter: 'Carácter', complexion: 'Cuerpo', silueta: 'Silueta', pecho: 'Pecho', facciones: 'Facciones', proporcion: 'Proporciones', estatura: 'Estatura', peinado: 'Pelo', barba: 'Barba', orejas: 'Orejas', arriba: 'Arriba', abajo: 'Abajo', calzado: 'Pies', manos: 'Manos' };
/** Se pueden llevar varios, cada uno con su color. */
export const COMPLEMENTOS = [['gafas', 'Gafas'], ['parche', 'Parche'], ['sombrero', 'Sombrero'], ['gorra', 'Gorra'], ['cinta', 'Cinta en la frente'], ['pendientes', 'Pendientes'], ['collar', 'Collar'], ['bufanda', 'Bufanda'], ['capa', 'Capa'], ['mochila', 'Mochila'], ['bolso', 'Bolso'], ['cinturon', 'Cinturón'], ['cicatriz', 'Cicatriz'], ['pecas', 'Pecas']] as const;
export type Complemento = (typeof COMPLEMENTOS)[number][0];
export const COLORES = [['piel', 'Piel o pelaje'], ['pelo', 'Pelo'], ['ojos', 'Ojos'], ['ropa', 'Parte de arriba'], ['pantalon', 'Parte de abajo'], ['zapatos', 'Calzado'], ['manos', 'Vendas o guantes'], ['acento', 'Detalles']] as const;
export const GESTOS = [['normal', 'Normal'], ['alegre', 'Alegre'], ['serio', 'Serio'], ['sorpresa', 'Sorpresa']] as const;
export type Color = (typeof COLORES)[number][0];
export type Gesto = (typeof GESTOS)[number][0];
type Partes = { [K in Parte]: (typeof PARTES)[K][number][0] };
/** La ficha maestra. «siempre»: lo que no puede perder en ningún estilo. */
export interface Ficha extends Partes { nombre: string; oficio: string; complementos: Partial<Record<Complemento, string>>; colores: Record<Color, string>; rasgos: string; siempre: string }

const COLOR = /^#[0-9a-f]{6}$/i, POR_DEFECTO: Partes = { caracter: 'curioso', complexion: 'normal', silueta: 'recta', pecho: 'liso', facciones: 'suaves', proporcion: 'real', estatura: 'media', peinado: 'corto', barba: 'nada', orejas: 'persona', arriba: 'larga', abajo: 'pantalon', calzado: 'zapatillas', manos: 'nada' };
/** Pone lo que falte y traduce las fichas de antes, que tenían un solo complemento y las orejas entre los peinados. No comprueba lo que ya viene. */
export function alDia(x: Record<string, unknown>): Record<string, unknown> {
  const o = { ...x }, c = (o.colores && typeof o.colores === 'object' ? { ...o.colores } : {}) as Record<string, unknown>;
  if (o.peinado === 'orejas') Object.assign(o, { peinado: 'calvo', orejas: 'puntiagudas' });
  if (typeof o.complemento === 'string' && !o.complementos) o.complementos = o.complemento === 'nada' ? {} : { [o.complemento]: c.acento };
  delete o.complemento;
  c.zapatos ??= typeof c.pantalon === 'string' && COLOR.test(c.pantalon) ? tono(c.pantalon, -0.45) : '#4a3a34'; c.manos ??= '#efe9dc'; c.ojos ??= '#4a3428';
  return { ...POR_DEFECTO, ...o, complementos: o.complementos ?? {}, colores: c };
}

/** La ficha en los rasgos que entiende el dibujo de los vídeos (estilos/_comun/biblioteca/web/personaje.js). */
export function rasgosDe(f: Ficha) {
  const cuerpo = { delgada: { musculo: 0.8 }, normal: { musculo: 0.94 }, atletica: { musculo: 1.06, marcado: 1, hombros: 1.03 }, musculosa: { musculo: 1.15, marcado: 2, hombros: 1.08 }, ancha: { musculo: 1.14, tripa: 1 } }[f.complexion] as { musculo: number; marcado?: number; hombros?: number; tripa?: number };
  const forma = { recta: [1, 1], curvas: [0.97, 1.06], hombros: [1.06, 0.98] }[f.silueta], nino = f.proporcion === 'cabezon', c = f.colores;
  return {
    piel: c.piel, pelo: c.pelo, ropa: c.ropa, pantalon: c.pantalon, zapatos: c.zapatos, venda: c.manos, cinta: c.acento, ojos: c.ojos,
    marcado: 0, tripa: 0, ...cuerpo, hombros: +((cuerpo.hombros ?? 1) * forma[0]).toFixed(2), caderas: forma[1], busto: nino || f.pecho === 'liso' ? 0 : 1, rostro: f.facciones === 'marcadas' ? 'marcado' : 'suave',
    cabeza: { real: 1, dibujos: 1.4, cabezon: 2.1 }[f.proporcion], pierna: { real: 1, dibujos: 0.95, cabezon: 0.8 }[f.proporcion], talla: { baja: 0.86, media: 1, alta: 1.12 }[f.estatura],
    peinado: f.peinado, barba: f.barba, orejas: f.orejas, arriba: f.arriba, abajo: f.abajo, calzado: f.calzado, manos: f.manos, extras: { ...f.complementos },
  };
}
const nombre = (xs: Lista, id: string) => xs.find(([x]) => x === id)?.[1].toLowerCase() ?? id;
/** Todo lo que se ve en el personaje, con palabras y colores, para una IA. */
export function enPalabras(f: Ficha): string {
  const c = f.colores, de = (k: Parte) => nombre(PARTES[k], f[k]), animal = f.orejas !== 'persona';
  return [
    `Cuerpo: ${de('complexion')}; silueta ${de('silueta')}; pecho ${de('pecho')}; facciones ${de('facciones')}; proporciones: ${de('proporcion')}; estatura ${de('estatura')}; ${animal ? 'pelaje' : 'piel'} ${c.piel}; ojos ${c.ojos}.`,
    `Pelo: ${de('peinado')}${f.peinado === 'calvo' ? '' : ` ${c.pelo}`}${f.barba === 'nada' ? '' : `; ${de('barba')}`}${animal ? `; orejas de ${de('orejas')}, con hocico y cola` : ''}.`,
    `Ropa: ${f.arriba === 'vestido' ? `vestido ${c.ropa}` : `arriba, ${de('arriba')}${f.arriba === 'nada' ? '' : ` ${c.ropa}`}; abajo, ${de('abajo')} ${c.pantalon}`}; pies: ${de('calzado')}${f.calzado === 'descalzo' ? '' : ` ${c.zapatos}`}; manos: ${de('manos')}${f.manos === 'nada' ? '' : ` ${c.manos}`}.`,
    `Complementos: ${Object.entries(f.complementos).map(([k, v]) => `${nombre(COMPLEMENTOS, k)} ${v}`).join(', ') || 'ninguno'}.`,
  ].join('\n');
}
/** Oscurece (k negativo) o aclara un color #rrggbb. */
export const tono = (c: string, k: number) => `#${[1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + ((k < 0 ? 0 : 255) - v) * Math.abs(k)).toString(16).padStart(2, '0'); }).join('')}`;
