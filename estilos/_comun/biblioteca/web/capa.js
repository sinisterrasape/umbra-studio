// La capa que va por encima de la imagen: subtítulos y lo que la persona añade en el editor. La usan el editor y el vídeo final, así salen iguales.
const limpia = (s) => s.normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Pone un subtítulo en su caja. «estilo»: { dx, dy, escala, color, fondo } sobre el aspecto del estilo del vídeo. */
export function ponerSubtitulo(c, s) {
  c.hidden = !s; if (!s) return;
  const claves = (s.destacar ?? []).map(limpia), p = c.firstElementChild, e = s.estilo ?? {}; p.replaceChildren();
  s.texto.split(/(\s+)/).forEach((w) => { const x = document.createElement(claves.includes(limpia(w)) && w.trim() ? 'b' : 'span'); x.textContent = w; p.append(x); });
  c.style.transform = e.dx || e.dy ? `translate(${e.dx ?? 0}px,${e.dy ?? 0}px)` : ''; c.style.color = e.color ?? ''; p.style.fontSize = e.escala && e.escala !== 1 ? `${e.escala * 100}%` : '';
  p.style.background = e.fondo === 'no' ? 'none' : e.fondo ?? ''; p.style.border = e.fondo === 'no' ? 'none' : '';
}

const SVG = 'http://www.w3.org/2000/svg';
function trazo(W, H, d, x, relleno = 'none') {
  const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible';
  for (const [k, v] of Object.entries({ d, fill: relleno, stroke: x.color, 'stroke-width': x.grosor, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v);
  s.append(p); return s;
}
export function flecha({ x, y, x2, y2, grosor }) {
  const a = Math.atan2(y2 - y, x2 - x), l = Math.min(Math.hypot(x2 - x, y2 - y) * .5, grosor * 3.6), q = (g) => `${x2 - l * Math.cos(a + g)} ${y2 - l * Math.sin(a + g)}`;
  return `M${x} ${y}L${x2} ${y2}M${q(.55)}L${x2} ${y2}L${q(-.55)}`;
}
/** Un elemento añadido: texto, flecha, marco (rectángulo o círculo) o imagen. Medidas en píxeles del vídeo (1920×1080 o 1080×1920). */
function elemento(x, W, H, imagen) {
  if (x.tipo === 'flecha') return trazo(W, H, flecha(x), x);
  if (x.tipo === 'marco') {
    const { w, h } = x, a = x.x - w / 2, b = x.y - h / 2;
    return trazo(W, H, x.forma === 'circulo' ? `M${a} ${x.y}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0` : `M${a} ${b}h${w}v${h}h${-w}z`, x);
  }
  const d = document.createElement(x.tipo === 'imagen' ? 'img' : 'div');
  d.style.cssText = `position:absolute;left:${x.x}px;top:${x.y}px;width:${x.w}px;transform:translate(-50%,-50%) rotate(${x.giro ?? 0}deg)`;
  if (x.tipo === 'imagen') { d.src = imagen(x.archivo); d.style.height = `${x.h}px`; d.style.opacity = x.opacidad ?? 1; return d; }
  d.style.textAlign = 'center'; const s = document.createElement('span'); s.textContent = x.texto; d.append(s);
  s.style.cssText = `font:${x.negrita ? 700 : 500} ${x.tam}px/1.2 ${x.fuente ? `"${x.fuente}",` : ''}Inter,"Segoe UI",sans-serif;color:${x.color};white-space:pre-wrap;overflow-wrap:break-word;-webkit-box-decoration-break:clone;box-decoration-break:clone;${x.fondo ? `background:${x.fondo};padding:.08em .38em;border-radius:.2em` : 'text-shadow:0 .04em .14em #000a'}`;
  return d;
}
/** Pinta un instante: { sub, encima: [...] }. Devuelve cuándo están cargadas sus imágenes. */
export function pintarCapa({ sub, encima }, { W, H, imagen }) {
  ponerSubtitulo(document.getElementById('subtitulo'), sub);
  const e = encima.map((x) => elemento(x, W, H, imagen)); document.getElementById('encima').replaceChildren(...e);
  return Promise.all(e.filter((x) => x.decode).map((x) => x.decode()));
}
