// Prueba de 1 min (720p): empieza 30 s antes del final del bucle de audio, así que la UNIÓN del audio se oye a
// mitad de la prueba (0:30) y la del vídeo se repite cada pocos segundos.
import fs from 'node:fs';
import { AUDIO, ffmpeg, paso } from './comun.mjs';

const SEG = 60, ANTES = 30;
fs.mkdirSync('out', { recursive: true });
const inicio = AUDIO.bloque - ANTES;
await ffmpeg(['-stream_loop', '-1', '-i', 'bucle.mp4', '-i', 'bucle.wav', '-i', 'bucle.wav', '-filter_complex',
  `[1:a]atrim=start=${inicio},asetpts=PTS-STARTPTS[a1];[2:a]atrim=end=${SEG - ANTES},asetpts=PTS-STARTPTS[a2];[a1][a2]concat=n=2:v=0:a=1[a];` +
  `[0:v]scale=1280:720:flags=lanczos[v]`,
  '-map', '[v]', '-map', '[a]', '-t', String(SEG), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', 'out/prueba_1min.mp4']);
paso(`out/prueba_1min.mp4 listo: la unión del audio está en 0:${String(ANTES).padStart(2, '0')}`);
