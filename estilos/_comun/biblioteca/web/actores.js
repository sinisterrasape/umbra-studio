// Personajes de Casting «tal cual»: sus poses recortadas, con la luz del estilo. Las poses están en material/ como «nika/poses-saluda».
import { MATERIAL, clamp, eo, imagen } from './base.js';

/** La pose que mide lo mismo que el personaje de pie en cada lámina: así no crece ni encoge al cambiar de una a otra. */
const DE_PIE = { angulos: ['frente', 'tres', 'espalda', 'lado'], poses: ['explica', 'duda', 'senala', 'camina'], accion: ['arriba', 'carga'] };
/**
 * actor(K, 'nika', luz) → { poses, pon, hoja }.
 * luz: { tinte: '#hex' (multiplica), sombra: '#hex' (lado oscuro), lado: 1 | -1 (de dónde viene la luz), contra: '#hex' (filo de luz), gris: 0–1, borde: ['#hex', grosor] }.
 */
export function actor(K, nombre, luz = {}) {
  const poses = Object.keys(MATERIAL).filter((k) => k.startsWith(`${nombre}/`)).map((k) => k.slice(nombre.length + 1)), hechas = new Map();
  if (!poses.length) throw new Error(`No hay poses de «${nombre}» en material/`);
  const ficha = (p) => { const m = MATERIAL[`${nombre}/${p}`]; if (!m) throw new Error(`«${nombre}» no tiene la pose «${p}». Tiene: ${poses.join(', ')}`); return m; };
  /** Alto en píxeles del personaje de pie (o de la propia imagen, si es un busto). */
  const talla = (p) => { const l = p.split('-')[0], q = (DE_PIE[l] ?? []).map((x) => `${l}-${x}`).find((x) => poses.includes(x)); return ficha(q ?? p).h; };
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  /** La pose ya iluminada, con el punto en que se apoya. Null mientras se carga. */
  function hoja(p) {
    let r = hechas.get(p); if (r) return r; ficha(p); const im = imagen(`${nombre}/${p}`); if (!im) return null;
    const m = luz.borde ? Math.ceil(luz.borde[1]) + 2 : 0, w = im.width + m * 2, h = im.height + m * 2, [c, g] = lienzo(w, h), lado = luz.lado ?? 1;
    if (luz.gris) g.filter = `grayscale(${luz.gris})`; g.drawImage(im, m, m); g.filter = 'none';
    const tinta = (modo, fn) => { const [d, q] = lienzo(w, h); fn(q); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, m, m); g.globalCompositeOperation = modo; g.drawImage(d, 0, 0); g.globalCompositeOperation = 'source-over'; };
    if (luz.tinte) tinta('multiply', (q) => { q.fillStyle = luz.tinte; q.fillRect(0, 0, w, h); });
    if (luz.sombra) tinta('multiply', (q) => { const d = q.createLinearGradient(lado > 0 ? w : 0, 0, lado > 0 ? 0 : w, h * .5); d.addColorStop(0, '#fff'); d.addColorStop(.5, '#fff'); d.addColorStop(.62, luz.sombra); d.addColorStop(1, luz.sombra); q.fillStyle = d; q.fillRect(0, 0, w, h); });
    // Filo: lo que asoma del personaje por el lado de la luz cuando se corre un poco.
    if (luz.contra) tinta('screen', (q) => { q.fillStyle = luz.contra; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'destination-out'; q.filter = 'blur(1.5px)'; q.drawImage(im, m - lado * 9, m + 3); });
    if (luz.borde) { const [d, q] = lienzo(w, h), [col, gr] = luz.borde; for (let i = 0; i < 32; i++) q.drawImage(im, m + Math.cos(i * .19635) * gr, m + Math.sin(i * .19635) * gr); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-over'; g.drawImage(d, 0, 0); }
    // Se apoya en el centro de lo que toca el suelo.
    const y0 = Math.floor(im.height * .86), px = (() => { const [, q] = lienzo(im.width, im.height); q.drawImage(im, 0, 0); return q.getImageData(0, y0, im.width, im.height - y0).data; })(); let s = 0, n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 120) { s += ((i - 3) / 4) % im.width; n++; }
    r = { c, w, h, pie: m + (n ? s / n : im.width / 2), base: h - m, talla: talla(p) }; hechas.set(p, r); return r;
  }
  /**
   * pon('poses-corre', x, y, alto, { espejo, giro (grados), alfa, respira: false, entra: segundos desde que aparece, paso: 0…∞ (bota al andar o correr) }).
   * (x, y) = pies, o el borde de abajo de un busto; «alto» = lo que mide de pie, sea cual sea la postura (en un busto, el alto de la imagen).
   */
  function pon(p, x, y, alto, o = {}) {
    const f = hoja(p); if (!f || (o.alfa ?? 1) <= 0) return; const g = K.c, t = K.t, e = alto / f.talla, r = o.respira === false ? 0 : Math.sin(t * 2.3) * .006, q = o.entra === undefined ? 0 : 1 - eo(clamp(o.entra / .22)), b = o.paso === undefined ? 0 : Math.abs(Math.sin(o.paso * Math.PI));
    g.save(); g.globalAlpha *= o.alfa ?? 1; g.translate(x, y - b * alto * .035); g.rotate(((o.giro ?? 0) + (o.paso === undefined ? Math.sin(t * 1.1) * .25 : Math.sin(o.paso * Math.PI) * 1.6)) * Math.PI / 180);
    g.scale(e * (o.espejo ? -1 : 1) * (1 + q * .07 - r * .5), e * (1 - q * .09 + r)); g.imageSmoothingQuality = 'high'; g.drawImage(f.c, -f.pie, -f.base); g.restore();
  }
  /** Andar con dos posturas: la zancada y el paso. «paso» sube 1 en cada pisada. */
  const anda = (x, y, alto, paso, o = {}) => pon(poses.includes('angulos-lado') && paso % 1 > .62 ? 'angulos-lado' : 'poses-camina', x, y, alto, { ...o, paso });
  /** En una maqueta 3D: un recorte de pie que mira a la cámara. enMaqueta(M, pose, x, y, z, alto, { espejo, sube, gz, luz }). */
  function enMaqueta(M, p, x, y, z, alto, o = {}) {
    const f = hoja(p), e = alto / talla(p), m = ficha(p), w = (f?.w ?? m.w) * e, h = (f?.h ?? m.h) * e;
    M.lamina(`${nombre}-${p}${o.espejo ? '-e' : ''}`, x, y + (o.sube ?? 0) * alto, z, w, h, (a, b) => { if (!f) return; const g = K.c; g.imageSmoothingQuality = 'high'; if (o.espejo) { g.translate(a, 0); g.scale(-1, 1); } g.drawImage(f.c, 0, 0, a, b); }, { px: Math.min(1400, f?.w ?? m.w), mira: true, luz: true, recorte: true, gz: o.gz, clave: f ? 1 : 0, ...o.lamina });
  }
  return { poses, hoja, pon, anda, enMaqueta };
}
