// Une los estilos que entregan el vídeo ya montado con el editor. Se ejecuta en la carpeta de trabajo, desde estilo.json:
//   node {estilo}/../_comun/editor/editor.mjs incorporar {estilo} [--obligatorio]   tras la prueba: la deja lista para editar
//   node {estilo}/../_comun/editor/editor.mjs final {estilo} horizontal "npm run master"   el render final, solo si algo ha cambiado desde el último
//   node {estilo}/../_comun/editor/editor.mjs entregar {estilo}   lo último de la entrega: aplica lo cambiado en el editor
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [que, estilo, ...resto] = process.argv.slice(2), AQUI = path.dirname(fileURLToPath(import.meta.url)), E = JSON.parse(fs.readFileSync(path.join(estilo, 'estilo.json'), 'utf8')).editor;
const elegidos = Object.entries(JSON.parse(fs.readFileSync('umbra_opciones.json', 'utf8')).formatos).filter(([, si]) => si).map(([f]) => f);
const correr = (orden) => spawnSync(orden, { shell: true, stdio: 'inherit' }).status === 0;
const motor = (x) => { if (!correr(`python motor/motor.py ${x}`)) throw new Error(`no se pudo ${x.split(' ')[0]}`); };

function incorporar() {
  const comun = path.join(AQUI, '../stickman/plantilla/motor');
  fs.mkdirSync('motor', { recursive: true });
  for (const f of fs.readdirSync(comun)) if (f.endsWith('.py')) fs.copyFileSync(path.join(comun, f), path.join('motor', f));
  for (const f of ['externo.py', 'cuadros.mjs']) fs.copyFileSync(path.join(AQUI, f), path.join('motor', f));
  motor(`preparar --estilo "${estilo}"`);
  for (const x of E.antes ?? []) if (!correr(x)) throw new Error(`falló «${x}»`);
  for (const f of elegidos) motor(`incorporar --formato ${f}`);
}

/** Todo lo que puede cambiar la imagen o el sonido del vídeo final. */
function huella() {
  const h = createHash('sha1'), mirar = (d) => {
    if (!fs.existsSync(d)) return;
    for (const x of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const f = path.join(d, x.name);
      if (x.isDirectory()) { if (!['node_modules', '__pycache__'].includes(x.name)) mirar(f); continue; }
      const s = fs.statSync(f); h.update(`${f}|${s.size}|`); if (s.size < 5e6) h.update(fs.readFileSync(f)); else h.update(String(s.mtimeMs));
    }
  };
  E.codigo.concat(E.material ?? []).forEach(mirar);
  return h.update(resto.join('|')).digest('hex');
}
/** Enlace al mismo archivo, sin ocupar otra vez; en discos que no lo permiten, una copia. */
const enlazar = (de, a) => { fs.mkdirSync(path.dirname(a), { recursive: true }); fs.rmSync(a, { force: true }); try { fs.linkSync(de, a); } catch { fs.copyFileSync(de, a); } };

function final() {
  const [formato, ...ordenes] = resto, salida = E.render[formato], guardado = `edicion/originales/${formato}.mp4`, nota = `${guardado}.txt`, h = huella();
  if (fs.existsSync(guardado) && fs.existsSync(nota) && fs.readFileSync(nota, 'utf8') === h) { enlazar(guardado, salida); return console.log(`${salida}: nada ha cambiado desde el último render, se aprovecha`); }
  for (const o of ordenes) if (!correr(o)) process.exit(1);
  fs.rmSync(nota, { force: true }); enlazar(salida, guardado); fs.writeFileSync(nota, h);
}

/** Las órdenes de limpieza de cada estilo dejan lo del editor en renders/: vuelve a su sitio. */
function devolver() {
  for (const f of ['edicion', ...Object.values(E.prueba).map((x) => path.basename(x))]) if (fs.existsSync(`renders/${f}`)) { fs.rmSync(`out/${f}`, { recursive: true, force: true }); fs.renameSync(`renders/${f}`, `out/${f}`); }
}

if (que === 'incorporar') {
  try { incorporar(); } catch (e) {
    // El vídeo está bien aunque no se pueda editar: no se para la fase, y el editor ofrecerá prepararlo.
    for (const f of elegidos) fs.rmSync(`out/edicion/${f}/base.json`, { force: true });
    console.error(`${resto.includes('--obligatorio') ? 'ERROR' : 'AVISO'}: el editor no ha podido preparar este vídeo: ${e.message}`);
    if (resto.includes('--obligatorio')) process.exit(1);
  }
} else if (que === 'final') final();
else {
  devolver();
  const m = fs.existsSync('edicion/montaje.json') ? JSON.parse(fs.readFileSync('edicion/montaje.json', 'utf8')) : {};
  if (elegidos.some((f) => m[f] && Object.entries(m[f]).some(([k, v]) => k !== 'huella' && v)) && !correr('python motor/motor.py entregar')) process.exit(1);
}
