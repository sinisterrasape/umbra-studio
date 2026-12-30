// Command Center de Umbra: PRUEBA AISLADA. Solo mira: lee la base de datos de Umbra y la enseña como una oficina.
// Arranque: node apps/command-center/servidor.mjs → http://localhost:4327
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { leer, vacia } from './lector.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = Number(process.env.OFICINA_PORT ?? 4327);
const UMBRA = Number(process.env.PLATAFORMA_PORT ?? 4317);

/** La carpeta «datos» de la Umbra principal: la primera con base de datos, subiendo desde aquí. */
function buscarDatos() {
  if (process.env.PLATAFORMA_DATOS) return process.env.PLATAFORMA_DATOS;
  for (let d = AQUI; d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, 'datos', 'plataforma.db'))) return path.join(d, 'datos');
  return path.join(AQUI, '../../datos');
}
const ARCHIVO = path.join(buscarDatos(), 'plataforma.db');

/** ¿Hay alguien en el puerto de Umbra? Solo se abre y se cierra la conexión, no se le pide nada. */
const abierta = () => new Promise((si) => {
  const s = net.connect({ port: UMBRA, host: '127.0.0.1' });
  const fin = (v) => { s.destroy(); si(v); };
  s.setTimeout(700, () => fin(false)); s.once('connect', () => fin(true)); s.once('error', () => fin(false));
});

let foto = vacia(), estado = { umbra: 'buscando', aviso: null }, texto = '';
const oyentes = new Set();
async function mirar() {
  // Con Umbra cerrada no se tocan sus archivos.
  if (!(await abierta())) { estado = { umbra: 'cerrada', aviso: null }; foto = { ...vacia(), actividad: foto.actividad }; }
  else try { foto = leer(ARCHIVO); estado = { umbra: 'abierta', aviso: null }; }
  catch (e) { estado = { umbra: 'abierta', aviso: e.code === 'SQLITE_BUSY' ? null : `No puedo leer los datos de Umbra: ${e.message}` }; }
  const nuevo = JSON.stringify({ ...estado, puerto: UMBRA, ...foto });
  if (nuevo !== texto) { texto = nuevo; for (const r of oyentes) r.write(`data: ${texto}\n\n`); }
}
async function vigilar() { try { await mirar(); } finally { setTimeout(vigilar, 1000); } }

const js = buildSync({ entryPoints: [path.join(AQUI, 'web/index.js')], bundle: true, minify: true, format: 'esm', charset: 'utf8', write: false }).outputFiles[0].contents;
const PAGINAS = { '/': ['web/index.html', 'text/html'], '/estilos.css': ['web/estilos.css', 'text/css'] };
const propios = new Set([`localhost:${PUERTO}`, `127.0.0.1:${PUERTO}`]);

http.createServer((q, r) => {
  // Solo este PC y solo mirar: ninguna otra web puede leerlo y no hay ninguna orden que recibir.
  if (!propios.has(q.headers.host ?? '')) { r.writeHead(403).end(); return; }
  if (q.method !== 'GET') { r.writeHead(405).end(); return; }
  const ruta = new URL(q.url, 'http://x').pathname;
  const cab = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'" };
  if (ruta === '/api/oficina') {
    r.writeHead(200, { ...cab, 'content-type': 'text/event-stream' });
    r.write(`data: ${texto || JSON.stringify({ ...estado, puerto: UMBRA, ...foto })}\n\n`);
    oyentes.add(r); q.on('close', () => oyentes.delete(r));
  } else if (ruta === '/oficina.js') r.writeHead(200, { ...cab, 'content-type': 'text/javascript; charset=utf-8' }).end(js);
  else if (PAGINAS[ruta]) r.writeHead(200, { ...cab, 'content-type': `${PAGINAS[ruta][1]}; charset=utf-8` }).end(fs.readFileSync(path.join(AQUI, PAGINAS[ruta][0])));
  else r.writeHead(404, cab).end();
}).on('error', (e) => { console.log(e.code === 'EADDRINUSE' ? `La oficina ya está abierta en http://localhost:${PUERTO}` : e.message); process.exit(e.code === 'EADDRINUSE' ? 0 : 1); }).listen(PUERTO, '127.0.0.1', () => console.log(`Oficina de prueba: http://localhost:${PUERTO}  (mira ${ARCHIVO}, solo lectura)`));
vigilar();
