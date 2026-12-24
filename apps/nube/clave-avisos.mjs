// Crea la clave con la que la web firma los avisos y la guarda en Cloudflare, sin mostrarla ni dejar copia aquí.
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import path from 'node:path';

const wrangler = path.join(import.meta.dirname, 'node_modules/wrangler/bin/wrangler.js');
const correr = (args, input) => spawnSync(process.execPath, [wrangler, ...args], { cwd: import.meta.dirname, input, encoding: 'utf8' });
const lista = correr(['secret', 'list']);
if (lista.status !== 0) { console.error(`No se pudo consultar la web:\n${lista.stderr}`); process.exit(1); }
if (lista.stdout.includes('AVISOS_CLAVE') && process.argv[2] !== 'renovar') { console.log('La web ya tiene su clave de avisos.'); process.exit(0); }
const clave = JSON.stringify(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }));
const r = correr(['secret', 'put', 'AVISOS_CLAVE'], clave);
if (r.status !== 0) { console.error(`No se pudo guardar la clave:\n${r.stderr}`); process.exit(1); }
console.log('Listo: la web ya puede mandar avisos.');
