import path from 'node:path';
import Database from 'better-sqlite3';
import { DATOS_DIR } from './config.js';

export const db = new Database(path.join(DATOS_DIR, 'plataforma.db'));
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS proyectos (
  id TEXT PRIMARY KEY, titulo TEXT NOT NULL, estilo TEXT NOT NULL,
  origen TEXT NOT NULL, tipo_origen TEXT NOT NULL, carpeta TEXT NOT NULL,
  fase_actual TEXT, estado TEXT NOT NULL DEFAULT 'nuevo', creado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fases (
  proyecto_id TEXT NOT NULL, nombre TEXT NOT NULL, orden INTEGER NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente', sesion_id TEXT, mensaje TEXT, rondas INTEGER NOT NULL DEFAULT 0,
  actualizado TEXT, PRIMARY KEY (proyecto_id, nombre)
);
CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT, proyecto_id TEXT NOT NULL, fase TEXT, tipo TEXT NOT NULL,
  datos TEXT NOT NULL, ts TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS videos_hechos (proyecto TEXT PRIMARY KEY, fecha TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS eventos_proyecto ON eventos (proyecto_id, id);
CREATE TABLE IF NOT EXISTS trabajos (
  id INTEGER PRIMARY KEY AUTOINCREMENT, proyecto_id TEXT, fase TEXT, nombre TEXT NOT NULL,
  comando TEXT NOT NULL, cwd TEXT NOT NULL, recurso TEXT NOT NULL, estado TEXT NOT NULL,
  codigo INTEGER, log TEXT, resumen TEXT, creado TEXT NOT NULL, inicio TEXT, fin TEXT
);
`);

// Migraciones sencillas (columnas añadidas después de crear la tabla).
for (const sql of ["ALTER TABLE fases ADD COLUMN etapa TEXT", "ALTER TABLE proyectos ADD COLUMN opciones TEXT", "ALTER TABLE proyectos ADD COLUMN motor TEXT", "ALTER TABLE fases ADD COLUMN intentos TEXT"]) {
  try { db.exec(sql); } catch { /* ya existe */ }
}

// Los terminados antes de que existiera la cuenta. Un vídeo cuenta una vez, aunque se reabra o se borre.
db.exec(`INSERT OR IGNORE INTO videos_hechos (proyecto, fecha) SELECT p.id, COALESCE((SELECT MAX(ts) FROM eventos WHERE proyecto_id = p.id AND tipo = 'terminado'), p.creado) FROM proyectos p WHERE p.estado = 'terminado'`);
