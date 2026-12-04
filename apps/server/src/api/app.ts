import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { comprobarHerramientas } from '../herramientas.js';
import { PROYECTOS_DIR, WEB_DIST } from '../config.js';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json',
};

export function crearApp() {
  const app = new Hono();

  app.get('/api/herramientas', async (c) => c.json({ herramientas: await comprobarHerramientas(), carpetaProyectos: PROYECTOS_DIR }));

  // Interfaz web compilada (SPA)
  app.get('*', (c) => {
    const rel = decodeURIComponent(new URL(c.req.url).pathname).replace(/^\/+/, '');
    let f = path.join(WEB_DIST, rel);
    if (!f.startsWith(WEB_DIST) || !rel || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(WEB_DIST, 'index.html');
    if (!fs.existsSync(f)) return c.text('Falta compilar la interfaz: npm run build', 500);
    return new Response(fs.readFileSync(f), { headers: { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' } });
  });

  return app;
}
