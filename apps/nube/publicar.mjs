// Sube a la web el paquete de Umbra de la versión de version.json, tal como está guardada en git. Va ANTES de «wrangler deploy»:
// la web ofrece la versión con la que se desplegó. Con «local <carpeta>», a la web de pruebas guardada en esa carpeta.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const aqui = import.meta.dirname, raiz = path.join(aqui, '../..'), [donde, carpeta] = process.argv.slice(2), local = donde === 'local';
const git = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8', maxBuffer: 1e9 }).trim();
if (git('status', '--porcelain')) { console.error('Hay cambios sin guardar en git: el paquete no los llevaría.'); process.exit(1); }
const { version } = JSON.parse(git('show', 'HEAD:version.json'));
// Nada personal puede ir dentro: estas carpetas y archivos no están en git, y aquí se vuelve a comprobar.
const malos = git('ls-tree', '-r', '--name-only', 'HEAD').split('\n').filter((f) => /^"?(datos|proyectos)\/(?!\.gitkeep$)/.test(f) || /(^|\/)(\.env|\.dev\.vars|nube\.json|claves\.json|permiso\.json|youtube-app\.json)"?$/.test(f));
if (malos.length) { console.error(`No se publica: hay archivos privados en git:\n${malos.join('\n')}`); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paquete-')), wrangler = path.join(aqui, 'node_modules/wrangler/bin/wrangler.js');
try {
  for (const [ext, formato, tipo] of [['tgz', 'tar.gz', 'application/gzip'], ['zip', 'zip', 'application/zip']]) {
    const f = path.join(tmp, `umbra.${ext}`);
    git('archive', `--format=${formato}`, '--prefix=Umbra-Studio/', '-o', f, 'HEAD');
    execFileSync(process.execPath, [wrangler, 'r2', 'object', 'put', `umbra-videos/umbra/${version}.${ext}`, '--file', f, '--content-type', tipo, ...(local ? ['--local', '--persist-to', carpeta] : ['--remote'])], { cwd: aqui, stdio: ['ignore', 'pipe', 'inherit'] });
    console.log(`Subido Umbra ${version} (.${ext}, ${(fs.statSync(f).size / 1e6).toFixed(1)} MB).`);
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
