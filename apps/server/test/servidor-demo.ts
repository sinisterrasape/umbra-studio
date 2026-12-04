// Servidor de demostración en :4318 con el simulador de claude y un estilo de prueba (no gasta la suscripción).
// npx tsx test/servidor-demo.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), PLATAFORMA_PORT: '4318',
});
await import('../src/index.js');
