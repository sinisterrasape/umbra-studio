// Conecta este PC con la web: node conectar.mjs <carpeta datos de Umbra>
// Prepara la conexión de los PC de los conocidos (otro token de servicio): node conectar.mjs conocidos
// Pide el correo del dueño y el token de servicio de Cloudflare Access (sin mostrarlo), crea la clave propia del PC,
// la guarda en <datos>/nube.json (no va a git) y da a la web lo necesario para reconocerlos.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const URL_WEB = 'https://umbra-studio.jasinisterra2001.workers.dev';
const conocidos = process.argv[2] === 'conocidos';
const datos = process.argv[2] && path.resolve(process.argv[2]);
if (!conocidos && (!datos || !fs.existsSync(path.join(datos, 'plataforma.db')))) { console.error('Indica la carpeta «datos» de Umbra.'); process.exit(1); }

const e = process.stdin;
let sobra = '';
e.setEncoding('utf8');
function pedir(texto, visible = false) {
  return new Promise((ok) => {
    process.stdout.write(texto);
    let s = '';
    e.setRawMode?.(true); e.resume();
    const leer = (t) => {
      const letras = [...t.replace(/\x1b\[20[01]~/g, '')];
      for (let i = 0; i < letras.length; i++) {
        const c = letras[i];
        if (c === '\x03') process.exit(1);
        if (c === '\r' || c === '\n') {
          if (!s.trim()) continue;
          e.off('data', leer); e.setRawMode?.(false); e.pause();
          sobra = letras.slice(i + 1).join('');
          process.stdout.write(visible ? '\n' : ` (${s.trim().length} caracteres)\n`);
          return ok(s.trim());
        }
        if (c === '\x7f' || c === '\b') { if (s && visible) process.stdout.write('\b \b'); s = s.slice(0, -1); } else { s += c; if (visible) process.stdout.write(c); }
      }
    };
    e.on('data', leer);
    if (sobra) { const t = sobra; sobra = ''; leer(t); }
  });
}
const fuera = (m) => { console.error(`\n${m} Vuelve a ejecutar el comando.`); process.exit(1); };
// Cloudflare a veces copia también el nombre de la cabecera («CF-Access-Client-Id: …»).
const limpiar = (s) => s.replace(/^cf-access-client-(id|secret):\s*/i, '').trim();

console.log('Escribe o pega cada valor y pulsa Enter. Los del token no se ven en pantalla.\n');
const correo = conocidos ? '' : (await pedir('Correo del dueño: ', true)).toLowerCase();
if (!conocidos && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) fuera('Ese correo no es válido.');
const accesoId = limpiar(await pedir('Client ID: '));
if (!/^[\w-]+\.access$/.test(accesoId)) fuera('El Client ID debe terminar en «.access».');
const accesoSecreto = limpiar(await pedir('Client Secret: '));
if (!/^\S{32,}$/.test(accesoSecreto) || accesoSecreto.endsWith('.access')) fuera('El Client Secret no parece completo.');

console.log('\nConfigurando la web…');
const clave = randomBytes(32).toString('base64url');
const wrangler = process.env.UMBRA_WRANGLER ?? path.join(import.meta.dirname, 'node_modules/wrangler/bin/wrangler.js');
for (const [nombre, valor] of conocidos ? [['CONOCIDOS_ACCESO_ID', accesoId], ['CONOCIDOS_ACCESO_SECRETO', accesoSecreto]] : [['ADMIN_CORREO', correo], ['NODO_CLAVE', clave], ['NODO_ACCESO_ID', accesoId]]) {
  const r = spawnSync(process.execPath, [wrangler, 'secret', 'put', nombre], { cwd: import.meta.dirname, input: valor, encoding: 'utf8' });
  if (r.status !== 0) fuera(`No se pudo configurar la web (${nombre}):\n${r.stderr}\n`);
}
if (conocidos) { console.log('Listo: tus conocidos ya pueden conectar su PC desde la web.'); process.exit(0); }
fs.writeFileSync(path.join(datos, 'nube.json'), JSON.stringify({ url: URL_WEB, clave, accesoId, accesoSecreto }, null, 2) + '\n', { mode: 0o600 });
console.log('Listo: este PC ya tiene su credencial. Reinicia Umbra para que se conecte.');
process.exit(0);
