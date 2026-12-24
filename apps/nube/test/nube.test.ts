// Prueba real de la web en local (workerd, D1 y R2 de verdad en una carpeta temporal): npm test
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const raiz = path.join(import.meta.dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nube-'));
const wrangler = path.join(raiz, 'node_modules/wrangler/bin/wrangler.js');
const CLAVE = 'clave-de-prueba-de-32-caracteres-o-mas', DUENO = 'dueno@ejemplo.test', ANA = 'ana@ejemplo.test', LUIS = 'luis@ejemplo.test';
const PUERTO = 8799, URL_ = `http://127.0.0.1:${PUERTO}`;
const hijos: ReturnType<typeof spawn>[] = [];
const matar = () => { for (const h of hijos) if (process.platform === 'win32') { try { execFileSync('taskkill', ['/pid', String(h.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* ya cerrado */ } } else h.kill(); };

async function arrancar(puerto: number, vars: Record<string, string>) {
  const h = spawn(process.execPath, [wrangler, 'dev', '--port', String(puerto), '--ip', '127.0.0.1', '--inspector-port', String(puerto + 100), '--persist-to', tmp, '--test-scheduled', '--show-interactive-dev-session=false', ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { cwd: raiz, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } });
  hijos.push(h);
  let salida = '';
  h.stdout!.on('data', (d) => (salida += d)); h.stderr!.on('data', (d) => (salida += d));
  for (let i = 0; i < 80; i++) { try { await fetch(`http://127.0.0.1:${puerto}/api/x`); return; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  throw new Error(`wrangler no arrancó:\n${salida}`);
}
const como = (correo: string | null, extra: Record<string, string> = {}) => async (metodo: string, ruta: string, cuerpo?: unknown) => {
  const r = await fetch(`${URL_}/api${ruta}`, { method: metodo, headers: { ...(correo ? { 'x-umbra-local': correo } : {}), origin: URL_, ...extra }, body: cuerpo === undefined ? undefined : cuerpo instanceof Uint8Array ? cuerpo as BodyInit : JSON.stringify(cuerpo) });
  const t = await r.text();
  let d: any = t; try { d = JSON.parse(t); } catch { /* binario */ }
  return { s: r.status, d, h: r.headers };
};
const dueno = como(DUENO), ana = como(ANA), luis = como(LUIS), pc = como(null, { authorization: `Bearer ${CLAVE}` });
let hechas = 0;
const prueba = async (nombre: string, f: () => Promise<void>) => { await f(); hechas++; console.log(`  ✔ ${nombre}`); };

try {
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'umbra', '--local', '--persist-to', tmp], { cwd: raiz, env: { ...process.env, CI: '1' }, stdio: 'pipe' });
  await arrancar(PUERTO, { MODO_LOCAL: '1', ADMIN_CORREO: DUENO, NODO_CLAVE: CLAVE, TOPE_BYTES: '1000000' });
  const nuevo = (origen = 'Una idea') => ({ estilo: 'demo', titulo: 'T', origen, opciones: { horizontal: true } });
  const sync = (x: object = {}) => pc('POST', '/nodo/sync', { huella: 'h1', estados: [], resultados: [], ...x });

  await prueba('sin identidad no se entra, y el PC necesita su clave', async () => {
    assert.equal((await como(null)('GET', '/estado')).s, 401);
    assert.equal((await como(null)('POST', '/nodo/sync', {})).s, 403);
    assert.equal((await dueno('POST', '/nodo/sync', {})).s, 403);
    assert.equal((await como(null, { authorization: 'Bearer otra' })('POST', '/nodo/sync', {})).s, 403);
  });
  await prueba('otra página no puede dar órdenes', async () => assert.equal((await como(DUENO, { origin: 'https://malo.test' })('POST', '/solicitudes', nuevo())).s, 403));
  await prueba('el PC se conecta y publica el catálogo', async () => {
    assert.equal((await dueno('GET', '/estado')).d.pc.encendido, false);
    assert.equal((await sync()).d.pedirCatalogo, true);
    await pc('PUT', '/nodo/catalogo', { huella: 'h1', catalogo: { estilos: [{ id: 'demo', nombre: 'Demo', entrada: 'idea' }, { id: 'ref', nombre: 'Ref', entrada: 'video' }], grupos: [], idiomas: [] } });
    assert.equal((await sync()).d.pedirCatalogo, false);
    assert.equal((await dueno('GET', '/estado')).d.pc.encendido, true);
  });
  await prueba('links no admitidos', async () => {
    for (const o of ['http://youtube.com/x', 'https://127.0.0.1/x', 'https://youtube.com.malo.test/x', 'https://a@youtube.com/x', 'https://youtube.com:8443/x']) assert.equal((await dueno('POST', '/solicitudes', nuevo(o))).s, 400, o);
    assert.equal((await dueno('POST', '/solicitudes', { ...nuevo(), estilo: 'ref' })).s, 400);
  });

  let deAna = '', mio = '';
  await prueba('sin PC conectado espera, y nunca llega al PC del dueño', async () => {
    deAna = (await ana('POST', '/solicitudes', nuevo())).d.id;
    assert.equal((await ana('GET', `/solicitudes/${deAna}`)).d.estado, 'en_espera');
    assert.equal((await dueno('POST', `/solicitudes/${deAna}/orden`, { tipo: 'aprobar', fase: 'x' })).s, 403);
    assert.deepEqual((await sync()).d.ordenes, []);
  });
  await prueba('cada uno ve solo lo suyo', async () => {
    assert.equal((await luis('GET', `/solicitudes/${deAna}`)).s, 404);
    assert.equal((await luis('POST', `/solicitudes/${deAna}/anular`)).s, 404);
    assert.equal((await luis('DELETE', `/solicitudes/${deAna}`)).s, 404);
    assert.equal((await luis('GET', '/estado')).d.solicitudes.length, 0);
    assert.equal((await dueno('GET', '/estado')).d.solicitudes.length, 1);
  });
  await prueba('máximo 5 solicitudes en cola por persona', async () => {
    const r = await Promise.all(Array.from({ length: 8 }, () => luis('POST', '/solicitudes', nuevo())));
    assert.equal(r.filter((x) => x.s === 201).length, 5);
    assert.equal(r.filter((x) => x.s === 409).length, 3);
  });
  await prueba('lo del dueño va a su PC, y se repite hasta que responde', async () => {
    mio = (await dueno('POST', '/solicitudes', nuevo())).d.id;
    const [o] = (await sync()).d.ordenes;
    assert.equal(o.solicitud, mio); assert.equal(o.tipo, 'crear'); assert.equal(o.datos.origen, 'Una idea');
    assert.equal((await sync()).d.ordenes[0].id, o.id);
    assert.equal((await dueno('POST', `/solicitudes/${mio}/anular`)).s, 409);
    await sync({ resultados: [{ orden: o.id, ok: true, mensaje: null }], estados: [{ solicitud: mio, titulo: 'Ícaro', estado: 'en_marcha', detalle: { fase: 'guion', estado: 'esperando', fases: [] }, documento: { fase: 'guion', titulo: 'Guion', texto: '# Hola' } }] });
    const v = (await dueno('GET', `/solicitudes/${mio}`)).d;
    assert.equal(v.estado, 'en_marcha'); assert.equal(v.titulo, 'Ícaro'); assert.equal(v.documento.texto, '# Hola');
    assert.deepEqual((await sync()).d.ordenes, []);
  });
  await prueba('con el PC apagado se puede anular antes de empezar', async () => {
    const id = (await dueno('POST', '/solicitudes', nuevo())).d.id;
    assert.equal((await dueno('POST', `/solicitudes/${id}/anular`)).s, 200);
    assert.deepEqual((await sync()).d.ordenes, []);
  });
  await prueba('dos pulsaciones no aprueban dos veces', async () => {
    const r = await Promise.all([1, 2, 3].map(() => dueno('POST', `/solicitudes/${mio}/orden`, { tipo: 'aprobar', fase: 'guion' })));
    assert.equal(r.filter((x) => x.s === 200).length, 1);
    const [o] = (await sync()).d.ordenes;
    await sync({ resultados: [{ orden: o.id, ok: false, mensaje: 'Ya iba por otra fase' }] });
    assert.equal((await dueno('GET', `/solicitudes/${mio}`)).d.aviso, 'Ya iba por otra fase');
  });

  const subir = async (ruta: string, tam: number) => {
    const r = await pc('POST', '/nodo/archivos', { solicitud: mio, ruta, tam });
    if (r.s !== 200) return r;
    const p = await pc('PUT', `/nodo/archivos/${r.d.id}/1`, new Uint8Array(tam).map((_, i) => i % 251));
    assert.equal(p.s, 200, JSON.stringify(p.d));
    return { ...(await pc('POST', `/nodo/archivos/${r.d.id}/fin`, { partes: [p.d] })), id: r.d.id as string };
  };
  let video = '';
  await prueba('subir, ver por trozos y descargar', async () => {
    const r = await subir('out/a.mp4', 400_000); assert.equal(r.s, 200); video = (r as { id: string }).id;
    const t = await fetch(`${URL_}/api/archivos/${video}`, { headers: { 'x-umbra-local': DUENO, range: 'bytes=251-255' } });
    assert.equal(t.status, 206); assert.equal(t.headers.get('content-range'), 'bytes 251-255/400000');
    assert.deepEqual([...new Uint8Array(await t.arrayBuffer())], [0, 1, 2, 3, 4]);
    const d = await fetch(`${URL_}/api/archivos/${video}?descargar=1`, { headers: { 'x-umbra-local': DUENO } });
    assert.match(d.headers.get('content-disposition')!, /^attachment/); assert.equal((await d.arrayBuffer()).byteLength, 400_000);
    assert.equal((await ana('GET', `/archivos/${video}`)).s, 404);
    assert.equal((await ana('DELETE', `/archivos/${video}`)).s, 404);
  });
  await prueba('nunca se pasa del tope, ni con subidas a la vez', async () => {
    const r = await Promise.all(['b', 'c', 'd'].map((x) => pc('POST', '/nodo/archivos', { solicitud: mio, ruta: `out/${x}.mp4`, tam: 300_000 })));
    assert.equal(r.filter((x) => x.s === 200).length, 1); assert.equal(r.filter((x) => x.s === 507).length, 2);
    await pc('DELETE', `/nodo/archivos/${r.find((x) => x.s === 200)!.d.id}`);
    assert.equal((await dueno('GET', '/estado')).d.espacio.usado, 400_000);
  });
  await prueba('lleno: avisa, no acepta vídeos y se arregla borrando', async () => {
    assert.equal((await subir('out/grande.mp4', 560_000)).s, 200);
    const e = (await ana('GET', '/estado')).d;
    assert.equal(e.espacio.lleno, true); assert.equal(e.archivos.length, 0);
    assert.equal((await ana('POST', '/solicitudes', nuevo())).s, 507);
    assert.equal((await subir('out/otro.mp4', 100_000)).s, 507);
    assert.equal((await dueno('GET', `/solicitudes/${mio}`)).d.sin_espacio, true);
    assert.equal((await dueno('DELETE', `/archivos/${video}`)).s, 200);
    assert.equal((await dueno('GET', `/archivos/${video}`)).s, 404);
    assert.equal((await ana('POST', '/solicitudes', nuevo())).s, 201);
  });
  await prueba('cada conocido con su PC: solo recibe y toca lo suyo', async () => {
    const conectar = async (quien: typeof ana) => {
      const r = await quien('POST', '/equipo'); assert.equal(r.s, 201);
      const d = JSON.parse(Buffer.from(r.d.codigo.replace('UMBRA-', ''), 'base64').toString()); assert.equal(d.url, URL_);
      return como(null, { authorization: `Bearer ${d.clave}` });
    };
    const vuelta = (p: typeof ana, x: object = {}) => p('POST', '/nodo/sync', { huella: 'h2', estados: [], resultados: [], ...x });
    assert.equal((await dueno('POST', '/equipo')).s, 403);
    const pcAna = await conectar(ana), pcLuis = await conectar(luis);
    // Lo que pidieron antes sale al conectar cada PC, solo hacia el suyo.
    const deLuis = (await luis('GET', '/estado')).d.solicitudes.map((s: any) => s.id).sort();
    assert.deepEqual((await vuelta(pcLuis)).d.ordenes.map((o: any) => o.solicitud).sort(), deLuis);
    assert.equal((await luis('POST', '/solicitudes', nuevo())).s, 409, 'sigue el máximo de 5 sin empezar');
    const os = (await vuelta(pcAna)).d.ordenes;
    assert.equal(os.length, 2); assert.equal(os[0].solicitud, deAna); assert.ok(os.every((o: any) => o.tipo === 'crear'));
    assert.deepEqual((await sync()).d.ordenes, []);
    // El PC de Luis y el del dueño no pueden responder, cambiar ni subir nada de Ana.
    const falso = { resultados: [{ orden: os[0].id, ok: true, mensaje: null }], estados: [{ solicitud: deAna, titulo: 'Robado', estado: 'terminada', detalle: {}, documento: null }] };
    await vuelta(pcLuis, falso); await sync(falso);
    let v = (await ana('GET', `/solicitudes/${deAna}`)).d;
    assert.equal(v.estado, 'enviada'); assert.equal(v.titulo, 'T');
    for (const p of [pcLuis, pc]) assert.equal((await p('POST', '/nodo/archivos', { solicitud: deAna, ruta: 'x.zip', tam: 10 })).s, 404);
    await vuelta(pcAna, { resultados: [{ orden: os[0].id, ok: true, mensaje: null }], estados: [{ solicitud: deAna, titulo: 'De Ana', estado: 'en_marcha', detalle: { fase: 'guion', estado: 'esperando', fases: [] }, documento: null }] });
    v = (await ana('GET', `/solicitudes/${deAna}`)).d; assert.equal(v.titulo, 'De Ana');
    // Solo Ana da órdenes sobre lo suyo.
    assert.equal((await dueno('POST', `/solicitudes/${deAna}/orden`, { tipo: 'aprobar', fase: 'guion' })).s, 403);
    assert.equal((await luis('POST', `/solicitudes/${deAna}/orden`, { tipo: 'aprobar', fase: 'guion' })).s, 404);
    assert.equal((await ana('POST', `/solicitudes/${deAna}/orden`, { tipo: 'aprobar', fase: 'guion' })).s, 200);
    const sube = (await pcAna('POST', '/nodo/archivos', { solicitud: deAna, ruta: 'x.zip', tam: 10 })).d.id;
    for (const p of [pcLuis, pc]) {
      assert.equal((await p('PUT', `/nodo/archivos/${sube}/1`, new Uint8Array(10))).s, 404);
      assert.equal((await p('DELETE', `/nodo/archivos/${sube}`)).s, 404);
      await p('DELETE', `/nodo/solicitudes/${deAna}/archivos`);
    }
    assert.equal((await pcAna('PUT', `/nodo/archivos/${sube}/1`, new Uint8Array(10))).s, 200);
    assert.equal((await pcAna('DELETE', `/nodo/archivos/${sube}`)).s, 200);
    // Con el PC conectado, lo nuevo sale solo, sin permiso del dueño y una sola vez.
    const otra = (await ana('POST', '/solicitudes', nuevo())).d.id;
    assert.equal((await ana('GET', `/solicitudes/${otra}`)).d.estado, 'enviada');
    assert.ok(!(await sync()).d.ordenes.some((o: any) => o.solicitud === otra));
    // El dueño ve lo de Ana, pero solo puede quitarlo de la web cuando ya no está en marcha.
    assert.ok((await dueno('GET', '/estado')).d.solicitudes.some((s: any) => s.id === otra));
    assert.equal((await dueno('DELETE', `/solicitudes/${deAna}`)).s, 409);
    assert.equal((await vuelta(pcAna)).d.ordenes.filter((o: any) => o.solicitud === otra).length, 1);
    // Quién ve qué PC, y desconectar.
    assert.deepEqual((await dueno('GET', '/estado')).d.equipos.map((e: any) => e.correo).sort(), [ANA, LUIS]);
    const e = (await ana('GET', '/estado')).d; assert.deepEqual(e.equipos, []); assert.equal(e.pc.encendido, true);
    assert.equal((await luis('DELETE', `/equipos/${ANA}`)).s, 404);
    const pcAna2 = await conectar(ana);
    assert.equal((await vuelta(pcAna)).s, 403, 'el código anterior deja de valer');
    assert.equal((await vuelta(pcAna2)).s, 200);
    assert.equal((await dueno('DELETE', `/equipos/${ANA}`)).s, 200);
    assert.equal((await vuelta(pcAna2)).s, 403);
  });
  await prueba('la versión nueva sustituye a la vieja', async () => {
    assert.equal((await subir('out/grande.mp4', 1000)).s, 200);
    assert.equal((await dueno('GET', '/estado')).d.espacio.usado, 1000);
  });
  await prueba('lo caducado se borra solo', async () => {
    execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'umbra', '--local', '--persist-to', tmp, '--command', "UPDATE archivos SET caduca = '2020-01-01'"], { cwd: raiz, env: { ...process.env, CI: '1' }, stdio: 'pipe' });
    await fetch(`${URL_}/cdn-cgi/handler/scheduled`);
    for (let i = 0; i < 20 && (await dueno('GET', '/estado')).d.espacio.usado; i++) await new Promise((r) => setTimeout(r, 200));
    assert.equal((await dueno('GET', '/estado')).d.espacio.usado, 0);
  });
  await prueba('sin modo local, las identidades de prueba no sirven', async () => {
    await arrancar(PUERTO + 1, { ADMIN_CORREO: DUENO, NODO_CLAVE: CLAVE });
    const u = `http://127.0.0.1:${PUERTO + 1}/api`;
    assert.equal((await fetch(`${u}/estado`, { headers: { 'x-umbra-local': DUENO } })).status, 503);
    assert.equal((await fetch(`${u}/nodo/sync`, { method: 'POST', headers: { authorization: `Bearer ${CLAVE}` }, body: '{}' })).status, 503);
    assert.equal((await fetch(`${u}/local/entrar?correo=${DUENO}`, { redirect: 'manual' })).status, 404);
  });
  console.log(`OK: ${hechas} pruebas de la web`);
} finally { matar(); try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* workerd aún lo suelta */ } }
process.exit(process.exitCode ?? 0);
