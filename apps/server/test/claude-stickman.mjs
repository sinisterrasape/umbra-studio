// Claude simulado para stickman.test.ts: escribe lo que pediría cada fase y delega la respuesta en claude-falso.mjs.
import fs from 'node:fs';
const linea = (texto, destacar = []) => ({ texto, dibujo: 'acción de prueba', destacar });
const lineas = [linea('¿Mañana empiezo?', ['mañana']), linea('Prueba así: cinco minutos.'), linea('¡Y listo!')];
const meta = (titulo) => ({ titulo, descripcion: 'Descripción de prueba.', hashtags: ['#prueba'], etiquetas: ['prueba'] });
const escribir = (f, x) => fs.writeFileSync(f, JSON.stringify(x));
if (fs.existsSync('ejemplo_escenas.py')) {
  const musica = /^- `(bgm-[^`]+)`/m.exec(fs.readFileSync('recursos.md', 'utf8'))[1];
  escribir('guion.json', { titulo: 'Prueba', musica, horizontal: { lineas }, vertical: { lineas } });
  fs.copyFileSync('ejemplo_escenas.py', 'escenas.py');
  escribir('metadatos.json', meta('Prueba'));
  fs.mkdirSync('traducciones', { recursive: true });
  const en = ['Starting tomorrow?', 'Try this: five minutes.', 'Done!'];
  escribir('traducciones/en.json', { horizontal: en, vertical: en, metadatos: meta('Test') });
}
await import('./claude-falso.mjs');
