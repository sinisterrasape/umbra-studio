// Servidor de demostración en :4319 con errores simulados para ver las soluciones en pantalla. No gasta la IA:
// npx tsx test/soluciones-demo.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soluciones-demo-'));
for (const d of ['proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
const VOZ = `import fs from 'node:fs'; const o = JSON.parse(fs.readFileSync('umbra_opciones.json', 'utf8'));
if (/Dmitry/.test(o.voz)) { console.error('Traceback (most recent call last):\\n  File "motor/nucleo.py", line 200, in intentar\\n    h = hablar(...)\\nRuntimeError: No se pudo generar la voz ' + o.voz + ': The service closed the connection before sending any audio (close code 1006)'); process.exit(1); }
fs.writeFileSync('voz.txt', o.voz);`;
const RARO = "import fs from 'node:fs'; if (!fs.existsSync('voz.txt')) { console.error('kaput: la pieza 7 no gira'); process.exit(4); }";
for (const [id, codigo] of [['voz', VOZ], ['raro', RARO]]) {
  const est = path.join(tmp, 'estilos', id);
  for (const d of ['skill', 'plantilla', 'fases', 'scripts']) fs.mkdirSync(path.join(est, d), { recursive: true });
  fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n'); fs.writeFileSync(path.join(est, 'fases/a.md'), 'Nada');
  fs.writeFileSync(path.join(est, 'scripts/uno.mjs'), ''); fs.writeFileSync(path.join(est, 'scripts/dos.mjs'), codigo);
  fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({ id, nombre: `Demo: ${id}`, descripcion: 'Error simulado', skill: 'skill', plantilla: 'plantilla', fases: {
    prueba: { titulo: 'Vídeo de prueba', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', local: ['node {estilo}/scripts/uno.mjs', 'node {estilo}/scripts/dos.mjs'], entregables: ['voz.txt'] } } }));
}
Object.assign(process.env, { PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), PLATAFORMA_ESPERAS: '1500,1500', PLATAFORMA_PORT: '4319' });
const { ejecutar } = await import('../src/util.js'), video = path.join(tmp, 'ref.mp4');
await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25', '-t', '2', '-pix_fmt', 'yuv420p', video]);
(await import('../src/acceso.js')).usarClave(null); // sin cuenta
await import('../src/index.js');
const { crearProyecto } = await import('../src/proyectos/motor.js');
for (const estilo of ['voz', 'raro']) console.log(estilo, `http://localhost:4319/#/p/${(crearProyecto({ estilo, titulo: `Demo ${estilo}`, origen: video, opciones: { idioma: 'ru', voz: 'ru-RU-DmitryNeural', horizontal: true } }) as { id: string }).id}`);
