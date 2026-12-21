// Montaje final: repite bucle.mp4 sin recodificar (concat + -c copy) hasta la duración elegida, y el audio con
// aloop (exacto a la muestra) codificado una sola vez en AAC 192 kbps. Deja también miniatura y metadatos.
import fs from 'node:fs';
import { AUDIO, ffmpeg, opciones, paso } from './comun.mjs';

const o = opciones();
const { segundos: bucle } = JSON.parse(fs.readFileSync('bucle_video.json', 'utf8'));
const n = Math.max(1, Math.round((o.duracion * 60) / bucle));
const total = n * bucle;
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('lista_bucle.txt', "file 'bucle.mp4'\n".repeat(n));
const t0 = Date.now();
paso(`Montando ${(total / 60).toFixed(1)} min: ${n} repeticiones de ${bucle} s (sin recodificar el vídeo)…`);
await ffmpeg(['-f', 'concat', '-safe', '0', '-i', 'lista_bucle.txt', '-i', 'bucle.wav', '-filter_complex',
  `[1:a]aloop=loop=-1:size=${AUDIO.bloque * AUDIO.tasa}[a]`, '-map', '0:v', '-map', '[a]', '-t', total.toFixed(3),
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'out/video.mp4']);
fs.copyFileSync('miniatura.jpg', 'out/miniatura.jpg');

// Metadatos listos para pegar + créditos de los sonidos (CC0 no exige atribución, pero se agradece).
const audio = JSON.parse(fs.readFileSync('bucle_audio.json', 'utf8'));
const creditos = audio.pistas.filter((p) => p.autor).map((p) => `- «${p.nombre}» de ${p.autor} (${p.licencia}) ${p.url}`);
const md = fs.readFileSync('metadatos.md', 'utf8').replace(/\n## Créditos[\s\S]*$/, '').trimEnd();
const ia = audio.musica ? '\n## Música\nMúsica original generada con IA (ACE-Step 1.5).\n' : '';
fs.writeFileSync('out/metadatos.txt', `${md}\n${creditos.length ? `\n## Créditos (Freesound)\n${creditos.join('\n')}\n` : ''}${ia}`, 'utf8');
fs.writeFileSync('montaje.json', JSON.stringify({ repeticiones: n, segundos: total, minutos: Math.round((total / 60) * 10) / 10 }, null, 2));
const mb = fs.statSync('out/video.mp4').size / 1e6;
paso(`out/video.mp4 listo en ${((Date.now() - t0) / 1000).toFixed(0)} s: ${(total / 60).toFixed(1)} min, ${mb.toFixed(0)} MB`);
