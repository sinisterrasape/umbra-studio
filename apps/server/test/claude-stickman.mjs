// Claude simulado para stickman.test.ts: escribe lo que pediría cada fase y delega la respuesta en claude-falso.mjs.
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: process.env.FAKE_MODO !== 'sesion', authMethod: 'simulado' })); process.exit(0); }
const linea = (texto, destacar = []) => ({ texto, dibujo: 'acción de prueba', destacar });
const lineas = [linea('¿Mañana empiezo?', ['mañana']), linea('Prueba así: cinco minutos.'), linea('¡Y listo!')];
const meta = (titulo) => ({ titulo, descripcion: 'Descripción de prueba.', hashtags: ['#prueba'], etiquetas: ['prueba'] });
const escribir = (f, x) => fs.writeFileSync(f, JSON.stringify(x));
if (fs.existsSync('ejemplo_escenas.py')) {
  const musica = /^- `(bgm-[^`]+)`/m.exec(fs.readFileSync('recursos.md', 'utf8'))[1];
  escribir('guion.json', { titulo: 'Prueba', musica, horizontal: { lineas }, vertical: { lineas } });
  fs.copyFileSync('ejemplo_escenas.py', 'escenas.py');
  if (fs.existsSync('motor/estilo_imagenes.json')) {
    // Segunda vuelta («Pedir cambios»): cambia solo el prompt de Zeus.
    const cambio = fs.existsSync('imagenes.json') && process.argv.includes('--resume') ? ' with a red cape' : '';
    escribir('imagenes.json', { imagenes: [
      { id: 'templo', tipo: 'fondo', formato: '16:9', titulo: 'Templo al atardecer', descripcion: 'Temple terrace at sunset, distant hills', uso: 'todo el vídeo' },
      { id: 'templo-v', tipo: 'fondo', formato: '9:16', titulo: 'Templo, vertical', descripcion: 'The same terrace, tall composition', referencias: ['@templo'], uso: 'todo el Short' },
      { id: 'zeus', tipo: 'personaje', titulo: 'Zeus', referencias: ['zeus'], descripcion: `Zeus, king of the gods${cambio}`, poses: ['standing calm', 'suspicious, looking left', 'raising a lightning bolt, shouting'], uso: 'todo' },
    ] });
  }
  escribir('metadatos.json', meta('Prueba'));
  fs.mkdirSync('traducciones', { recursive: true });
  const en = ['Starting tomorrow?', 'Try this: five minutes.', 'Done!'];
  escribir('traducciones/en.json', { horizontal: en, vertical: en, metadatos: meta('Test') });
}
// Biblioteca de estilos: cuatro líneas y el ejemplo del propio estilo como escenas.
if (fs.existsSync('ejemplo_escenas.js')) {
  const l = ['Así empieza todo.', 'Mira lo que hay dentro.', 'Cada pieza tiene su trabajo.', '¡Y listo!'].map((t) => linea(t));
  escribir('guion.json', { titulo: 'Prueba', musica: /^- `(bgm-[^`]+)`/m.exec(fs.readFileSync('recursos.md', 'utf8'))[1], horizontal: { lineas: l }, vertical: { lineas: l } });
  fs.copyFileSync('ejemplo_escenas.js', 'escenas.js');
  escribir('metadatos.json', meta('Prueba'));
  fs.mkdirSync('traducciones', { recursive: true });
  const en = ['This is how it begins.', 'Look inside.', 'Every part has a job.', 'Done!'];
  escribir('traducciones/en.json', { horizontal: en, vertical: en, metadatos: meta('Test') });
}
await import('./claude-falso.mjs');
