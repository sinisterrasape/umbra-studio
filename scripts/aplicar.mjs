// Cambia los archivos de Umbra por los de la versión nueva. Lo llaman iniciar.cmd e iniciar.command con Umbra ya cerrada:
//   aplicar     pone la versión que el servidor dejó en datos/actualizacion/nueva
//   arranque    antes de abrir: si la versión nueva ya falló dos veces, vuelve a la anterior
//   revertir    la versión nueva se cerró sin llegar a abrir: vuelve a la anterior
// Nunca toca datos, proyectos ni programas instalados. Si algo falla, deja todo como estaba.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const raiz = process.cwd(), dir = path.join(raiz, 'datos', 'actualizacion');
const nueva = path.join(dir, 'nueva'), anterior = path.join(dir, 'anterior');
const de = (n) => path.join(dir, n);
const leer = (n) => { try { return JSON.parse(fs.readFileSync(de(n), 'utf8')); } catch { return null; } };
const poner = (n, x) => fs.writeFileSync(de(n), JSON.stringify(x));
const quitar = (n) => fs.rmSync(de(n), { recursive: true, force: true });
const INTOCABLE = /^(datos|proyectos|\.herramientas|\.git|\.claude)(\/|$)|(^|\/)(node_modules|\.\.)(\/|$)/;
const MODULOS = ['node_modules', 'apps/server/node_modules', 'apps/web/node_modules'];

function archivosDe(base, rel = '') {
  return fs.readdirSync(path.join(base, rel), { withFileTypes: true }).flatMap((x) => {
    const r = rel ? `${rel}/${x.name}` : x.name;
    return INTOCABLE.test(r) ? [] : x.isDirectory() ? archivosDe(base, r) : x.isFile() ? [r] : [];
  });
}
const copiar = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
const iguales = (a, b) => fs.statSync(a).size === fs.statSync(b).size && fs.readFileSync(a).equals(fs.readFileSync(b));
/** En Windows el antivirus puede tener la carpeta cogida un momento. */
function mover(a, b) {
  fs.mkdirSync(path.dirname(b), { recursive: true });
  for (let i = 0; ; i++) try { return fs.renameSync(a, b); } catch (e) { if (i > 20) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); }
}
const orden = (texto, opciones = {}) => spawnSync(texto, { cwd: raiz, shell: true, stdio: ['ignore', 'inherit', 'inherit'], timeout: 15 * 60_000, ...opciones }).status === 0;

function revertir(motivo) {
  const p = leer('probando.json');
  if (!p) return;
  console.log(`\nNo se pudo actualizar: ${motivo}. Se vuelve a la versión anterior…`);
  for (const r of p.creados) fs.rmSync(path.join(raiz, r), { force: true });
  for (const r of p.guardados) copiar(path.join(anterior, 'archivos', r), path.join(raiz, r));
  for (const m of MODULOS) {
    const copia = path.join(anterior, 'modulos', m);
    if (fs.existsSync(copia)) { fs.rmSync(path.join(raiz, m), { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); mover(copia, path.join(raiz, m)); }
  }
  if (p.lista) poner('archivos.json', p.lista); else quitar('archivos.json');
  poner('fallo.json', { version: p.a, mensaje: `No se pudo actualizar: ${motivo}. Sigues con la versión anterior y no se ha perdido nada.` });
  quitar('probando.json');
}

function aplicar() {
  const l = leer('lista.json');
  quitar('lista.json'); quitar('pedida.json'); quitar('fallo.json');
  if (!l || !fs.existsSync(path.join(nueva, 'version.json')) || fs.existsSync(path.join(raiz, '.git'))) return;
  console.log(`\nActualizando Umbra a la versión ${l.a}. No cierres esta ventana: se vuelve a abrir sola.`);
  const nuevos = archivosDe(nueva), lista = leer('archivos.json');
  const cambian = nuevos.filter((r) => { const f = path.join(raiz, r); return !fs.existsSync(f) || !iguales(path.join(nueva, r), f); });
  // Solo se borra lo que vino con la versión anterior: lo que haya añadido la persona se queda.
  const sobran = (lista ?? []).filter((r) => !INTOCABLE.test(r) && !nuevos.includes(r) && fs.existsSync(path.join(raiz, r)));
  const guardados = [...cambian.filter((r) => fs.existsSync(path.join(raiz, r))), ...sobran];
  quitar('anterior');
  for (const r of guardados) copiar(path.join(raiz, r), path.join(anterior, 'archivos', r));
  poner('probando.json', { a: l.a, intentos: 0, listo: false, guardados, creados: cambian.filter((r) => !guardados.includes(r)), lista });
  try {
    for (const r of cambian) copiar(path.join(nueva, r), path.join(raiz, r));
    for (const r of sobran) fs.rmSync(path.join(raiz, r), { force: true });
    if (cambian.some((r) => /(^|\/)package(-lock)?\.json$/.test(r) && !r.startsWith('apps/nube/') && !r.startsWith('estilos/')) || !fs.existsSync(path.join(raiz, 'node_modules'))) {
      console.log('Instalando las piezas nuevas…');
      for (const m of MODULOS) if (fs.existsSync(path.join(raiz, m))) mover(path.join(raiz, m), path.join(anterior, 'modulos', m));
      if (!orden('npm ci --no-audit --no-fund --loglevel=error')) throw new Error('no se pudieron descargar las piezas nuevas');
    }
    poner('archivos.json', nuevos);
    poner('probando.json', { ...leer('probando.json'), listo: true });
  } catch (e) { return revertir(e instanceof Error ? e.message : String(e)); }
  // Programas y estilos: si algo de esto falla, Umbra funciona igual y se repite en la siguiente actualización.
  if (process.env.UMBRA_SIN_COMPLEMENTOS) return;
  console.log('Poniendo al día los programas que usa Umbra…');
  if (process.platform === 'darwin') orden('bash scripts/instalar_mac.sh', { env: { ...process.env, UMBRA_COMPLEMENTOS: '1', UMBRA_CARPETA: raiz } });
  else {
    orden('python -m pip install -q --disable-pip-version-check -U "yt-dlp[default]" edge-tts');
    if (fs.existsSync(path.join(raiz, 'datos', 'skills', 'stickman'))) orden('python scripts/instalar_stickman.py');
  }
  orden('node scripts/gemini_api.mjs');
}

const que = process.argv[2];
if (que === 'aplicar') aplicar();
else if (que === 'revertir') revertir('la versión nueva no llegó a abrirse');
else if (que === 'arranque') {
  const p = leer('probando.json');
  if (p && !p.listo) revertir('se cerró la ventana a mitad del cambio');
  else if (p && p.intentos >= 2) revertir('la versión nueva no llegó a abrirse');
  else if (p) poner('probando.json', { ...p, intentos: p.intentos + 1 });
}
