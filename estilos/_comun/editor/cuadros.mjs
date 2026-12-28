// Fotogramas sueltos de una composición de Remotion, con las librerías del propio vídeo:  node cuadros.mjs COMPOSICION ESCALA CARPETA 120 480 …
import { createRequire } from 'node:module';
import path from 'node:path';

const [id, escala, salida, ...ns] = process.argv.slice(2), mia = createRequire(path.resolve('package.json')), cli = createRequire(mia.resolve('@remotion/cli'));
const { bundle } = cli('@remotion/bundler'), { renderStill, selectComposition, openBrowser } = cli('@remotion/renderer'), chromiumOptions = { gl: 'angle' };
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') }), puppeteerInstance = await openBrowser('chrome', { chromiumOptions });
const composition = await selectComposition({ serveUrl, id, chromiumOptions, puppeteerInstance });
for (const [i, n] of ns.entries()) await renderStill({ composition, serveUrl, puppeteerInstance, frame: Math.min(Number(n), composition.durationInFrames - 1), output: path.join(salida, `${String(i).padStart(5, '0')}.png`), imageFormat: 'png', scale: Number(escala), chromiumOptions });
await puppeteerInstance.close({ silent: true });
process.exit(0);
