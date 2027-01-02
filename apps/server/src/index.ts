import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { crearApp } from './api/app.js';
import { iniciarVersion } from './actualizar.js';
import { DATOS_DIR, PORT } from './config.js';
import { exigirPermiso } from './acceso.js';
import { claveConexion, iniciarNube } from './nube/conector.js';
import { iniciarDora } from './limpieza/dora.js';
import { iniciarSubidas } from './publisher/subida.js';

// Un fallo inesperado se anota y el servidor sigue vivo: los proyectos en pausa no deben perder su interfaz.
const registro = path.join(DATOS_DIR, 'errores.log');
const anotar = (tipo: string, e: unknown) => {
  const texto = `${new Date().toISOString()} ${tipo}: ${e instanceof Error ? e.stack : String(e)}\n`;
  console.error(texto);
  try { fs.appendFileSync(registro, texto); } catch { /* sin disco: solo consola */ }
};
process.on('uncaughtException', (e) => anotar('uncaughtException', e));
process.on('unhandledRejection', (e) => anotar('unhandledRejection', e));

// Antes de atender nada: sin el permiso del administrador, Umbra arranca cerrada.
exigirPermiso(claveConexion());
const app = crearApp();
const servidor = serve({ fetch: app.fetch, port: PORT, hostname: '127.0.0.1' }, () => {
  console.log(`Umbra Studio by ShadowYield Networks — listo en http://localhost:${PORT}`);
  console.log('Deja esta ventana abierta mientras uses la plataforma (cerrarla la apaga; los proyectos no se pierden).');
  iniciarVersion();
  iniciarNube();
  iniciarSubidas();
  iniciarDora();
});
servidor.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code === 'EADDRINUSE') {
    console.log(`Umbra Studio ya está abierto en http://localhost:${PORT}`);
    process.exit(0);
  }
  anotar('servidor', e);
});
