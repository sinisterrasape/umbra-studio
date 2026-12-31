// Cierre inesperado de Umbra: npx tsx test/cierre.test.ts   (en Windows prueba también iniciar.cmd con un programa que se cierra de verdad)
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RAIZ = path.join(import.meta.dirname, '../../..'), WIN = process.platform === 'win32';
const carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cierre-'));
const correr = (cwd: string, codigo: number) => spawnSync(process.execPath, [path.join(RAIZ, 'scripts/cierre.mjs'), String(codigo)], { cwd, encoding: 'utf8' });
const lineas = (r: string) => { const f = path.join(r, 'datos/cierres.log'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n') : []; };
const FALLO = WIN ? -1073740791 : 139;

let r = carpeta();
for (const c of [0, 1, 130, 143, ...(WIN ? [-1073741510] : [])]) assert.equal(correr(r, c).status, 1, `el código ${c} no la reabre`);
assert.equal(lineas(r).length, 0);
console.log('✔ cerrarla, Ctrl+C o un error al arrancar no la reabren ni se anotan');

for (let i = 0; i < 3; i++) assert.equal(correr(r, FALLO).status, 0);
const x = correr(r, FALLO); assert.equal(x.status, 1); assert.match(x.stdout, /4 veces en media hora/); assert.equal(lineas(r).length, 4);
const f = path.join(r, 'datos/cierres.log');
fs.writeFileSync(f, lineas(r).map((l) => new Date(Date.now() - 3_600_000).toISOString() + l.slice(24)).join('\n') + '\n');
assert.equal(correr(r, FALLO).status, 0, 'pasado un rato, vuelve a poder');
console.log('✔ se reabre tres veces en media hora y no más');

r = carpeta(); fs.mkdirSync(path.join(r, 'datos'));
const { default: Base } = await import('better-sqlite3');
const db = new Base(path.join(r, 'datos/plataforma.db'));
db.exec(`CREATE TABLE fases (proyecto_id, nombre, etapa, estado, mensaje); CREATE TABLE trabajos (id, nombre, estado, comando); CREATE TABLE eventos (id, proyecto_id, fase, tipo, datos, ts);
  INSERT INTO fases VALUES ('v1', 'prueba', 'claude', 'en_curso', 'secreto'), ('v2', 'guion', '', 'hecha', ''); INSERT INTO trabajos VALUES (7, 'voz', 'corriendo', 'secreto'); INSERT INTO eventos VALUES (1, 'v1', 'prueba', 'claude', 'secreto', 't')`);
assert.equal(correr(r, FALLO).status, 0);
const d = JSON.parse(lineas(r)[0].slice(25));
assert.deepEqual([d.fases, d.trabajos, d.ultimo.tipo], [[{ proyecto: 'v1', fase: 'prueba', etapa: 'claude' }], [{ id: 7, nombre: 'voz' }], 'claude']);
assert.ok(!lineas(r)[0].includes('secreto'));
assert.equal((db.prepare("SELECT estado FROM fases WHERE proyecto_id = 'v1'").get() as { estado: string }).estado, 'en_curso', 'no toca la base'); db.close();
console.log('✔ anota qué estaba haciendo, sin textos de los vídeos');

if (WIN) {
  // iniciar.cmd entero, con un instalador vacío y un «npm start» que se cierra a la fuerza dos veces y luego acaba bien.
  r = carpeta();
  for (const [n, t] of Object.entries({
    'scripts/instalar.ps1': 'exit 0', 'apps/server/scripts/abrir-navegador.mjs': '', 'node_modules/playwright-core/x': '',
    'package.json': JSON.stringify({ name: 'x', version: '1.0.0', scripts: { start: 'node muere.mjs' } }),
    'muere.mjs': "import fs from 'node:fs'; fs.appendFileSync('veces', 'x'); const n = fs.readFileSync('veces', 'utf8').length; if (n === 1) process.abort(); if (n === 2) process.exit(-1073740791);",
  })) { fs.mkdirSync(path.dirname(path.join(r, n)), { recursive: true }); fs.writeFileSync(path.join(r, n), t); }
  fs.copyFileSync(path.join(RAIZ, 'scripts/cierre.mjs'), path.join(r, 'scripts/cierre.mjs'));
  // Con Umbra abierta de verdad, la comprobación del principio la encontraría: aquí se mira un puerto sin nadie.
  fs.writeFileSync(path.join(r, 'iniciar.cmd'), fs.readFileSync(path.join(RAIZ, 'iniciar.cmd'), 'utf8').replaceAll('localhost:4317', '127.0.0.1:9'));
  const s = spawnSync('cmd.exe', ['/d', '/c', path.join(r, 'iniciar.cmd'), 'auto'], { cwd: r, encoding: 'utf8', input: '\r\n', timeout: 90_000 });
  assert.equal(fs.readFileSync(path.join(r, 'veces'), 'utf8'), 'xxx', s.stdout + s.stderr); assert.equal(lineas(r).length, 2); assert.match(lineas(r)[1], /3221226505 \(0xC0000409\)/);
  assert.match(s.stdout, /La plataforma se ha detenido/);
  console.log('✔ iniciar.cmd la reabre tras un cierre forzado y para cuando se cierra bien');
}
console.log('OK: cierres');
process.exit(0);
