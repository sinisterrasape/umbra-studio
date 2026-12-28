// La cabecera de las páginas que dibujan el vídeo: fuentes, tamaño del lienzo y sitio de los subtítulos.
import fs from 'node:fs';

const NOMBRE = { b612: 'B612', 'b612-mono': 'B612 Mono', 'ibm-plex-sans': 'IBM Plex Sans', 'ibm-plex-mono': 'IBM Plex Mono', 'press-start-2p': 'Press Start 2P', vt323: 'VT323', 'im-fell-english': 'IM Fell English' };
const familia = (n) => NOMBRE[n] ?? n.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join(' ');
export const medidas = (formato) => (formato === 'vertical' ? { V: true, W: 1080, H: 1920 } : { V: false, W: 1920, H: 1080 });

/** «web»: dirección desde la que se sirven las fuentes y estilo.css; «carpeta»: dónde están las fuentes en el disco. */
export function cabeza(formato, carpeta, web = '/web') {
  const { V, W, H } = medidas(formato);
  const caras = fs.readdirSync(carpeta).map((f) => /^(.+)-(latin|latin-ext)-(\d+)-normal\.woff2$/.exec(f)).filter(Boolean)
    .map((m) => `@font-face{font-family:"${familia(m[1])}";font-weight:${m[3]};src:url(${web}/fuentes/${m[0]});${m[2] === 'latin-ext' ? 'unicode-range:U+0100-02BA,U+1E00-1EFF,U+20A0-20AB' : 'unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215'}}`).join('\n');
  return `<!doctype html><meta charset="utf-8"><style>${caras}
*{margin:0;box-sizing:border-box} body{width:${W}px;height:${H}px;overflow:hidden;background:#000} canvas{position:absolute;inset:0;width:${W}px;height:${H}px}
#encima{position:absolute;inset:0;z-index:8}
#subtitulo{position:absolute;z-index:9;display:flex;justify-content:center;align-items:center;text-align:center;left:${V ? 60 : 260}px;width:${V ? 960 : 1400}px;top:${V ? 1380 : 920}px;height:${V ? 200 : 120}px;font:600 ${V ? 54 : 42}px/1.25 Inter,"Segoe UI",sans-serif}
#subtitulo p{text-wrap:balance} #subtitulo[hidden]{display:none} #subtitulo b{font-weight:inherit}</style><link rel="stylesheet" href="${web}/estilo.css">`;
}
/** Página transparente solo con la capa de subtítulos y elementos añadidos. */
export const paginaCapa = (formato, carpeta, web) => `${cabeza(formato, carpeta, web)}<style>html,body{background:transparent!important}</style><div id="encima"></div><div id="subtitulo" hidden><p dir="auto"></p></div>`;
