// Bucle de vídeo: bucle.mp4 (1920×1080, 30 fps, H.264, UN solo fotograma clave al inicio) + miniatura.jpg (1280×720).
// - Imagen: zoom lento de ida y vuelta (3 %, coseno) en 5 s: el último fotograma empalma con el primero.
// - Clip: «listo» = tal cual (ya está en bucle); «fundir» = el último segundo se funde sobre el inicio.
// Al tener un único GOP por bucle, el montaje puede repetirlo miles de veces sin recodificar (-c copy).
import fs from 'node:fs';
import { VIDEO, ffmpeg, duracion, medio, opciones, paso } from './comun.mjs';

const { ancho, alto, fps, bucleImagen } = VIDEO;
const ZOOM = 0.03;
const cubrir = (w, h) => `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},setsar=1`;
const codificar = (frames) => ['-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(fps),
  '-g', String(frames), '-keyint_min', String(frames), '-sc_threshold', '0', '-x264-params', 'open-gop=0', '-an', '-frames:v', String(frames), '-movflags', '+faststart'];

const m = medio();
const o = opciones();
let frames;
if (m.tipo === 'imagen') {
  frames = bucleImagen * fps;
  paso(`Imagen → bucle de ${bucleImagen} s con zoom lento de ida y vuelta`);
  // Se trabaja a 4K y se reduce a 1080p: el zoom sube y baja sin saltos de píxel.
  const z = `1+${ZOOM}*(1-cos(2*PI*on/${frames}))/2`;
  await ffmpeg(['-loop', '1', '-framerate', String(fps), '-t', String(bucleImagen), '-i', m.ruta, '-vf',
    `${cubrir(ancho * 2, alto * 2)},zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${ancho}x${alto}:fps=${fps},format=yuv420p`,
    ...codificar(frames), 'bucle.mp4']);
} else {
  const d = await duracion(m.ruta);
  const total = Math.round(d * fps);
  if (total < fps) throw new Error(`El clip es demasiado corto (${d.toFixed(2)} s): mínimo 1 s`);
  const base = `${cubrir(ancho, alto)},fps=${fps}`;
  if (o.clip === 'fundir' && total >= 3 * fps) {
    const x = 1, largo = (total - fps * x) / fps; // bucle resultante: D − 1 s
    frames = total - fps * x;
    paso(`Clip de ${d.toFixed(2)} s → funde el último segundo sobre el inicio (bucle de ${largo.toFixed(2)} s)`);
    await ffmpeg(['-i', m.ruta, '-filter_complex',
      `[0:v]${base},trim=end_frame=${total},setpts=PTS-STARTPTS,split=3[a][b][c];` +
      `[a]trim=start_frame=${frames}:end_frame=${total},setpts=PTS-STARTPTS[cola];` +
      `[b]trim=end_frame=${fps * x},setpts=PTS-STARTPTS[cabeza];` +
      `[cola][cabeza]xfade=transition=fade:duration=${x}:offset=0[union];` +
      `[c]trim=start_frame=${fps * x}:end_frame=${frames},setpts=PTS-STARTPTS[medio];` +
      `[union][medio]concat=n=2:v=1:a=0,format=yuv420p[v]`,
      '-map', '[v]', ...codificar(frames), 'bucle.mp4']);
  } else {
    frames = total;
    paso(`Clip de ${d.toFixed(2)} s → se usa tal cual como bucle`);
    await ffmpeg(['-i', m.ruta, '-vf', `${base},format=yuv420p`, ...codificar(frames), 'bucle.mp4']);
  }
}
await ffmpeg(['-i', 'bucle.mp4', '-frames:v', '1', '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', 'miniatura.jpg']);
fs.writeFileSync('bucle_video.json', JSON.stringify({ frames, fps, segundos: frames / fps }, null, 2));
paso(`bucle.mp4 listo: ${frames} fotogramas (${(frames / fps).toFixed(2)} s) + miniatura.jpg`);
