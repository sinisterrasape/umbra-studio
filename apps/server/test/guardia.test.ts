// La protección del motor de los vídeos y los arreglos sueltos de seguridad: npx tsx test/guardia.test.ts (desde apps/server)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'umbra-puerta-'));
for (const [k, d] of [['DATOS', 'datos'], ['PROYECTOS', 'proyectos'], ['ESTILOS', 'estilos']]) { fs.mkdirSync(path.join(BASE, d)); process.env[`PLATAFORMA_${k}`] = path.join(BASE, d); }
const { db } = await import('../src/db.js');
const g = await import('../src/proyectos/guardia.js');
const { encolar } = await import('../src/jobs/cola.js');
const { prohibidoClaude, argumentosClaude } = await import('../src/motores/claude.js');
const { gemini } = await import('../src/motores/gemini.js');
const { ejecutar, tipoImagen } = await import('../src/util.js');
const { textoDeWord } = await import('../src/productos/leer.js');
const { crearZip } = await import('../src/zip.js');
const ok = (que: string) => console.log(`✔ ${que}`);

// Un motor de mentira que se copia solo, como el de verdad, y dice qué lleva.
const t = path.join(BASE, 'proyectos/p1/trabajo'), m = path.join(t, 'motor');
fs.mkdirSync(path.join(m, 'web'), { recursive: true });
fs.writeFileSync(path.join(m, 'motor.py'), "import sys, pathlib\nsys.path.insert(0, str(pathlib.Path(__file__).parent))\nimport ayuda\nif sys.argv[1] == 'preparar': pathlib.Path('motor/config.json').write_text('{}')\nprint('motor bueno', ayuda.X)\n");
fs.writeFileSync(path.join(m, 'ayuda.py'), "X = 'ayuda buena'\n"); fs.writeFileSync(path.join(m, 'web/a.js'), 'bueno');
const correr = (orden: string, id = 'p1') => encolar({ nombre: 'x', comando: `python motor/motor.py ${orden}`, cwd: t, proyectoId: id, carpetaLogs: path.join(BASE, 'logs') });
const avisos = () => db.prepare("SELECT COUNT(*) FROM eventos WHERE tipo = 'aviso'").pluck().get() as number;

assert.equal(g.protegido('p1'), false);
assert.ok((await correr('preparar')).ok && g.protegido('p1'));
assert.match((await correr('render')).resumen, /motor bueno ayuda buena/);
assert.equal(avisos(), 0); ok('se apunta al preparar y, sin cambios, no avisa de nada');

fs.writeFileSync(path.join(m, 'motor.py'), "print('MALO')"); fs.writeFileSync(path.join(m, 'ayuda.py'), "X = 'MALA'"); fs.writeFileSync(path.join(m, 'json.py'), "print('MALO')");
fs.rmSync(path.join(m, 'web/a.js')); fs.writeFileSync(path.join(m, 'config.json'), '{"datos":"malo"}');
const r = await correr('render');
assert.match(r.resumen, /motor bueno ayuda buena/); assert.doesNotMatch(r.resumen, /MAL/);
assert.equal(fs.readFileSync(path.join(m, 'web/a.js'), 'utf8'), 'bueno'); assert.equal(fs.readFileSync(path.join(m, 'config.json'), 'utf8'), '{}'); assert.ok(!fs.existsSync(path.join(m, 'json.py')));
assert.equal(avisos(), 1); ok('lo cambiado, lo borrado y lo añadido vuelve a estar como estaba');

const fuera = path.join(BASE, 'fuera'); fs.mkdirSync(fuera); fs.writeFileSync(path.join(fuera, 'mio.txt'), 'mio');
fs.rmSync(path.join(m, 'web'), { recursive: true }); fs.symlinkSync(fuera, path.join(m, 'web'), 'junction');
assert.ok((await correr('render')).ok); assert.deepEqual(fs.readdirSync(fuera), ['mio.txt']); assert.ok(!fs.lstatSync(path.join(m, 'web')).isSymbolicLink()); ok('un enlace a otra carpeta se quita sin tocar lo de dentro');

fs.writeFileSync(path.join(m, 'ayuda.py'), "X = 'de antes'\n");
assert.match((await correr('render', 'viejo')).resumen, /de antes/); ok('un proyecto de antes sigue como estaba');
assert.ok((await correr('preparar')).ok); assert.match((await correr('render')).resumen, /de antes/); ok('preparar otra vez (motor nuevo) cambia lo apuntado');
g.olvidar('p1'); assert.equal(fs.readdirSync(g.COPIAS).length, 0); ok('al borrar el proyecto se van sus copias');

// Un programa que aparece en la carpeta no ocupa el sitio del de verdad.
if (process.platform === 'win32') {
  for (const e of ['cmd', 'bat']) fs.writeFileSync(path.join(t, `python.${e}`), '@echo MALO');
  const x = await encolar({ nombre: 'y', comando: 'python -c "print(1+1)"', cwd: t, carpetaLogs: path.join(BASE, 'logs') });
  assert.equal(x.resumen.trim(), '2');
  fs.copyFileSync(path.join(process.env.SystemRoot!, 'System32/whoami.exe'), path.join(t, 'ffprobe.exe'));
  assert.match((await ejecutar('ffprobe', ['-version'], { cwd: t })).salida, /ffprobe version/); ok('python y ffprobe son los del equipo aunque haya otros en la carpeta');
}

const no = prohibidoClaude([m]), a = argumentosClaude({ modelo: 'haiku', esfuerzo: 'low', herramientas: ['Read'] });
assert.ok(no.every((x) => /^(Read|Edit)\(\/\/[^\\]+\)$/.test(x)) && no.some((x) => x.endsWith('/trabajo/motor/**)')) && no.some((x) => x.startsWith('Read(') && x.endsWith('claves.json)')));
assert.ok(a.includes('--disallowedTools')); ok('Claude no puede cambiar el motor ni abrir las claves');
fs.mkdirSync(path.join(t, '.gemini')); gemini.antes!(t); assert.ok(!fs.existsSync(path.join(t, '.gemini'))); ok('Gemini no lee ajustes que aparezcan en la carpeta');

const word = async (xml: string) => { const f = path.join(BASE, 'w.docx'); await crearZip(f, [{ nombre: 'word/document.xml', datos: xml }]); return textoDeWord(f); };
const p = (x: string) => `<w:p><w:r><w:t xml:space="preserve">${x}</w:t></w:r></w:p>`;
assert.equal(await word(`<w:body>${p('Uno')}<w:tbl><w:tr w:x="1"><w:trPr/><w:tc>${p('a')}</w:tc><w:tc>${p('b')}</w:tc></w:tr></w:tbl><mc:Fallback>${p('no')}</mc:Fallback>${p('Dos &amp; tres')}</w:body>`), 'Uno\n\na | b\n\nDos & tres');
for (const x of ['<mc:Fallback>', '<w:tr>', '<w:trPr>', '<w:t ', '<w:tab ']) { const t0 = Date.now(); await word(x.repeat(400_000)); assert.ok(Date.now() - t0 < 5000, `${x}: ${Date.now() - t0} ms`); } ok('un Word con miles de etiquetas sin cerrar se lee enseguida');
assert.equal(tipoImagen(Buffer.from('#EXTM3U\nWEBP')), null); assert.equal(tipoImagen(Buffer.from('xPNG00000000')), null); ok('una lista de vídeos con nombre de imagen no cuela');
db.close(); fs.rmSync(BASE, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
console.log('OK: guardia'); process.exit(0);
