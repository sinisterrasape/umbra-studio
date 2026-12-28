import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const aqui = import.meta.dirname, estilos = path.join(aqui, '../../estilos'), dist = path.join(aqui, 'dist');

/** App instalable (publico/), miniaturas de los estilos (mini/<id>.jpg) y cabeceras de seguridad de la página. */
const extras: Plugin = {
  name: 'umbra-extras',
  closeBundle() {
    fs.cpSync(path.join(aqui, 'publico'), dist, { recursive: true });
    const mini = path.join(dist, 'mini');
    fs.mkdirSync(mini, { recursive: true });
    for (const d of fs.readdirSync(estilos)) {
      const f = path.join(estilos, d, 'estilo.json');
      if (!fs.existsSync(f)) continue;
      const e = JSON.parse(fs.readFileSync(f, 'utf8')) as { id: string; miniatura?: string };
      const m = e.miniatura && path.join(estilos, d, e.miniatura);
      if (m && fs.existsSync(m)) fs.copyFileSync(m, path.join(mini, `${e.id}.jpg`));
    }
    for (const g of JSON.parse(fs.readFileSync(path.join(estilos, 'grupos.json'), 'utf8')) as { id: string; miniatura?: string }[]) {
      const m = g.miniatura && path.join(estilos, g.miniatura);
      if (m && fs.existsSync(m)) fs.copyFileSync(m, path.join(mini, `grupo-${g.id}.jpg`));
    }
    // Lo que pinta los subtítulos del editor: el mismo código y las mismas fuentes que el vídeo final.
    const capa = path.join(dist, 'capa'), web = path.join(estilos, '_comun/biblioteca/web');
    fs.mkdirSync(capa, { recursive: true });
    fs.copyFileSync(path.join(web, 'capa.js'), path.join(capa, 'capa.js'));
    fs.cpSync(path.join(web, 'fuentes'), path.join(capa, 'fuentes'), { recursive: true });
    fs.writeFileSync(path.join(capa, 'editor.js'), "import * as capa from './capa.js';\nwindow.capa = capa;\ndocument.fonts.ready.then(() => parent.postMessage('capa-lista', location.origin));\n");
    fs.writeFileSync(path.join(dist, '_headers'), `/*
  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; media-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: same-origin
`);
  },
};

/** Las pantallas son las del PC (apps/web). Aquí hablan con la web: lugar.ts sustituye a su api.ts, sonido.ts y lugar.ts. */
const pantallas: Plugin = {
  name: 'umbra-pantallas',
  enforce: 'pre',
  resolveId: (id, de) => (/^\.\.?\/(api|lugar|sonido)$/.test(id) && de?.replaceAll('\\', '/').includes('/apps/web/src/') ? path.join(aqui, 'web/src/lugar.ts') : null),
};

export default defineConfig({
  root: path.join(aqui, 'web'),
  publicDir: path.join(aqui, '../web/public'),
  build: { outDir: dist, emptyOutDir: true },
  // El aspecto (estilos.css, Bloques) es el de apps/web; React, el de aquí.
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [pantallas, react(), extras],
});
