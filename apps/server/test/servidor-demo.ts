// Servidor de demostración en :4318 con el simulador de claude y un estilo de prueba (no gasta la suscripción).
// npx tsx test/servidor-demo.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_FALSA, googleFalso } from './google-falso.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = path.join(os.tmpdir(), 'plataforma-demo');
const est = path.join(tmp, 'estilos/demo');
for (const d of ['skill', 'plantilla', 'fases']) fs.mkdirSync(path.join(est, d), { recursive: true });
fs.copyFileSync(path.join(dir, '../../../estilos/100vs100/miniatura.jpg'), path.join(est, 'miniatura.jpg'));
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'Escribe analisis.md');
const render = 'ffmpeg -y -hide_banner -f lavfi -i testsrc2=size=1280x720:rate=25 -f lavfi -i sine=frequency=330 -t 6 -shortest -pix_fmt yuv420p out/prueba.mp4';
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({
  id: 'demo', nombre: 'Demo (simulador)', descripcion: 'Estilo de prueba con un claude simulado.', miniatura: 'miniatura.jpg', skill: 'skill', plantilla: 'plantilla',
  preparar: ['mkdir out'],
  fases: {
    analisis: { titulo: 'Análisis', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', documento: 'analisis.md' },
    prueba: { titulo: 'Prueba', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', local: [render], recurso: 'gpu', entregables: ['out/prueba.mp4'] },
  },
}, null, 2));
// Segundo estilo: entrada «medio» (imagen o clip), sin narrador, opciones propias y fases solo locales.
const bucle = path.join(tmp, 'estilos/demo-bucle');
for (const d of ['skill', 'plantilla', 'fases']) fs.mkdirSync(path.join(bucle, d), { recursive: true });
fs.copyFileSync(path.join(dir, '../../../estilos/100vs100/miniatura.jpg'), path.join(bucle, 'miniatura.jpg'));
fs.writeFileSync(path.join(bucle, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(bucle, 'fases/a.md'), 'Escribe analisis.md');
fs.writeFileSync(path.join(bucle, 'estilo.json'), JSON.stringify({
  id: 'demo-bucle', nombre: 'Demo bucle (simulador)', descripcion: 'Imagen o clip en bucle, sin narrador.', miniatura: 'miniatura.jpg', skill: 'skill', plantilla: 'plantilla',
  entrada: 'medio', narrador: false, entrega: { formatos: ['horizontal'] }, preparar: ['mkdir out'],
  opciones: [
    { id: 'duracion', titulo: 'Duración', tipo: 'numero', unidad: 'min', min: 1, max: 600, por_defecto: 90,
      sugerencias: [{ valor: 60, texto: '1 h' }, { valor: 90, texto: '1 h 30' }, { valor: 120, texto: '2 h' }, { valor: 180, texto: '3 h' }, { valor: 480, texto: '8 h' }] },
    { id: 'musica', titulo: 'Música / naturaleza', tipo: 'reparto', por_defecto: 25, partes: ['Música', 'Naturaleza'],
      frases: [{ hasta: 0, texto: 'solo naturaleza, sin música' }, { hasta: 15, texto: 'muy suave' }, { hasta: 35, texto: 'suave' }, { hasta: 100, texto: 'presente' }] },
  ],
  fases: {
    preparar: { titulo: 'Preparar', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', documento: 'analisis.md' },
    prueba: { titulo: 'Prueba 1 min', local: [render], recurso: 'cpu', entregables: ['out/prueba.mp4'] },
  },
}, null, 2));
// Galería completa: los dos de prueba y los estilos reales, por enlace (nada se copia ni se modifica).
const reales = path.join(dir, '../../../estilos'), galeria = path.join(tmp, 'galeria');
fs.mkdirSync(galeria, { recursive: true });
fs.mkdirSync(path.join(tmp, 'datos'), { recursive: true });
const enlazar = (de: string, a: string) => { if (fs.existsSync(de) && !fs.existsSync(a)) fs.symlinkSync(path.resolve(de), a, 'junction'); };
for (const d of fs.readdirSync(reales, { withFileTypes: true })) if (d.isDirectory()) enlazar(path.join(reales, d.name), path.join(galeria, d.name));
for (const d of ['demo', 'demo-bucle']) enlazar(path.join(tmp, 'estilos', d), path.join(galeria, d));
enlazar(path.join(dir, '../../../datos/skills'), path.join(tmp, 'datos/skills'));
fs.copyFileSync(path.join(reales, 'grupos.json'), path.join(galeria, 'grupos.json'));
// Publisher contra un Google simulado.
const { g } = await googleFalso();
// Cada conexión da un canal distinto.
const suyos = [['UC1', 'Curiosidades', '@curiosidades'], ['UC2', 'Curiosities EN', '@curiositiesen'], ['UC3', 'Mitos 3D', '@mitos3d']];
Object.defineProperty(g, 'canal', { get: () => { const [id, titulo, usuario] = suyos[g.vivos.size % 3]; return { id, titulo, usuario }; } });
fs.writeFileSync(path.join(tmp, 'datos/youtube-app.json'), APP_FALSA);
Object.assign(process.env, {
  UMBRA_GOOGLE: g.url,
  PLATAFORMA_ESTILOS: galeria, PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), PLATAFORMA_CHATGPT_FAKE: path.join(dir, 'motores-falsos.mjs'), FAKE_SESION: path.join(tmp, 'sesion-chatgpt'), PLATAFORMA_PORT: '4318',
});
(await import('../src/acceso.js')).usarClave(null); // sin cuenta
await import('../src/index.js');
