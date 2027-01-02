// La figura de un personaje en una imagen: la misma que se dibuja en los vídeos, para que la IA la compare con las imágenes de la persona.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Browser } from 'playwright-core';
import { ESTILOS_DIR } from '../config.js';
import { rasgosDe, type Ficha } from './rasgos.js';

/** Hace algo con Chrome o Edge y lo cierra. Nulo si no hay ninguno. */
export async function conNavegador<T>(hacer: (n: Browser) => Promise<T>): Promise<T | null> {
  const { chromium } = createRequire(import.meta.url)('playwright-core') as typeof import('playwright-core');
  for (const o of [process.env.UMBRA_NAVEGADOR && { executablePath: process.env.UMBRA_NAVEGADOR }, { channel: 'chrome' }, { channel: 'msedge' }]) if (o) {
    const n = await chromium.launch(o).catch(() => null);
    if (!n) continue;
    try { return await hacer(n); } catch { return null; } finally { await n.close().catch(() => {}); }
  }
  return null;
}
const WEB = path.join(ESTILOS_DIR, '_comun/biblioteca/web'), SITIO = 'http://figura.umbra';
/** De frente, tres cuartos, de lado, de espaldas y la cara. Falso si no se pudo. */
export const retratar = async (f: Ficha, destino: string): Promise<boolean> => !!(await conNavegador(async (n) => {
  const p = await n.newPage({ viewport: { width: 1500, height: 640 } });
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url()), archivo = path.join(WEB, path.basename(u.pathname));
    if (u.origin !== SITIO) return r.abort();
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#fff;font-size:0">' });
    return /^[a-z]+\.js$/.test(path.basename(u.pathname)) && fs.existsSync(archivo) ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(archivo, 'utf8') }) : r.fulfill({ status: 404 });
  });
  await p.goto(`${SITIO}/`);
  await p.evaluate(`import('${SITIO}/figura.js').then(({ figura }) => { for (const q of ${JSON.stringify([...['frente', 'tres', 'perfil', 'espalda'].map((vista) => ({ vista })), { busto: true }])}) { const c = document.createElement('canvas'); c.width = 300; c.height = 640; document.body.append(c); figura(c, ${JSON.stringify(rasgosDe(f))})(q); } })`);
  await p.screenshot({ path: destino }); return true;
}));
