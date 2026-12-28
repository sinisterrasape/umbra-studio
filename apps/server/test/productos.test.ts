// Productos: fichas, versiones, archivar y borrar, por la API: npx tsx test/productos.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'productos-'));
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos') });
const { crearApp } = await import('../src/api/app.js');
const { db } = await import('../src/db.js');
const app = crearApp();
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, cabeceras = {}) => {
  const r = await app.fetch(new Request(`http://localhost/api/productos${ruta}`, { method: metodo, headers: cabeceras, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) }));
  return { estado: r.status, x: await r.json() as any };
};
const ficha = { titulo: ' Cómo usar Umbra ', idea: 'Una guía', publico: 'Mis conocidos', extension: 'media' };

// Crear y leer; lo que no vale se dice.
const { x: a } = await pedir('POST', '', ficha);
assert.equal(a.titulo, 'Cómo usar Umbra'); assert.equal(a.revision, 1); assert.equal(a.archivado, null);
for (const [mal, dice] of [[{ ...ficha, titulo: '  ' }, /nombre/], [{ ...ficha, titulo: 'x'.repeat(121) }, /120/], [{ ...ficha, idea: 3 }, /texto/], [{ ...ficha, extension: 'enorme' }, /Extensión/], [null, /nombre/]] as const) {
  const r = await pedir('POST', '', mal); assert.equal(r.estado, 400); assert.match(r.x.error, dice);
}
assert.equal((await pedir('GET', '')).x.length, 1);
assert.equal((await pedir('GET', '/pr_nada')).estado, 404);
assert.equal((await pedir('GET', '', undefined, { origin: 'https://otra.web' })).estado, 403);

// Guardar; con otra ventana por medio, no se pisa.
const v1 = await pedir('POST', `/${a.id}/versiones`, { nota: 'Primera' });
assert.deepEqual(v1.x.versiones.map((v: any) => [v.numero, v.nota]), [[1, 'Primera']]);
assert.match((await pedir('POST', `/${a.id}/versiones`, {})).x.error, /versión 1/);
const b = (await pedir('PUT', `/${a.id}`, { ...ficha, idea: 'Otra idea', revision: 1 })).x;
assert.equal(b.revision, 2); assert.equal(b.idea, 'Otra idea');
const pisada = await pedir('PUT', `/${a.id}`, { ...ficha, idea: 'Vieja', revision: 1 });
assert.equal(pisada.estado, 400); assert.match(pisada.x.error, /otra ventana/);
assert.equal((await pedir('GET', `/${a.id}`)).x.producto.idea, 'Otra idea');

// Volver atrás guarda antes lo que había, una sola vez, y se puede deshacer.
let r = (await pedir('POST', `/${a.id}/versiones/1/recuperar`)).x;
assert.equal(r.producto.idea, 'Una guía'); assert.equal(r.producto.revision, 3);
assert.deepEqual(r.versiones.map((v: any) => v.numero), [2, 1]);
r = (await pedir('POST', `/${a.id}/versiones/2/recuperar`)).x;
assert.equal(r.producto.idea, 'Otra idea'); assert.equal(r.versiones.length, 2);
assert.equal((await pedir('POST', `/${a.id}/versiones/9/recuperar`)).estado, 400);

// Copia aparte, sin las versiones; archivar y recuperar.
const copia = (await pedir('POST', `/${a.id}/duplicar`)).x;
assert.equal(copia.titulo, 'Cómo usar Umbra (copia)'); assert.notEqual(copia.id, a.id);
assert.equal((await pedir('GET', `/${copia.id}`)).x.versiones.length, 0);
assert.ok((await pedir('PUT', `/${a.id}/archivado`, { archivado: true })).x.archivado);
assert.equal((await pedir('PUT', `/${a.id}/archivado`, { archivado: false })).x.archivado, null);

// Borrar se lleva sus versiones y nada más.
assert.equal((await pedir('POST', `/${copia.id}/versiones`, {})).estado, 200);
assert.equal((await pedir('DELETE', `/${a.id}`)).estado, 200);
assert.equal((await pedir('DELETE', `/${a.id}`)).estado, 400);
assert.deepEqual((await pedir('GET', '')).x.map((p: any) => p.id), [copia.id]);
assert.deepEqual(db.prepare('SELECT DISTINCT producto_id FROM productos_versiones').all(), [{ producto_id: copia.id }]);
db.close(); fs.rmSync(tmp, { recursive: true, force: true });
console.log('productos: ok');
