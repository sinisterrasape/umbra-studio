// Demostración de Dora con datos inventados en una carpeta temporal: no toca tu Umbra. Antes, npm run build. Desde apps/server: npx tsx test/dora-demo.ts → :4331
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dora-demo-')), de = (...x: string[]) => path.join(tmp, ...x);
const poner = (f: string, mb = 0.01) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.alloc(Math.round(mb * 1e6))); };
Object.assign(process.env, { PLATAFORMA_PROYECTOS: de('proyectos'), PLATAFORMA_DATOS: de('datos'), PLATAFORMA_ESTILOS: de('estilos'), PLATAFORMA_TEMP: de('temp'), PLATAFORMA_PORT: process.env.DEMO_PORT ?? '4331', PLATAFORMA_DORA_MS: '1000' });
poner(de('estilos/_comun/stickman/plantilla/ESTADO.md')); poner(de('estilos/ejemplo/fases/a.md')); poner(de('estilos/ejemplo/skill/x'));
fs.writeFileSync(de('estilos/ejemplo/estilo.json'), JSON.stringify({ id: 'ejemplo', nombre: 'Ejemplo', descripcion: 'Estilo simulado.', skill: 'skill', plantilla: '../_comun/stickman/plantilla', entrada: 'idea', fases: { entrega: { titulo: 'Entrega', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md' } } }));
for (const [f, mb] of [['pruebas/a.mp4', 40], ['sonidos_anteriores/a.wav', 25], ['ace-step/modelo', 60], ['voces/modelo', 30], ['sonidos/a', 12]] as const) poner(de('datos', f), mb);
const { db } = await import('../src/db.js');
for (const [id, titulo, estado, dias] of [['gatos', '¿Por qué ronronean los gatos?', 'terminado', 12], ['pulpos', 'Cómo duermen los pulpos', 'terminado', 1], ['volcan', 'El volcán más grande del mundo', 'en_curso', 45]] as const) {
  const t = new Date(Date.now() - dias * 86_400_000).toISOString();
  for (const [f, mb] of [['out/video.mp4', 18], ['out/video_baja.mp4', 6], ['out/edicion/horizontal/piezas/0.mp4', 22]] as const) poner(de('proyectos', id, 'trabajo', f), mb);
  db.prepare("INSERT INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, fase_actual, estado, creado) VALUES (?, ?, 'ejemplo', 'x', 'idea', ?, 'entrega', ?, ?)").run(id, titulo, de('proyectos', id), estado, t);
  db.prepare("INSERT INTO fases (proyecto_id, nombre, orden, estado, actualizado) VALUES (?, 'entrega', 1, ?, ?)").run(id, estado === 'terminado' ? 'hecha' : 'esperando', t);
}
console.log(`Datos del ensayo: ${tmp}`);
(await import('../src/acceso.js')).usarClave(null); // sin cuenta
await import('../src/index.js');
