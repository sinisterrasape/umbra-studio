// Actualización de Umbra: el cambio de archivos y su vuelta atrás, y la espera a que terminen los vídeos.
// npx tsx test/actualizar.test.ts
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const APLICAR = path.join(import.meta.dirname, '../../../scripts/aplicar.mjs');
const escribir = (base: string, l: Record<string, string>) => { for (const [r, t] of Object.entries(l)) { fs.mkdirSync(path.dirname(path.join(base, r)), { recursive: true }); fs.writeFileSync(path.join(base, r), t); } };
const ver = (v: string) => JSON.stringify({ version: v, fecha: '2026-01-01', novedades: ['x'] });
const paquete = JSON.stringify({ name: 'x', version: '1.0.0' }), cierre = JSON.stringify({ name: 'x', version: '1.0.0', lockfileVersion: 3, packages: { '': { name: 'x', version: '1.0.0' } } });

/** Una Umbra 1.0 pequeña con la 2.0 descargada al lado. */
function preparar(nueva: Record<string, string> = {}) {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'actualizar-'));
  escribir(r, { 'version.json': ver('1.0'), 'a.txt': 'viejo', 'sobra.txt': 'viejo', 'estilos/mio/x.txt': 'mio', 'package.json': paquete, 'package-lock.json': cierre, 'node_modules/p/i.js': 'viejo', 'proyectos/v/v.txt': 'v', 'datos/d.txt': 'd' });
  const act = path.join(r, 'datos/actualizacion');
  escribir(act, { 'lista.json': '{"a":"2.0"}', 'archivos.json': '["a.txt","sobra.txt","datos/d.txt"]' });
  escribir(path.join(act, 'nueva'), { 'version.json': ver('2.0'), 'a.txt': 'nuevo', 'carpeta/ñandú.txt': 'nuevo', 'datos/d.txt': 'malo', 'proyectos/v/v.txt': 'malo', 'package.json': paquete, 'package-lock.json': cierre, ...nueva });
  return { r, act, leer: (f: string) => (fs.existsSync(path.join(r, f)) ? fs.readFileSync(path.join(r, f), 'utf8') : null),
    correr: (que: string) => { const x = spawnSync(process.execPath, [APLICAR, que], { cwd: r, encoding: 'utf8', env: { ...process.env, UMBRA_SIN_COMPLEMENTOS: '1' } }); assert.equal(x.status, 0, x.stderr); } };
}
type Caso = ReturnType<typeof preparar>;
const intacto = (c: Caso) => { for (const f of ['proyectos/v/v.txt', 'datos/d.txt', 'estilos/mio/x.txt']) assert.ok(['v', 'd', 'mio'].includes(c.leer(f)!), f); };
const esLaVieja = (c: Caso) => {
  intacto(c);
  assert.equal(c.leer('version.json'), ver('1.0')); assert.equal(c.leer('a.txt'), 'viejo'); assert.equal(c.leer('sobra.txt'), 'viejo'); assert.equal(c.leer('carpeta/ñandú.txt'), null); assert.equal(c.leer('node_modules/p/i.js'), 'viejo');
  assert.equal(c.leer('datos/actualizacion/probando.json'), null); assert.match(c.leer('datos/actualizacion/fallo.json')!, /versión anterior/);
};

let c = preparar();
c.correr('aplicar'); intacto(c);
assert.equal(c.leer('a.txt'), 'nuevo'); assert.equal(c.leer('sobra.txt'), null); assert.equal(c.leer('carpeta/ñandú.txt'), 'nuevo'); assert.equal(c.leer('node_modules/p/i.js'), 'viejo', 'sin piezas nuevas no se reinstala');
assert.equal(c.leer('datos/actualizacion/lista.json'), null);
c.correr('arranque'); c.correr('arranque'); assert.equal(c.leer('a.txt'), 'nuevo', 'cerrar la ventana al abrir no es un fallo');
c.correr('arranque'); esLaVieja(c);
console.log('✔ cambia los archivos, respeta lo de la persona y vuelve atrás si no abre');

c = preparar({ 'package-lock.json': '{ roto' }); c.correr('aplicar'); esLaVieja(c);
console.log('✔ sin conexión o con piezas rotas, vuelve a la anterior con sus piezas');

c = preparar(); c.correr('aplicar');
const p = path.join(c.act, 'probando.json'); fs.writeFileSync(p, JSON.stringify({ ...JSON.parse(fs.readFileSync(p, 'utf8')), listo: false }));
c.correr('arranque'); esLaVieja(c);
console.log('✔ ventana cerrada a mitad del cambio: vuelve a la anterior');

c = preparar(); fs.mkdirSync(path.join(c.r, '.git')); c.correr('aplicar'); assert.equal(c.leer('a.txt'), 'viejo');
console.log('✔ nunca escribe encima de una copia de desarrollo');

// El servidor: en la copia de desarrollo solo se vuelve a abrir, y espera a que termine lo que esté haciendo.
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'actualizar-datos-'));
Object.assign(process.env, { PLATAFORMA_DATOS: datos, PLATAFORMA_PROYECTOS: path.join(datos, 'proyectos') });
delete process.env.UMBRA_LANZADOR;
const { crearApp } = await import('../src/api/app.js');
const { mayor, resumenVersion, actualizar } = await import('../src/actualizar.js');
const { encolar } = await import('../src/jobs/cola.js');
assert.ok(mayor('1.10', '1.9')); assert.ok(mayor('2.0', '1.9.9')); assert.ok(!mayor('1.1', '1.1.0')); assert.ok(!mayor('1.0', '1.1'));
const app = crearApp(), pedir = (cab = {}) => app.request('/api/version/actualizar', { method: 'POST', headers: cab });
assert.equal((await pedir({ origin: 'https://malo.test' })).status, 403);
assert.equal((await (await pedir()).json() as { estado: string }).estado, 'error'); assert.match(resumenVersion().mensaje!, /iniciar\.cmd/);
process.env.UMBRA_LANZADOR = '1';
const marca = path.join(datos, 'actualizacion', fs.existsSync(path.join(import.meta.dirname, '../../../.git')) ? 'reiniciar' : 'lista.json');
if (marca.endsWith('reiniciar')) {
  let salio = false; process.exit = (() => { salio = true; }) as never;
  const trabajo = encolar({ nombre: 'vídeo', comando: [process.execPath, '-e', 'setTimeout(()=>{},2500)'], cwd: datos });
  actualizar(); actualizar();
  assert.equal(resumenVersion().estado, 'esperando'); assert.ok(!fs.existsSync(marca));
  await trabajo; assert.ok(!salio, 'no se cierra con un vídeo a medias');
  for (let i = 0; i < 50 && !salio; i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(salio); assert.ok(fs.existsSync(marca)); assert.equal(resumenVersion().estado, 'reiniciando');
  console.log('✔ espera a que termine el vídeo antes de cerrarse');
}
console.log('OK: actualización');
(process as unknown as { reallyExit(n: number): never }).reallyExit(0);
