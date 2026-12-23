// Efectos y música de cada plano, en un solo sitio: los usa Prueba.tsx para sonar en el vídeo y
// scripts/exportar_tiempos.ts para que scripts/gen_base.py monte la base sin voz de los doblajes (out/bed.wav),
// idéntica a la del máster sin renderizar otra vez el vídeo.
import { FPS, type Tramo } from "./tiempos";

/** Un efecto: archivo de public/, fotograma dentro del plano y volumen (ganancia lineal, como <Audio volume>). */
export type Sonido = { archivo: string; en: number; volumen: number };

/** Música de fondo: suena una vez desde el principio, con entrada y salida en fotogramas. */
export const MUSICA = { archivo: "audio/sfx/musica.wav", volumen: 0.16, entrada: 20, salida: 25 };
export const volumenMusica = (f: number, total: number) => MUSICA.volumen * Math.min(f / MUSICA.entrada, 1) * Math.min((total - f) / MUSICA.salida, 1);

/** «Pop» por etiqueta, «ding» en rótulos, tarjetas y gráficos (salvo la fuente), y golpe al entrar en rayos X. */
export function sonidosDe(tramo: Tramo, anterior?: Tramo): Sonido[] {
  const b = tramo.beat;
  const f = (s: number) => Math.round(s * FPS);
  const out: Sonido[] = [];
  b.etiquetas?.forEach((e) => out.push({ archivo: "audio/sfx/pop.wav", en: f(e.en), volumen: 0.55 }));
  if (b.rotulo) out.push({ archivo: "audio/sfx/ding.wav", en: f(b.rotulo.en), volumen: 0.45 });
  if (b.tarjeta) out.push({ archivo: "audio/sfx/ding.wav", en: f(b.tarjeta.en), volumen: 0.35 });
  b.graficos?.forEach((g) => { if (g.tipo !== "fuente") out.push({ archivo: "audio/sfx/ding.wav", en: f(g.en), volumen: 0.3 }); });
  if (b.imagenReal) out.push({ archivo: "audio/sfx/ding.wav", en: f(b.imagenReal.en), volumen: 0.4 });
  // sellos: golpe seco (más fuerte en los gigantes); cotas, corchetes y lupa: pop suave
  b.sellos?.forEach((x) => out.push({ archivo: x.tipo === "neon" ? "audio/sfx/ding.wav" : "audio/sfx/golpe.wav", en: f(x.en), volumen: x.tipo === "gigante" ? 0.75 : 0.6 }));
  b.medidas?.forEach((x) => out.push({ archivo: "audio/sfx/pop.wav", en: f(x.en), volumen: 0.4 }));
  b.enfoques?.forEach((x) => out.push({ archivo: "audio/sfx/pop.wav", en: f(x.en), volumen: 0.4 }));
  if (b.lupa) out.push({ archivo: "audio/sfx/pop.wav", en: f(b.lupa.en), volumen: 0.45 });
  // las tomas que viajan llevan un «whoosh» suave (como los empujes de cámara de la referencia)
  b.camara.tomas?.forEach((x) => { if (x.en > 0.1 && !x.corte) out.push({ archivo: "audio/sfx/whoosh.wav", en: f(x.en), volumen: 0.22 }); });
  if (b.rayosX && !anterior?.beat.rayosX) out.push({ archivo: "audio/sfx/rayos.wav", en: 0, volumen: 0.6 });
  return out;
}
