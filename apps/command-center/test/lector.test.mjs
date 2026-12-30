import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import Database from 'better-sqlite3';
import { accionDe, leer } from '../lector.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-')), archivo = path.join(dir, 'plataforma.db');
const db = new Database(archivo);
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE proyectos (id TEXT, titulo TEXT, estilo TEXT);
CREATE TABLE fases (proyecto_id TEXT, nombre TEXT, orden INTEGER, estado TEXT, mensaje TEXT, etapa TEXT, actualizado TEXT);
CREATE TABLE eventos (id INTEGER PRIMARY KEY AUTOINCREMENT, proyecto_id TEXT, fase TEXT, tipo TEXT, datos TEXT, ts TEXT);
CREATE TABLE trabajos (id INTEGER PRIMARY KEY AUTOINCREMENT, proyecto_id TEXT, fase TEXT, nombre TEXT, recurso TEXT, estado TEXT, inicio TEXT);
CREATE TABLE productos_tareas (id TEXT, datos TEXT, creado TEXT);
INSERT INTO proyectos VALUES ('a', 'Gatos', 'acuarela'), ('b', 'Sahara', 'isla');`);
test.after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const T = '2026-12-30T10:00:00.000Z', de = (f, id) => f.agentes.find((a) => a.id === id);
const fase = (p, n, estado, etapa) => { db.prepare('DELETE FROM fases WHERE proyecto_id = ? AND nombre = ?').run(p, n); db.prepare('INSERT INTO fases VALUES (?, ?, 0, ?, ?, ?, ?)').run(p, n, estado, 'mensaje', etapa, T); };
const evento = (p, f, tipo, d, ts = T) => db.prepare('INSERT INTO eventos (proyecto_id, fase, tipo, datos, ts) VALUES (?, ?, ?, ?, ?)').run(p, f, tipo, JSON.stringify(d), ts);

test('sin trabajo, todos libres y la Revisora aún no existe', () => {
  const f = leer(archivo);
  assert.deepEqual(f.agentes.filter((a) => a.estado !== 'libre').map((a) => [a.id, a.estado]), [['revisor', 'falta']]);
  assert.equal(f.esperan.length, 0);
});
test('la IA trabaja: el personaje enseña su última acción y no la de una ronda anterior', () => {
  evento('a', 'guion', 'claude', { tipo: 'herramienta', nombre: 'WebSearch', detalle: 'vieja' }, '2026-12-30T09:00:00.000Z');
  fase('a', 'guion', 'en_curso', 'claude');
  assert.equal(de(leer(archivo), 'guionista').texto, 'Trabaja en el guion');
  evento('a', 'guion', 'claude', { tipo: 'herramienta', nombre: 'Write', detalle: 'C:\\x\\guion.json' });
  const f = leer(archivo, Date.parse(T) + 60000);
  assert.equal(de(f, 'guionista').estado, 'trabaja');
  assert.equal(de(f, 'guionista').texto, 'Escribe guion.json');
  assert.equal(de(f, 'director').estado, 'vigila');
});
test('en un render trabaja la máquina, no la IA', () => {
  fase('a', 'guion', 'hecha', 'hecha'); fase('a', 'prueba', 'en_curso', 'local:0');
  db.prepare("INSERT INTO trabajos (proyecto_id, fase, nombre, recurso, estado, inicio) VALUES ('a', 'prueba', 'render', 'gpu', 'corriendo', ?)").run(T);
  evento('a', 'prueba', 'progreso', { texto: 'horizontal baja: 300/900 fotogramas' });
  const f = leer(archivo);
  assert.equal(de(f, 'animador').estado, 'maquina');
  assert.equal(f.maquina.gpu, true);
  assert.equal(Math.round(f.maquina.corriendo[0].avance * 100), 33);
});
test('dos proyectos del mismo oficio: uno en marcha y otro esperándote', () => {
  fase('b', 'prueba', 'esperando', 'aprobar');
  const f = leer(archivo), n = de(f, 'animador');
  assert.deepEqual(n.encargos.map((e) => e.estado), ['maquina', 'espera']);
  assert.equal(f.esperan[0].proyecto, 'Sahara');
  fase('b', 'prueba', 'limite', 'claude');
  assert.equal(leer(archivo).esperan[0].tipo, 'problema');
});
test('Productos pone a trabajar al Autor', () => {
  db.prepare('INSERT INTO productos_tareas VALUES (?, ?, ?)').run('p', JSON.stringify({ estado: 'en_curso', paso: 'Escribiendo el índice' }), T);
  assert.equal(de(leer(archivo), 'autor').texto, 'Escribiendo el índice');
});
test('no modifica la base de datos', () => {
  const antes = [db.pragma('data_version', { simple: true }), db.prepare('SELECT count(*) FROM eventos').pluck().get()];
  leer(archivo);
  assert.deepEqual([db.pragma('data_version', { simple: true }), db.prepare('SELECT count(*) FROM eventos').pluck().get()], antes);
  assert.equal(accionDe('Bash', 'rm -rf x').texto, 'Ejecuta una orden');
});
