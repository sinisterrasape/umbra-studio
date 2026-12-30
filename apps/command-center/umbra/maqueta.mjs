// MAQUETA: cómo quedaría la oficina dentro de Umbra. Usa las pantallas reales de apps/web sin modificarlas,
// con proyectos simulados y datos temporales. No toca tu Umbra, no gasta suscripción y no publica nada.
// Arranque: node apps/command-center/umbra/maqueta.mjs → http://localhost:4329   (Ctrl + C la cierra)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { createServer } from 'vite';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.join(AQUI, '../../..'), WEB = path.join(RAIZ, 'apps/web/src');
const PUERTO = 4329, UMBRA = 4319, OFICINA = 4328;

// --- lo que cambiaría en las pantallas de Umbra, aplicado al vuelo ---
const CAMBIOS = {
  'App.tsx': [
    ["import { Proyectos } from './paginas/Proyectos';", "import { Proyectos } from './paginas/Proyectos';\nimport { IconoOficina, InicioOficina, PaginaOficina, Tira, useSitio, useTeEsperan } from '@oficina';"],
    ['  const ruta = useRuta();\n', '  const ruta = useRuta();\n  const sitio = useSitio(), pendientes = useTeEsperan();\n  const globo = (s: string) => sitio === s && pendientes > 0 && <b className="cuantos" title="Te esperan">{pendientes}</b>;\n'],
    ['if (!seccion) pagina = <Bienvenida />;', "if (!seccion) pagina = sitio === 'inicio' ? <InicioOficina /> : <Bienvenida />;\n  else if (seccion === 'oficina') pagina = <PaginaOficina />;"],
    ["    <>\n      {seccion && <header", "    <>\n      <Tira />\n      {seccion && <header"],
    ["icono: <Icono de=\"inicio\" />, aqui: !seccion },", "icono: <Icono de=\"inicio\" />, aqui: !seccion, extra: globo('inicio') },\n        ...(sitio === 'seccion' ? [{ ruta: '/oficina', nombre: 'Oficina', icono: <IconoOficina />, aqui: seccion === 'oficina', extra: globo('seccion') }] : []),"],
    ["aqui: ['proyectos', 'p'].includes(seccion) },", "aqui: ['proyectos', 'p'].includes(seccion), extra: globo('proyectos') },"],
  ],
  'paginas/Proyectos.tsx': [
    ["import { useEffect, useState } from 'react';", "import { useEffect, useState } from 'react';\nimport { ListaUOficina, Oficina, useEnOficina } from '@oficina';"],
    ['export function Proyectos() {\n', 'export function Proyectos() {\n  const enOficina = useEnOficina();\n'],
    ['+ Nuevo vídeo</a>\n        {!!proyectos', '+ Nuevo vídeo</a>\n        <ListaUOficina />\n        {!enOficina && !!proyectos'],
    ['{!proyectos ? !error', '{enOficina ? <Oficina /> : !proyectos ? !error'],
  ],
};
const oficina = {
  name: 'oficina-en-umbra', enforce: 'pre',
  transform(codigo, id) {
    const nombre = path.relative(WEB, id.split('?')[0]).replaceAll('\\', '/'), cambios = CAMBIOS[nombre];
    if (!cambios) return;
    let s = codigo.replaceAll('\r\n', '\n');
    for (const [a, b] of cambios) { if (s.split(a).length !== 2) throw new Error(`${nombre} ha cambiado y la maqueta no encuentra: ${a}`); s = s.replace(a, () => b); }
    return s;
  },
};
/** Solo se puede mirar, y crear, aprobar o corregir los proyectos simulados. Ni actualizar, ni cuentas, ni publicar. */
const freno = {
  name: 'freno',
  configureServer(s) {
    s.middlewares.use((q, r, sigue) => {
      const ruta = new URL(q.url, 'http://x').pathname, json = (n, o) => { r.writeHead(n, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
      if (ruta === '/api/version') return json(200, { version: 'maqueta', nueva: null, desarrollo: true, estado: 'quieta', mensaje: null, motivo: null });
      if (ruta.startsWith('/api/') && (/conectar|vuelta/.test(ruta) || (q.method !== 'GET' && !ruta.startsWith('/api/proyectos')))) return json(403, { error: 'Esto es una maqueta: aquí no se puede hacer.' });
      sigue();
    });
  },
};

// --- piezas: Umbra simulada, lector de la oficina y proyectos que avanzan solos ---
const hijos = [], lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] }); hijos.push(h); return h; };
process.on('exit', () => hijos.forEach((h) => h.kill()));
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(0));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const lista = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).ok) return; } catch { /* todavía no */ } await espera(250); } throw new Error(`No arranca ${url}`); };

const tsx = createRequire(import.meta.url).resolve('tsx/cli');
const umbra = lanzar([tsx, 'apps/command-center/test/ensayo.mts'], { ENSAYO_SEGUNDOS: process.env.ENSAYO_SEGUNDOS ?? '16' });
const datos = await new Promise((si, no) => { let t = ''; umbra.stdout.on('data', (d) => { t += d; const m = t.match(/Datos del ensayo: (.+?)\r?\n/); if (m) si(m[1]); }); umbra.on('exit', () => no(new Error('La Umbra simulada se ha cerrado'))); });
await lista(`http://localhost:${UMBRA}/api/salud`);
lanzar(['apps/command-center/servidor.mjs'], { PLATAFORMA_DATOS: datos, PLATAFORMA_PORT: String(UMBRA), OFICINA_PORT: String(OFICINA) }).stdout.resume();

const vite = await createServer({
  configFile: false, root: AQUI, publicDir: path.join(RAIZ, 'apps/web/public'), cacheDir: path.join(os.tmpdir(), 'umbra-maqueta-vite'), logLevel: 'warn',
  plugins: [oficina, freno, react()], resolve: { alias: { '@oficina': path.join(AQUI, 'Oficina.jsx') } },
  server: { port: PUERTO, strictPort: true, hmr: false, fs: { allow: [path.join(RAIZ, 'apps'), path.join(RAIZ, '../../../node_modules'), path.join(RAIZ, 'node_modules')] },
    proxy: { '/api/oficina': { target: `http://localhost:${OFICINA}`, changeOrigin: true }, '/api/': `http://localhost:${UMBRA}` } },
});
await vite.listen();
console.log(`Maqueta: http://localhost:${PUERTO}`);

const U = `http://localhost:${UMBRA}/api/proyectos`, mandar = (r, b = {}) => fetch(U + r, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
const TUYO = 'Ejemplo: este lo apruebas tú', TEMAS = ['¿Por qué ronronean los gatos?', 'Lo que vive en el fondo del mar', 'Cómo duermen los pulpos', 'El volcán más grande del mundo', '¿Por qué el cielo es azul?', 'La ciudad perdida del desierto'];
const crear = (t) => mandar('', { estilo: 'ensayo', titulo: t, origen: `Un vídeo de ejemplo: ${t}` });
let n = 0, ultimo = 0; const visto = new Map(), fin = Date.now() + 3 * 3600_000;
while (Date.now() < fin) {
  try {
    const vivos = (await (await fetch(U)).json()).filter((p) => p.estado !== 'terminado');
    if (!vivos.some((p) => p.titulo === TUYO)) await crear(TUYO);
    if (vivos.filter((p) => p.titulo !== TUYO).length < 2 && Date.now() - ultimo > 20_000 && n < 40) { ultimo = Date.now(); await crear(`Ejemplo: ${TEMAS[n++ % TEMAS.length]}`); }
    for (const p of vivos) if (p.estado === 'esperando' && p.titulo !== TUYO) {
      const k = p.id + p.fase_actual; if (!visto.has(k)) visto.set(k, Date.now());
      if (Date.now() - visto.get(k) > 12_000) { visto.set(k, Infinity); await mandar(`/${p.id}/aprobar`); }
    }
  } catch (e) { console.log(e.message); }
  await espera(700);
}
process.exit(0);
