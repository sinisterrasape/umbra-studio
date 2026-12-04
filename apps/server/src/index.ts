import { serve } from '@hono/node-server';
import { crearApp } from './api/app.js';
import { PORT } from './config.js';

const app = crearApp();
serve({ fetch: app.fetch, port: PORT, hostname: '127.0.0.1' }, () => {
  console.log(`Plataforma lista en http://localhost:${PORT}`);
});
