// Crea la clave con la que la web firma el permiso de cada Umbra. La privada va a Cloudflare sin mostrarla ni dejar copia;
// la pública se escribe en apps/server/src/permiso-clave.json, que va dentro de Umbra. Hay que hacerlo ANTES de publicar la
// versión que pide permiso. Con «renovar», las Umbra que no se actualicen dejan de abrirse.
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const wrangler = path.join(import.meta.dirname, 'node_modules/wrangler/bin/wrangler.js');
const publica = path.join(import.meta.dirname, '../server/src/permiso-clave.json');
const correr = (args, input) => spawnSync(process.execPath, [wrangler, ...args], { cwd: import.meta.dirname, input, encoding: 'utf8' });
const lista = correr(['secret', 'list']);
if (lista.status !== 0) { console.error(`No se pudo consultar la web:\n${lista.stderr}`); process.exit(1); }
if (lista.stdout.includes('PERMISO_CLAVE') && process.argv[2] !== 'renovar') { console.log('La web ya tiene su clave de permisos.'); process.exit(0); }
const clave = generateKeyPairSync('ed25519').privateKey.export({ format: 'jwk' });
const r = correr(['secret', 'put', 'PERMISO_CLAVE'], JSON.stringify(clave));
if (r.status !== 0) { console.error(`No se pudo guardar la clave:\n${r.stderr}`); process.exit(1); }
fs.writeFileSync(publica, `${JSON.stringify({ x: clave.x })}\n`);
console.log('Listo: la web ya puede firmar permisos. Guarda en git apps/server/src/permiso-clave.json.');
