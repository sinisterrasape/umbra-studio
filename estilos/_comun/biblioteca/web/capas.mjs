// Dibuja capas sueltas (subtítulo y elementos añadidos) en PNG transparente. Lo llama edicion.py:  node capas.mjs pedido.json
// pedido: { raiz, web, imagenes, formato, escala, capas: [{ sub, encima }], salida }
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { medidas, paginaCapa } from './pagina.mjs';

const P = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), { W, H } = medidas(P.formato), origen = 'http://umbra.invalid';
const { chromium } = createRequire(path.join(P.raiz, 'apps/server/package.json'))('playwright-core');
let b;
for (const o of [process.env.UMBRA_NAVEGADOR && { executablePath: process.env.UMBRA_NAVEGADOR }, { channel: 'chrome' }, { channel: 'msedge' }, {}].filter(Boolean)) try { b = await chromium.launch({ ...o, args: ['--font-render-hinting=none', '--force-color-profile=srgb'] }); break; } catch { /* el siguiente */ }
if (!b) { console.error('ERROR: no se encuentra Google Chrome ni Microsoft Edge: instala uno de los dos'); process.exit(1); }
try {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: P.escala });
  // Solo archivos del proyecto: ni internet ni otras carpetas.
  await p.route('**/*', (r) => {
    const u = decodeURIComponent(new URL(r.request().url()).pathname), de = u.startsWith('/web/') ? [P.web, u.slice(5)] : u.startsWith('/imagenes/') ? [P.imagenes, u.slice(10)] : null;
    if (!r.request().url().startsWith(origen)) return r.abort();
    if (u === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: paginaCapa(P.formato, path.join(P.web, 'fuentes')) });
    const f = de && path.resolve(de[0], `.${path.sep}${de[1]}`);
    return f?.startsWith(path.resolve(de[0]) + path.sep) && fs.existsSync(f) ? r.fulfill({ path: f, ...(f.endsWith('.js') && { contentType: 'text/javascript' }) }) : r.fulfill({ status: 404 });
  });
  await p.goto(origen); await p.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
  for (const [i, c] of P.capas.entries()) {
    await p.evaluate(async ([c, m]) => {
      const { pintarCapa } = await import('/web/capa.js'); await pintarCapa(c, { ...m, imagen: (a) => `/imagenes/${a}` });
    }, [c, { W, H }]);
    await p.screenshot({ type: 'png', omitBackground: true, path: path.join(P.salida, `${String(i).padStart(5, '0')}.png`) });
  }
} catch (e) { console.error(`ERROR: no se pudieron dibujar los subtítulos y los añadidos: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
await b.close();
