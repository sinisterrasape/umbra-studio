// gemini-api al día: npx tsx test/gemini-api.test.ts [--real]   (--real baja el de Google, 7 MB, a una carpeta temporal)
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const WIN = process.platform === 'win32', NOMBRE = WIN ? 'gemini-api.exe' : 'gemini-api';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-api-')), carpeta = path.join(tmp, 'programa'), destino = path.join(carpeta, NOMBRE);
const correr = (url?: string) => new Promise<{ codigo: number; salida: string }>((fin) => execFile(process.execPath, [path.join(import.meta.dirname, '../../../scripts/gemini_api.mjs')],
  { env: { ...process.env, UMBRA_GEMINI_CARPETA: carpeta, ...(url ? { UMBRA_GEMINI_URL: url } : {}) } }, (e, salida) => fin({ codigo: e ? 1 : 0, salida })));

// Una publicación falsa cuyo programa no arranca.
fs.mkdirSync(carpeta); fs.writeFileSync(destino, 'el de antes');
fs.writeFileSync(path.join(tmp, NOMBRE), 'esto no es un programa');
const archivo = `gemini-api_${WIN ? 'Windows' : process.platform === 'darwin' ? 'Darwin' : 'Linux'}_${process.arch === 'arm64' ? 'arm64' : 'x86_64'}.${WIN ? 'zip' : 'tar.gz'}`;
spawnSync(WIN ? path.join(process.env.SystemRoot!, 'System32', 'tar.exe') : 'tar', [WIN ? '-acf' : '-czf', archivo, NOMBRE], { cwd: tmp });
const datos = fs.readFileSync(path.join(tmp, archivo));
let huella = '0'.repeat(64);
const s = http.createServer((q, r) => {
  if (q.url === '/latest') return r.writeHead(302, { location: '/tag/v9.9.9' }).end();
  if (q.url === '/download/v9.9.9/checksums.txt') return r.end(`${huella}  ${archivo}\n`);
  if (q.url === `/download/v9.9.9/${archivo}`) return r.end(datos);
  r.writeHead(404).end();
}).listen(0);
await new Promise((r) => s.once('listening', r));
const url = `http://127.0.0.1:${(s.address() as { port: number }).port}`;
const sigue = () => assert.deepEqual([fs.readFileSync(destino, 'utf8'), fs.readdirSync(carpeta)], ['el de antes', [NOMBRE]]);

let r = await correr(url); assert.equal(r.codigo, 1); assert.match(r.salida, /no coincide con el de Google/); sigue();
huella = createHash('sha256').update(datos).digest('hex');
r = await correr(url); assert.equal(r.codigo, 1); assert.match(r.salida, /no arranca/); sigue();
s.closeAllConnections(); s.close();
r = await correr('http://127.0.0.1:9'); assert.equal(r.codigo, 1); assert.match(r.salida, /Umbra funciona igual/); sigue();
console.log('✔ con una huella mala, un programa roto o sin conexión, se queda el que había');

if (process.argv.includes('--real')) {
  r = await correr(); assert.equal(r.codigo, 0, r.salida); assert.match(r.salida, /instalado|actualizado/); console.log(' ', r.salida.trim());
  assert.match(spawnSync(destino, ['--version'], { encoding: 'utf8' }).stdout, /gemini-api \d/); assert.deepEqual(fs.readdirSync(carpeta), [NOMBRE]);
  r = await correr(); assert.match(r.salida, /ya está al día/); console.log(' ', r.salida.trim());
  console.log('✔ baja el de Google, y la segunda vez no baja nada');
}
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
process.exit(0);
