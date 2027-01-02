// Prueba real de la web en local (workerd, D1 y R2 de verdad en una carpeta temporal): npm test
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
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
const claveAvisos = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });

/** Un celular de mentira: recibe los avisos y los descifra como lo haría el navegador (RFC 8291). */
function celular() {
  const ecdh = crypto.createECDH('prime256v1'), auth = crypto.randomBytes(16); ecdh.generateKeys();
  const recibidos: any[] = []; let codigo = 201;
  const s = http.createServer((q, r) => {
    const t: Buffer[] = []; q.on('data', (d) => t.push(d)); q.on('end', () => {
      const b = Buffer.concat(t), salt = b.subarray(0, 16), suya = b.subarray(21, 86);
      const hk = (k: Buffer, sal: Buffer, info: Buffer, n: number) => Buffer.from(crypto.hkdfSync('sha256', k, sal, info, n));
      const ikm = hk(ecdh.computeSecret(suya), auth, Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), suya]), 32);
      const d = crypto.createDecipheriv('aes-128-gcm', hk(ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hk(ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
      d.setAuthTag(b.subarray(-16));
      const claro = Buffer.concat([d.update(b.subarray(86, -16)), d.final()]);
      assert.equal(claro.at(-1), 2); assert.equal(b[20], 65);
      const [, jwt, k] = q.headers.authorization!.match(/^vapid t=(\S+), k=(\S+)$/)!, [h, c, f] = jwt.split('.');
      const publica = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: claveAvisos.x, y: claveAvisos.y }, format: 'jwk' });
      assert.ok(crypto.verify('sha256', Buffer.from(`${h}.${c}`), { key: publica, dsaEncoding: 'ieee-p1363' }, Buffer.from(f, 'base64url')), 'firma');
      assert.equal(JSON.parse(Buffer.from(c, 'base64url').toString()).aud, `http://${q.headers.host}`); assert.equal(Buffer.from(k, 'base64url').length, 65);
      recibidos.push(JSON.parse(claro.subarray(0, -1).toString())); r.statusCode = codigo; r.end();
    });
  });
  return { recibidos, desinstalar: () => { codigo = 410; }, cerrar: () => s.close(),
    abrir: () => new Promise<object>((ok) => s.listen(0, '127.0.0.1', () => ok({ endpoint: `http://127.0.0.1:${(s.address() as { port: number }).port}/x`, keys: { p256dh: ecdh.getPublicKey('base64url'), auth: auth.toString('base64url') } }))) };
}
const llegan = async (l: unknown[], n: number) => { for (let i = 0; i < 40 && l.length < n; i++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 200)); assert.equal(l.length, n); };
const APP = JSON.stringify({ installed: { client_id: 'umbra-app', client_secret: 'secreto-de-app' } });
const firma = crypto.generateKeyPairSync('ed25519');
let hechas = 0;
const prueba = async (nombre: string, f: () => Promise<void>) => { await f(); hechas++; console.log(`  ✔ ${nombre}`); };

try {
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'umbra', '--local', '--persist-to', tmp], { cwd: raiz, env: { ...process.env, CI: '1' }, stdio: 'pipe' });
  await arrancar(PUERTO, { MODO_LOCAL: '1', ADMIN_CORREO: DUENO, NODO_CLAVE: CLAVE, TOPE_BYTES: '1000000', AVISOS_CLAVE: JSON.stringify(claveAvisos), YOUTUBE_APP: APP, PERMISO_CLAVE: JSON.stringify(firma.privateKey.export({ format: 'jwk' })) });
  const nuevo = (origen = 'Una idea') => ({ estilo: 'demo', titulo: 'T', origen, opciones: { horizontal: true } });
  const sync = (x: object = {}) => pc('POST', '/nodo/sync', { huella: 'h1', estados: [], resultados: [], ...x });

  await prueba('sin identidad no se entra, y el PC necesita su clave', async () => {
    assert.equal((await como(null)('GET', '/estado')).s, 401);
    assert.equal((await como(null)('POST', '/nodo/sync', {})).s, 403);
    assert.equal((await dueno('POST', '/nodo/sync', {})).s, 403);
    assert.equal((await como(null, { authorization: 'Bearer otra' })('POST', '/nodo/sync', {})).s, 403);
  });
  await prueba('cualquiera pide acceso, pero solo entra quien acepta el dueño', async () => {
    const cerrado = async (q: typeof ana) => { for (const [m, r, b] of [['GET', '/estado'], ['GET', '/catalogo'], ['POST', '/solicitudes', {}], ['POST', '/equipo'], ['GET', '/archivos/x'], ['GET', '/avisos'], ['POST', '/avisos', {}], ['PUT', '/cuenta', { nombre: 'Colado', color: 'cian' }], ['DELETE', '/cuenta']] as [string, string, unknown?][]) assert.equal((await q(m, r, b)).s, 403, `${m} ${r}`); };
    await cerrado(ana);
    assert.equal((await ana('GET', '/cuenta')).d.estado, 'nuevo');
    assert.equal((await ana('GET', '/usuarios')).s, 403);
    for (const nombre of ['', 'a', 'x'.repeat(21), '<b>hola</b>', 5]) assert.equal((await ana('POST', '/cuenta/solicitar', { nombre })).s, 400, String(nombre));
    assert.equal((await ana('POST', '/cuenta/solicitar', { nombre: ' Ána  P ', mensaje: 'Hola', estado: 'activo' })).s, 201);
    assert.equal((await ana('POST', '/cuenta/solicitar', { nombre: 'Otra' })).s, 409);
    assert.equal((await luis('POST', '/cuenta/solicitar', { nombre: 'ana p' })).s, 409, 'nadie se hace pasar por otro');
    assert.equal((await luis('POST', '/cuenta/solicitar', { nombre: 'Luis' })).s, 201);
    assert.equal((await ana('GET', '/cuenta')).d.estado, 'pendiente'); await cerrado(ana);
    for (const q of [ana, luis]) { assert.equal((await q('PUT', `/usuarios/${ANA}`, { estado: 'activo' })).s, 403); }
    assert.equal((await dueno('GET', '/cuenta')).d.espera, 2);
    const l = (await dueno('GET', '/usuarios')).d; assert.deepEqual(l.map((x: any) => x.nombre).sort(), ['Luis', 'Ána P']); assert.equal(l.find((x: any) => x.correo === ANA).mensaje, 'Hola');
    for (const x of [ANA, LUIS]) assert.equal((await dueno('PUT', `/usuarios/${x}`, { estado: 'activo' })).s, 200);
    assert.equal((await ana('GET', '/estado')).s, 200); assert.equal((await ana('GET', '/cuenta')).d.estado, 'activo');
    assert.equal((await ana('GET', '/usuarios')).s, 404); assert.equal((await ana('PUT', `/usuarios/${LUIS}`, { estado: 'bloqueado' })).s, 404); assert.equal((await ana('DELETE', `/usuarios/${LUIS}`)).s, 404);
    for (const [m, b] of [['PUT', { estado: 'bloqueado' }], ['DELETE', undefined]] as const) assert.equal((await dueno(m, `/usuarios/${DUENO}`, b)).s, 404, 'el dueño no puede quedarse fuera');
    assert.equal((await dueno('DELETE', '/cuenta')).s, 403);
    assert.equal((await ana('PUT', '/cuenta', { nombre: 'Luis', color: 'rosa' })).s, 409); assert.equal((await ana('PUT', '/cuenta', { nombre: 'Ana', color: 'x' })).s, 400);
    assert.equal((await ana('PUT', '/cuenta', { nombre: 'Ana', color: 'rosa' })).s, 200);
    const c = (await ana('GET', '/cuenta')).d; assert.equal(c.nombre, 'Ana'); assert.equal(c.color, 'rosa');
  });
  await prueba('otra página no puede dar órdenes', async () => assert.equal((await como(DUENO, { origin: 'https://malo.test' })('POST', '/solicitudes', nuevo())).s, 403));
  await prueba('el PC se conecta y publica el catálogo', async () => {
    assert.equal((await dueno('GET', '/estado')).d.pc.encendido, false);
    assert.equal((await sync()).d.pedirCatalogo, true);
    await pc('PUT', '/nodo/catalogo', { huella: 'h1', catalogo: { estilos: [{ id: 'demo', nombre: 'Demo', entrada: 'idea' }, { id: 'ref', nombre: 'Ref', entrada: 'video' }], grupos: [], idiomas: [] } });
    assert.equal((await sync()).d.pedirCatalogo, false);
    assert.equal((await dueno('GET', '/estado')).d.pc.encendido, true);
  });
  await prueba('el PC del dueño ve a las personas y contesta solicitudes, nada más', async () => {
    const leo = como('leo@ejemplo.test'), ruta = '/nodo/personas/leo@ejemplo.test';
    assert.equal((await leo('POST', '/cuenta/solicitar', { nombre: 'Leo' })).s, 201);
    assert.equal((await sync()).d.esperan, 1);
    const l = (await pc('GET', '/nodo/personas')).d; assert.ok(!l.some((x: any) => x.correo === DUENO)); assert.equal(l.find((x: any) => x.nombre === 'Leo').estado, 'pendiente');
    assert.equal((await pc('PUT', ruta, { estado: 'nuevo' })).s, 400); assert.equal((await pc('PUT', ruta, { estado: 'activo' })).s, 200);
    assert.equal((await leo('GET', '/estado')).s, 200); assert.equal((await sync()).d.esperan, 0);
    assert.equal((await pc('PUT', ruta, { estado: 'bloqueado' })).s, 409, 'desde el PC no se quita el acceso');
    assert.equal((await pc('DELETE', ruta)).s, 401);
    // El PC de un conocido no ve a nadie ni decide.
    const { codigo } = (await leo('POST', '/equipo')).d, clave = JSON.parse(Buffer.from(codigo.slice(6), 'base64').toString()).clave, suyo = como(null, { authorization: `Bearer ${clave}` });
    assert.equal((await suyo('POST', '/nodo/sync', { huella: 'x', estados: [], resultados: [] })).d.esperan, undefined);
    assert.equal((await suyo('GET', '/nodo/personas')).s, 404); assert.equal((await suyo('PUT', ruta, { estado: 'activo' })).s, 404);
    assert.equal((await pc('GET', '/nodo/personas')).d.find((x: any) => x.nombre === 'Leo').encendido, true);
    assert.equal((await dueno('DELETE', '/usuarios/leo@ejemplo.test')).s, 200);
  });
  await prueba('versión: cada uno ve la suya y solo actualiza su PC', async () => {
    const ultima = JSON.parse(fs.readFileSync(path.join(raiz, '../../version.json'), 'utf8')).version as string;
    const con = (version: object | undefined) => sync({ version }), umbra = async () => (await dueno('GET', '/estado')).d.pc.umbra;
    const vieja = { version: '1.0.1', estado: 'quieta', mensaje: null, pendiente: true };
    await con(undefined); assert.equal((await umbra()).estado, 'manual'); assert.equal((await dueno('POST', '/equipo/actualizar')).s, 409);
    assert.equal((await con({ version: '<b>', estado: 'x' })).s, 200); assert.equal((await umbra()).estado, 'manual');
    assert.equal((await con({ ...vieja, version: ultima, pendiente: false })).d.actualizar, false); assert.equal((await umbra()).estado, 'al_dia');
    assert.equal((await con(vieja)).d.actualizar, false); assert.equal((await umbra()).estado, 'vieja');
    assert.equal((await ana('POST', '/equipo/actualizar')).s, 409, 'sin PC propio no hay nada que actualizar'); assert.equal((await umbra()).estado, 'vieja');
    assert.equal((await dueno('POST', '/equipo/actualizar')).s, 200); assert.equal((await umbra()).estado, 'pedida');
    assert.equal((await con(vieja)).d.actualizar, true); assert.equal((await con(vieja)).d.actualizar, true, 'se repite hasta que el PC lo cuenta');
    assert.equal((await con({ ...vieja, estado: 'esperando' })).s, 200); assert.equal((await umbra()).estado, 'en_marcha');
    await con({ ...vieja, estado: 'error', mensaje: 'Falló' }); const e = await umbra(); assert.equal(e.estado, 'error'); assert.equal(e.mensaje, 'Falló');
    assert.equal((await con({ ...vieja, estado: 'error' })).d.actualizar, false, 'un fallo no se repite solo');
    await dueno('POST', '/equipo/actualizar'); assert.equal((await con({ ...vieja, estado: 'error' })).d.actualizar, true, 'reintentar llega al PC');
    await con({ ...vieja, version: ultima, pendiente: false }); assert.equal((await umbra()).estado, 'al_dia');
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
  await prueba('traer al celular: solo lo que hay en su ordenador, y dura un día', async () => {
    const estado = (enPc: object[], estado = 'terminada') => sync({ estados: [{ solicitud: mio, titulo: 'Ícaro', estado, detalle: { fase: 'entrega', estado: 'esperando', enPc, fases: [] }, documento: null }] });
    await estado([{ ruta: 'final.mp4', tam: 1000, pedido: false }]);
    const traer = (quien: typeof ana, ruta: string) => quien('POST', `/solicitudes/${mio}/orden`, { tipo: 'traer', ruta });
    assert.equal((await traer(dueno, '../../datos/nube.json')).s, 404);
    assert.equal((await traer(ana, 'final.mp4')).s, 404);
    assert.equal((await traer(dueno, 'final.mp4')).s, 200);
    const [o] = (await sync()).d.ordenes;
    assert.equal(o.tipo, 'traer'); assert.equal(o.datos.ruta, 'final.mp4');
    await sync({ resultados: [{ orden: o.id, ok: true, mensaje: null }] });
    const r = await pc('POST', '/nodo/archivos', { solicitud: mio, ruta: 'final.mp4', tam: 10, dias: 1 });
    const a = (await dueno('GET', `/solicitudes/${mio}`)).d.archivos.find((x: any) => x.id === r.d.id);
    assert.equal(Math.round((Date.parse(a.caduca) - Date.parse(a.creado)) / 36e5), 24);
    await pc('DELETE', `/nodo/archivos/${r.d.id}`);
  });
  await prueba('avisos: cifrados, solo a su dueño y una vez por cambio', async () => {
    const suyo = celular(), otro = celular(), aparato = await suyo.abrir(), deOtro = await otro.abrir();
    assert.match((await dueno('GET', '/avisos')).d.clave, /^[\w-]{87}$/);
    for (const endpoint of ['https://malo.test/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.malo.test/x', 'https://192.168.1.1/x']) assert.equal((await dueno('POST', '/avisos', { ...aparato, endpoint })).s, 400, endpoint);
    assert.equal((await dueno('POST', '/avisos', aparato)).s, 201);
    assert.equal((await ana('POST', '/avisos', deOtro)).s, 201);
    const id = (await dueno('POST', '/solicitudes', nuevo())).d.id;
    const marcha = (fase: string, e: string, estado = 'en_marcha') => sync({ estados: [{ solicitud: id, titulo: 'Ícaro', estado, detalle: { fase, estado: e, fases: [{ nombre: 'guion', titulo: 'Guion' }] }, documento: null }] });
    await marcha('guion', 'en_curso'); await marcha('guion', 'esperando'); await llegan(suyo.recibidos, 1);
    assert.deepEqual(suyo.recibidos[0], { id, titulo: 'Ícaro', texto: 'Te toca revisar: Guion.' });
    await marcha('guion', 'esperando'); await marcha('entrega', 'en_curso'); await marcha('entrega', 'limite'); await llegan(suyo.recibidos, 2);
    assert.match(suyo.recibidos[1].texto, /límite/);
    await marcha('entrega', 'esperando', 'terminada'); await marcha('entrega', 'esperando', 'terminada'); await llegan(suyo.recibidos, 3);
    assert.equal(suyo.recibidos[2].texto, 'Tu vídeo está terminado.');
    const r = await pc('POST', '/nodo/archivos', { solicitud: id, ruta: 'final.mp4', tam: 10, dias: 1 });
    const p = await pc('PUT', `/nodo/archivos/${r.d.id}/1`, new Uint8Array(10));
    await pc('POST', `/nodo/archivos/${r.d.id}/fin`, { partes: [p.d] }); await llegan(suyo.recibidos, 4);
    assert.match(suyo.recibidos[3].texto, /final\.mp4/);
    assert.equal((await dueno('DELETE', `/archivos/${r.d.id}`)).s, 200);
    assert.equal(otro.recibidos.length, 0);
    assert.equal((await como('eva@ejemplo.test')('POST', '/cuenta/solicitar', { nombre: 'Eva' })).s, 201); await llegan(suyo.recibidos, 5);
    assert.deepEqual(suyo.recibidos.pop(), { ruta: '#/usuarios', titulo: 'Eva quiere entrar', texto: 'eva@ejemplo.test' });
    assert.equal((await ana('POST', '/avisos/quitar', { endpoint: (aparato as any).endpoint })).s, 200);
    assert.equal((await dueno('POST', '/avisos/probar')).s, 200, 'nadie quita el aparato de otro'); await llegan(suyo.recibidos, 5);
    suyo.desinstalar();
    assert.equal((await dueno('POST', '/avisos/probar')).s, 409); await llegan(suyo.recibidos, 6);
    assert.equal((await dueno('POST', '/avisos/probar')).s, 409); await llegan(suyo.recibidos, 6);
    suyo.cerrar(); otro.cerrar();
  });
  await prueba('Publisher: el celular ve lo suyo, manda órdenes una vez y avisa de cada cambio una vez', async () => {
    const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 1)]), foto64 = JPG.toString('base64');
    assert.equal((await luis('DELETE', `/equipos/${LUIS}`)).s, 200);
    assert.equal((await luis('GET', '/publisher/publicaciones')).s, 409, 'sin PC');
    const d = JSON.parse(Buffer.from((await luis('POST', '/equipo')).d.codigo.replace('UMBRA-', ''), 'base64').toString()), pcLuis = como(null, { authorization: `Bearer ${d.clave}` });
    const sinPublisher = await pcLuis('POST', '/nodo/sync', { huella: 'h', estados: [], resultados: [] });
    assert.equal(sinPublisher.s, 200, 'una Umbra anterior sigue funcionando'); assert.equal(sinPublisher.d.publisher, undefined);
    assert.match((await luis('GET', '/publisher/publicaciones')).d.error, /actualízala/);
    const vuelta = async (publisher: object = {}) => { const r = await pcLuis('POST', '/nodo/sync', { huella: 'h', estados: [], resultados: [], publisher }); assert.equal(r.s, 200, JSON.stringify(r.d)); return r.d.publisher; };
    assert.equal((await vuelta()).falta, true);
    const p = (x = {}) => ({ id: 'pub1', proyecto: 'gatos', formato: 'largo', canal: 'UC1', estado: 'cola', mensaje: null, titulo: 'Gatos', modo: 'fecha', cuando: Date.now() + 864e5, fecha: 'lun, 4 ene, 18:00', privacidad: null, creado: new Date().toISOString(), miniatura: false, ...x });
    const estado = (publicaciones: object[], canal = 'conectado') => ({ listo: true, canales: [{ id: 'UC1', nombre: 'Curiosidades', usuario: '@c', color: 0, estado: canal, programados: 1 }], listos: [{ proyecto: 'gatos', titulo: 'Gatos', formato: 'short', canales: [] }], publicaciones });
    const suyo = celular(), otro = celular();
    const aparatoLuis = await suyo.abrir(); await luis('POST', '/avisos', aparatoLuis); await dueno('POST', '/avisos', await otro.abrir());
    const r0 = await vuelta({ estado: estado([p()]) }); assert.equal(r0.falta, false); assert.equal(r0.nueva, true, 'el PC manda las miniaturas');
    const lista = (await luis('GET', '/publisher/publicaciones')).d; assert.equal(lista.pc, true); assert.equal(lista.publicaciones[0].titulo, 'Gatos'); assert.equal(lista.listos[0].foto, false);
    assert.equal((await luis('GET', '/publisher/canales')).d.canales[0].nombre, 'Curiosidades');
    for (let i = 0; i < 20 && !(await vuelta()).prisa; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal((await vuelta()).prisa, true, 'mientras se mira, el PC pregunta más');
    // La credencial de Umbra: solo al PC que dice que le falta; nunca al navegador, ni a quien no tiene la cuenta activa.
    const conApp = (q: typeof pcLuis, sinApp?: unknown) => q('POST', '/nodo/sync', { huella: 'h', estados: [], resultados: [], publisher: { sinApp } });
    assert.equal((await conApp(pcLuis, true)).d.youtubeApp, APP); assert.equal((await conApp(pcLuis)).d.youtubeApp, undefined); assert.equal(sinPublisher.d.youtubeApp, undefined);
    assert.equal((await conApp(como(null, { authorization: 'Bearer otra' }), true)).s, 403); assert.equal((await conApp(luis, true)).s, 403, 'el navegador no');
    await dueno('PUT', `/usuarios/${LUIS}`, { estado: 'bloqueado' }); const fuera = await conApp(pcLuis, true); assert.equal(fuera.s, 403); assert.equal(fuera.d.youtubeApp, undefined); await dueno('PUT', `/usuarios/${LUIS}`, { estado: 'activo' }); await luis('POST', '/avisos', aparatoLuis);
    for (const r of ['/estado', '/cuenta', '/publisher/canales', '/publisher/publicaciones']) assert.ok(!JSON.stringify((await luis('GET', r)).d).includes('secreto-de-app'));
    // Miniaturas: solo imágenes, solo de lo que está en la lista y solo para su dueño.
    const poner = (clave: string, datos: string) => pcLuis('PUT', '/nodo/publisher/fotos', { clave, datos });
    assert.equal((await poner('pub1', foto64)).s, 200); assert.equal((await poner('gatos-short', foto64)).s, 200); assert.equal((await poner('ajena', foto64)).s, 200);
    assert.equal((await poner('pub1', Buffer.from('<svg onload=x>').toString('base64'))).s, 400);
    const img = await luis('GET', '/publisher/publicaciones/pub1/miniatura'); assert.equal(img.s, 200); assert.equal(img.h.get('content-type'), 'image/jpeg');
    assert.equal((await luis('GET', '/publisher/listos/gatos/short/miniatura')).s, 200); assert.equal((await luis('GET', '/publisher/publicaciones/ajena/miniatura')).s, 404);
    // Ni siquiera el dueño de la web ve lo de otra persona.
    for (const q of [dueno, ana]) { assert.notEqual((await q('GET', '/publisher/publicaciones/pub1/miniatura')).s, 200); assert.ok(!JSON.stringify((await q('GET', '/publisher/publicaciones')).d).includes('Gatos')); }
    assert.ok(!JSON.stringify([(await dueno('GET', '/estado')).d, (await dueno('GET', '/usuarios')).d]).includes('Curiosidades'));
    assert.equal((await como(null)('GET', '/publisher/publicaciones')).s, 401);
    assert.equal((await como(LUIS, { origin: 'https://malo.test' })('DELETE', '/publisher/publicaciones/pub1')).s, 403);
    // Una orden: llega solo a su PC, y la respuesta vuelve a quien la pidió.
    const orden = async (tipo: string) => { for (let i = 0; i < 40; i++) { const [o] = (await vuelta()).ordenes; if (o) { assert.equal(o.tipo, tipo); return o; } await new Promise((r) => setTimeout(r, 100)); } throw new Error('no llegó la orden'); };
    const pide = luis('PUT', '/publisher/publicaciones/pub1/fecha', { id: 'otra', modo: 'privado' }), o = await orden('fecha');
    assert.deepEqual(o.datos, { id: 'pub1', modo: 'privado' });
    assert.deepEqual((await pc('POST', '/nodo/sync', { huella: 'h1', estados: [], resultados: [], publisher: { respuestas: [{ id: o.id, ok: true, datos: { colado: 1 } }] } })).d.publisher.ordenes, [], 'el PC de otro ni la ve ni la contesta');
    assert.equal((await vuelta()).ordenes[0].id, o.id, 'sin respuesta, se repite');
    assert.deepEqual((await vuelta({ respuestas: [{ id: o.id, ok: true, datos: { ok: true } }] })).ordenes, []); assert.deepEqual((await pide).d, { ok: true });
    const hor = luis('PUT', '/publisher/canales/UC1/horario', { id: 'otro', horario: [{ hora: '18:00', dias: [0], formato: '' }], colado: 1 }), oh = await orden('horario');
    assert.deepEqual(oh.datos, { id: 'UC1', horario: [{ hora: '18:00', dias: [0], formato: '' }] }); await vuelta({ respuestas: [{ id: oh.id, ok: true, datos: { ok: true } }] }); assert.equal((await hor).s, 200);
    const mal = luis('POST', '/publisher/publicaciones/pub1/reintentar'), o2 = await orden('reintentar');
    await vuelta({ respuestas: [{ id: o2.id, ok: false, mensaje: 'Ahora no' }] }); const rm = await mal; assert.equal(rm.s, 400); assert.equal(rm.d.error, 'Ahora no');
    const mat = luis('GET', '/publisher/material/gatos/short'), o3 = await orden('material');
    await vuelta({ respuestas: [{ id: o3.id, ok: true, datos: { formato: 'short', miniaturas: ['f1'], fotos: { f1: foto64 } } }] }); assert.deepEqual((await mat).d, { formato: 'short', miniaturas: ['f1'] });
    assert.equal((await luis('GET', '/publisher/material/gatos/short/miniatura/f1')).s, 200); assert.notEqual((await dueno('GET', '/publisher/material/gatos/short/miniatura/f1')).s, 200);
    assert.equal((await luis('PUT', '/publisher/material/gatos/short/miniatura', new Uint8Array(Buffer.from('no es una foto')))).s, 400);
    const sube = luis('PUT', '/publisher/material/gatos/short/miniatura', new Uint8Array(JPG)), o4 = await orden('miniatura'); assert.equal(o4.datos.jpg, foto64);
    await vuelta({ respuestas: [{ id: o4.id, ok: true, datos: { ok: true } }] }); assert.equal((await sube).s, 200); assert.equal((await luis('GET', '/publisher/material/gatos/short/miniatura/propia')).s, 200);
    // Avisos: cada cambio, una vez y solo a su dueño.
    const cuenta = async (x: object[], n: number, canal?: string) => { await vuelta({ estado: estado(x, canal) }); await vuelta({ estado: estado(x, canal) }); await llegan(suyo.recibidos, n); };
    await cuenta([p({ estado: 'subiendo' })], 0); await cuenta([p({ estado: 'lista', privacidad: 'private' })], 1);
    assert.deepEqual(suyo.recibidos[0], { ruta: '#/publisher', marca: 'pub1', titulo: 'Gatos', texto: 'Programado en «Curiosidades»: lun, 4 ene, 18:00. Ya puedes apagar el ordenador.' });
    await cuenta([p({ estado: 'lista', privacidad: 'public' })], 2); assert.match(suyo.recibidos[1].texto, /publicado/);
    await cuenta([p({ estado: 'lista', privacidad: 'public' }), p({ id: 'pub2', estado: 'error', mensaje: 'YouTube no aceptó el vídeo' })], 3); assert.equal(suyo.recibidos[2].texto, 'YouTube no aceptó el vídeo');
    await cuenta([], 4, 'caducado'); assert.equal(suyo.recibidos[3].ruta, '#/publisher/canales');
    assert.equal(otro.recibidos.length, 0, 'el dueño no recibe los de otros'); suyo.cerrar(); otro.cerrar();
    assert.equal((await luis('GET', '/publisher/publicaciones/pub1/miniatura')).s, 404, 'lo que sale de la lista se borra');
    // PC apagado: se dice, no se guarda la orden; lo último sigue a la vista. Pasados 28 días, se borra.
    const sql = (q: string) => execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'umbra', '--local', '--persist-to', tmp, '--command', q], { cwd: raiz, env: { ...process.env, CI: '1' }, stdio: 'pipe' });
    sql(`UPDATE equipos SET visto = '2020-01-01T00:00:00.000Z' WHERE correo = '${LUIS}'`);
    const ap = await luis('DELETE', '/publisher/publicaciones/pub2'); assert.equal(ap.s, 409); assert.match(ap.d.error, /apagado/); assert.equal((await luis('GET', '/publisher/publicaciones')).d.pc, false);
    await fetch(`${URL_}/cdn-cgi/handler/scheduled`); let s = 200; for (let i = 0; i < 20 && s === 200; i++) { s = (await luis('GET', '/publisher/publicaciones')).s; await new Promise((r) => setTimeout(r, 200)); } assert.equal(s, 409);
    assert.deepEqual((await vuelta()).ordenes, []); assert.equal((await vuelta()).falta, true, 'al volver, lo manda otra vez');
  });
  await prueba('las pantallas del PC: catálogo, proyectos y consultas, cada persona solo lo suyo', async () => {
    const d = JSON.parse(Buffer.from((await luis('POST', '/equipo')).d.codigo.replace('UMBRA-', ''), 'base64').toString()), pcLuis = como(null, { authorization: `Bearer ${d.clave}` });
    const vuelta = async (x: object = {}) => { const r = await pcLuis('POST', '/nodo/sync', { huella: 'h2', estados: [], resultados: [], publisher: {}, ...x }); assert.equal(r.s, 200, JSON.stringify(r.d)); return r.d; };
    // El catálogo del dueño es de una Umbra anterior: las pantallas funcionan igual, sin voces clonadas.
    await dueno('PUT', '/nodo/catalogo', {}); await pc('PUT', '/nodo/catalogo', { huella: 'v', catalogo: { estilos: [{ id: 'demo', nombre: 'Demo', descripcion: 'x', entrada: 'idea', formatos: ['horizontal'], narrador: true, campos: [] }], grupos: [{ id: 'g', nombre: 'G' }], idiomas: [{ codigo: 'es', nombre: 'Español', voces: [{ id: 'v1', nombre: 'Ana', acento: 'España' }] }] } });
    const viejo = (await dueno('GET', '/estilos')).d[0]; assert.deepEqual([viejo.entrega.formatos, viejo.errores, viejo.fases], [['horizontal'], [], []]);
    assert.equal((await dueno('GET', '/idiomas')).d.porDefecto.voz, 'v1'); assert.equal((await dueno('GET', '/voces')).d.voces[0].idiomas[0], 'es');
    assert.match((await dueno('POST', '/solicitudes', { ...nuevo('https://youtu.be/x'), plan: 'Con análisis' })).d.error, /Actualiza/);
    await vuelta();
    const estilos = [{ id: 'demo', nombre: 'Demo de Luis', entrada: 'video', errores: [], fases: [] }, { id: 'fotos', nombre: 'Fotos', entrada: 'medio', soloPC: true, errores: [], fases: [] }];
    assert.equal((await pcLuis('PUT', '/nodo/catalogo', { huella: 'h2', catalogo: { pc: { estilos, grupos: [], idiomas: { idiomas: [] }, voces: [{ id: 'v2' }], clones: [{ id: 'clon-1', nombre: 'Voz de Luis' }] }, estilos: [{ id: 'demo', nombre: 'Demo', entrada: 'video' }], grupos: [], idiomas: [] } })).s, 200);
    assert.deepEqual((await luis('GET', '/estilos')).d, estilos); assert.equal((await luis('GET', '/voces')).d.clones[0].nombre, 'Voz de Luis');
    assert.ok(!JSON.stringify((await dueno('GET', '/voces')).d).includes('Luis'));
    assert.equal((await luis('POST', '/solicitudes', { ...nuevo('https://youtu.be/x'), estilo: 'fotos' })).s, 400, 'un estilo que pide imágenes no se crea desde aquí');
    // Pedir un vídeo con el análisis de Tendencias.
    await vuelta({ resultados: (await vuelta()).ordenes.map((o: any) => ({ orden: o.id, ok: false, mensaje: 'fuera de la cola' })) });
    const con = await luis('POST', '/solicitudes', { ...nuevo('https://youtu.be/x'), plan: 'PARTES, EN ORDEN' }); assert.equal(con.s, 201, JSON.stringify(con.d));
    assert.equal((await vuelta()).ordenes.find((o: any) => o.solicitud === con.d.id).datos.plan, 'PARTES, EN ORDEN');
    // Consultas: viajan al PC, vuelven tal cual y no se quedan guardadas.
    const escucha = pcLuis('POST', '/nodo/espera', { segundos: 20 }), t0 = Date.now();
    const pregunta = luis('GET', '/tendencias/busquedas/abc?x=1');
    assert.equal((await escucha).d.hay, true); assert.ok(Date.now() - t0 < 10_000, 'el PC se entera enseguida');
    const [o] = (await vuelta()).publisher.ordenes; assert.equal(o.tipo, 'umbra'); assert.deepEqual([o.datos.metodo, o.datos.ruta], ['GET', '/api/tendencias/busquedas/abc?x=1']);
    await vuelta({ publisher: { respuestas: [{ id: o.id, ok: true, datos: { estado: 404, tipo: 'application/json', texto: '{"error":"No existe la búsqueda"}' } }] } });
    const r = await pregunta; assert.equal(r.s, 404); assert.equal(r.d.error, 'No existe la búsqueda');
    const pide = async (q: Promise<{ s: number; d: any; h: Headers }>, datos: object, ok = true) => { for (let i = 0; i < 30; i++) { const [x] = (await vuelta()).publisher.ordenes; if (x) { await vuelta({ publisher: { respuestas: [{ id: x.id, ok, ...(ok ? { datos } : datos) }] } }); return { r: await q, x }; } await new Promise((ok_) => setTimeout(ok_, 100)); } throw new Error('no llegó al PC'); };
    const audio = await pide(luis('GET', '/voces/v2/muestra?idioma=es'), { estado: 200, tipo: 'audio/mpeg', b64: 'AAAA' }); assert.equal(audio.r.h.get('content-type'), 'audio/mpeg');
    const pagina = await pide(luis('GET', '/proyectos/p1/archivo?ruta=a.md'), { estado: 200, tipo: 'text/html', texto: '<script>1</script>' }); assert.equal(pagina.r.s, 409, 'nunca se sirve una página');
    const doc = await pide(luis('GET', '/proyectos/p1/archivo?ruta=a.md'), { estado: 200, tipo: 'text/markdown', texto: '# Hola' }); assert.match(doc.r.h.get('content-type')!, /text\/plain/); assert.equal(doc.r.h.get('x-content-type-options'), 'nosniff');
    // El editor: la página que pinta los subtítulos solo puede usar el código de esta web.
    const capa = await pide(luis('GET', '/proyectos/p1/edicion/capa/horizontal'), { estado: 200, tipo: 'text/html', texto: '<p></p><script>1</script>' }), csp = capa.r.h.get('content-security-policy')!;
    assert.equal(capa.r.s, 200); assert.match(csp, /default-src 'none'; script-src http:\/\/[\d.:]+\/capa\/;/); assert.ok(!/script-src[^;]*unsafe/.test(csp));
    assert.equal((await pide(luis('GET', '/proyectos/p1/edicion'), { estado: 200, tipo: 'text/html', texto: '<script>1</script>' })).r.s, 409);
    const nota = await pide(luis('POST', '/proyectos/p1/edicion/notas', { imagen: 'a'.repeat(300_000) }), { estado: 200, tipo: 'application/json', texto: '{}' }); assert.equal(nota.x.datos.cuerpo.imagen.length, 300_000);
    assert.equal((await luis('POST', '/proyectos/p1/edicion/notas', { imagen: 'a'.repeat(1_300_000) })).s, 413); assert.equal((await luis('PUT', '/proyectos/p1/opciones', { x: 'a'.repeat(70_000) })).s, 413);
    // Archivos a trozos: caben por donde toca y solo por ahí. Lo borrado en el PC sale de la web en el momento.
    const b64 = 'A'.repeat(800_000);
    assert.equal((await pide(luis('POST', '/clones/trozo', { subida: 'abcdefgh', n: 0, b64 }), { estado: 200, tipo: 'application/json', texto: '{"ok":true}' })).r.s, 200);
    assert.equal((await luis('POST', '/tendencias/busquedas', { tema: b64 })).s, 413);
    const no = await pide(luis('POST', '/tendencias/busquedas', { tema: 'x' }), { mensaje: 'Eso solo se puede hacer en tu ordenador' }, false); assert.equal(no.r.s, 400); assert.deepEqual(no.x.datos.cuerpo, { tema: 'x' });
    assert.equal((await como(ANA, { origin: 'https://malo.test' })('POST', '/tendencias/cancelar', {})).s, 403);
    // Proyectos empezados en el PC: se ven al instante y al abrir uno se sigue desde aquí, en privado.
    const p = { id: 'volcanes-1', titulo: 'Volcanes', estilo: 'Demo', estado: 'esperando', fase: 'Guion', creado: new Date().toISOString(), fases: ['hecha', 'esperando'], solicitud: null };
    assert.equal((await vuelta()).faltanProyectos, true); assert.equal((await vuelta({ proyectos: [p] })).faltanProyectos, false);
    assert.equal((await luis('GET', '/estado')).d.pc.proyectos[0].titulo, 'Volcanes'); assert.ok(!JSON.stringify((await dueno('GET', '/estado')).d).includes('Volcanes'));
    assert.equal((await dueno('POST', '/seguir/volcanes-1')).s, 404); assert.equal((await luis('POST', '/seguir/otro')).s, 404);
    const roto = await pide(luis('POST', '/seguir/volcanes-1'), { mensaje: 'Ese proyecto ya no está en el ordenador' }, false); assert.equal(roto.r.s, 400); assert.ok(!(await luis('GET', '/estado')).d.solicitudes.some((s: any) => s.titulo === 'Volcanes'), 'si falla, no queda nada');
    const { r: s, x } = await pide(luis('POST', '/seguir/volcanes-1'), { estilo: 'demo', estiloNombre: 'Demo', origen: 'Una idea', opciones: {} }); assert.equal(s.s, 200); assert.equal(x.datos.solicitud, s.d.id);
    await vuelta({ proyectos: [{ ...p, solicitud: s.d.id }], estados: [{ solicitud: s.d.id, titulo: 'Volcanes', estado: 'en_marcha', detalle: { fase: 'guion', estado: 'esperando', fases: [] }, documento: null }] });
    assert.equal((await luis('GET', `/solicitudes/${s.d.id}`)).d.origen, 'Una idea');
    assert.equal((await dueno('GET', `/solicitudes/${s.d.id}`)).s, 404, 'el administrador no lo ve'); assert.ok(!JSON.stringify((await dueno('GET', '/estado')).d).includes('Volcanes'));
    assert.equal((await luis('POST', '/seguir/volcanes-1')).d.id, s.d.id, 'abrirlo otra vez no lo repite');
    // Vídeo del editor: se pide al PC una vez, no sale en las listas, cada versión sustituye a la anterior y nadie más lo ve.
    const RUTA = 'out/edicion/horizontal/imagen.mp4', editor = async (v: number) => {
      const q = luis('POST', '/proyectos/volcanes-1/edicion/medio', { ruta: RUTA, v });
      for (let i = 0; i < 40; i++) {
        const [o2] = (await vuelta()).publisher.ordenes;
        if (o2) {
          const a = (await pcLuis('POST', '/nodo/archivos', { solicitud: s.d.id, ruta: `editor/volcanes-1/${v}/${RUTA}`, tam: 500, dias: 1 })).d, parte = await pcLuis('PUT', `/nodo/archivos/${a.id}/1`, new Uint8Array(500));
          assert.equal((await pcLuis('POST', `/nodo/archivos/${a.id}/fin`, { partes: [parte.d] })).s, 200);
          await vuelta({ publisher: { respuestas: [{ id: o2.id, ok: true, datos: { estado: 200, tipo: 'application/json', texto: '{"listo":true}' } }] } }); return (await q).d.url as string;
        }
        await new Promise((ok_) => setTimeout(ok_, 100));
      }
      throw new Error('no llegó al PC');
    };
    const u1 = (await editor(1)).slice(4); assert.equal((await luis('GET', u1)).s, 200); assert.match((await luis('GET', u1)).h.get('cache-control')!, /immutable/); assert.equal((await dueno('GET', u1)).s, 404); assert.equal((await ana('GET', u1)).s, 404);
    assert.equal((await luis('POST', '/proyectos/volcanes-1/edicion/medio', { ruta: RUTA, v: 1 })).d.url, `/api${u1}`, 'ya está: no se pregunta al PC');
    const u2 = (await editor(2)).slice(4); assert.equal((await luis('GET', u1)).s, 404); assert.equal((await luis('GET', u2)).s, 200);
    assert.equal((await luis('GET', `/solicitudes/${s.d.id}`)).d.archivos.length, 0); assert.ok(!JSON.stringify((await luis('GET', '/estado')).d.archivos).includes('editor/'));
    assert.equal((await luis('POST', `/solicitudes/${s.d.id}/orden`, { tipo: 'aprobar', fase: 'guion' })).s, 200);
    assert.equal((await vuelta()).ordenes.some((y: any) => y.solicitud === s.d.id && y.tipo === 'aprobar'), true);
    const hechos = (await luis('GET', '/cuenta')).d; await vuelta({ estados: [{ solicitud: s.d.id, titulo: 'Volcanes', estado: 'terminada', detalle: { fase: 'guion', estado: 'hecha', fases: [] }, documento: null }] });
    const luego = (await luis('GET', '/cuenta')).d; assert.deepEqual([luego.terminados, luego.pedidos], [hechos.terminados, hechos.pedidos], 'no cuenta como pedido a la web');
    assert.equal((await luis('DELETE', `/solicitudes/${s.d.id}`)).s, 200);
  });
  await prueba('quitar el acceso corta la web y su PC, y se puede devolver', async () => {
    const d = JSON.parse(Buffer.from((await luis('POST', '/equipo')).d.codigo.replace('UMBRA-', ''), 'base64').toString());
    const pcLuis = como(null, { authorization: `Bearer ${d.clave}` }), vuelta = () => pcLuis('POST', '/nodo/sync', { huella: 'h', estados: [], resultados: [] });
    assert.equal((await vuelta()).s, 200);
    const antes = (await luis('GET', '/estado')).d.solicitudes.length; assert.ok(antes);
    assert.equal((await dueno('PUT', `/usuarios/${LUIS}`, { estado: 'bloqueado' })).s, 200);
    assert.equal((await luis('GET', '/estado')).s, 403); assert.equal((await vuelta()).s, 403);
    assert.equal((await luis('POST', '/cuenta/solicitar', { nombre: 'Luis2' })).s, 409, 'no puede volver a pedirlo'); assert.equal((await luis('DELETE', '/cuenta')).s, 403);
    await dueno('PUT', `/usuarios/${LUIS}`, { estado: 'activo' });
    assert.equal((await luis('GET', '/estado')).d.solicitudes.length, antes); assert.equal((await vuelta()).s, 200);
  });
  await prueba('Umbra solo se descarga con la cuenta aceptada', async () => {
    const ver = JSON.parse(fs.readFileSync(path.join(raiz, '../../version.json'), 'utf8')).version as string, bytes = crypto.randomBytes(300_000), f = path.join(tmp, 'umbra.bin'); fs.writeFileSync(f, bytes);
    const d = JSON.parse(Buffer.from((await luis('POST', '/equipo')).d.codigo.replace('UMBRA-', ''), 'base64').toString()), pcLuis = como(null, { authorization: `Bearer ${d.clave}` });
    assert.equal((await luis('GET', '/umbra/windows')).s, 503, 'sin paquete lo dice');
    for (const ext of ['zip', 'tgz']) execFileSync(process.execPath, [wrangler, 'r2', 'object', 'put', `umbra-videos/umbra/${ver}.${ext}`, '--file', f, '--local', '--persist-to', tmp], { cwd: raiz, stdio: 'pipe' });
    for (const r of ['/umbra/windows', '/umbra/mac', '/nodo/umbra/version', '/nodo/umbra/paquete']) {
      assert.ok([401, 403].includes((await como(null)('GET', r)).s), r); assert.equal((await como('nadie@ejemplo.test')('GET', r)).s, 403, `${r} sin aceptar`);
    }
    assert.equal((await pcLuis('GET', '/nodo/umbra/version')).d.version, ver);
    for (const [r, h] of [['/umbra/windows', { 'x-umbra-local': LUIS }], ['/umbra/mac', { 'x-umbra-local': LUIS }], ['/nodo/umbra/paquete', { authorization: `Bearer ${d.clave}` }]] as const) {
      const x = await fetch(`${URL_}/api${r}`, { headers: h as unknown as Record<string, string> }); assert.equal(x.status, 200, r); assert.ok(Buffer.from(await x.arrayBuffer()).equals(bytes), r); assert.match(x.headers.get('content-disposition')!, /attachment/);
    }
  });
  await prueba('cada PC recibe su permiso firmado, y al bloquearlo lo sabe al momento y por qué', async () => {
    const clave = JSON.parse(Buffer.from((await luis('POST', '/equipo')).d.codigo.replace('UMBRA-', ''), 'base64').toString()).clave as string, pcLuis = como(null, { authorization: `Bearer ${clave}` });
    const vuelta = (x: object = {}) => pcLuis('POST', '/nodo/sync', { huella: 'h', estados: [], resultados: [], ...x });
    const leer = (t: string) => { const [d, f] = t.split('.'); assert.ok(crypto.verify(null, Buffer.from(d, 'base64url'), firma.publicKey, Buffer.from(f, 'base64url')), 'firma'); return JSON.parse(Buffer.from(d, 'base64url').toString()); };
    const dias = (p: any) => Math.round((p.hasta - p.dado) / 864e5), p = leer((await vuelta({ cuentas: { marcha: 1, mes: 4, total: 9 } })).d.permiso);
    assert.equal(p.correo, LUIS); assert.equal(p.equipo, crypto.createHash('sha256').update(clave).digest('hex')); assert.equal(dias(p), 3);
    assert.equal(dias(leer((await sync()).d.permiso)), 30, 'el dueño tiene más margen');
    const suyo = async () => (await dueno('GET', '/usuarios')).d.find((x: any) => x.correo === LUIS);
    assert.deepEqual([(await suyo()).cuentas.marcha, (await suyo()).cuentas.mes, (await suyo()).cuentas.total, (await suyo()).encendido], [1, 4, 9, true]);
    await vuelta({ cuentas: { marcha: -1, mes: 'x', total: 1e9 } }); assert.equal((await suyo()).cuentas.total, 9, 'unas cuentas rotas no se guardan');
    const t = Date.now(), escucha = pcLuis('POST', '/nodo/espera', { segundos: 15 }); await new Promise((r) => setTimeout(r, 700));
    await dueno('PUT', `/usuarios/${LUIS}`, { estado: 'bloqueado' }); assert.equal((await escucha).d.hay, true); assert.ok(Date.now() - t < 6000, 'no espera al final');
    for (const r of ['version', 'paquete']) assert.equal((await pcLuis('GET', `/nodo/umbra/${r}`)).s, 403, 'bloqueado no actualiza'); assert.equal((await luis('GET', '/umbra/windows')).s, 403);
    assert.deepEqual([(await suyo()).cuentas.marcha, (await suyo()).encendido], [0, false]);
    const no = await vuelta(); assert.deepEqual([no.s, no.d.motivo, no.d.permiso], [403, 'bloqueado', undefined]);
    await dueno('PUT', `/usuarios/${LUIS}`, { estado: 'activo' }); assert.ok((await vuelta()).d.permiso);
    await luis('DELETE', `/equipos/${LUIS}`); assert.equal((await vuelta()).d.motivo, 'sin_equipo');
  });
  await prueba('eliminar la cuenta borra todo lo suyo y nada más', async () => {
    const d = JSON.parse(Buffer.from((await luis('POST', '/equipo')).d.codigo.replace('UMBRA-', ''), 'base64').toString());
    const pcLuis = como(null, { authorization: `Bearer ${d.clave}` });
    const [s] = (await luis('GET', '/estado')).d.solicitudes, mios = (await dueno('GET', '/estado')).d.solicitudes.filter((x: any) => x.correo !== LUIS).length;
    await pcLuis('POST', '/nodo/sync', { huella: 'h', estados: [{ solicitud: s.id, titulo: 'L', estado: 'terminada', detalle: {}, documento: null }], resultados: [] });
    await pcLuis('POST', '/nodo/sync', { huella: 'h', estados: [{ solicitud: s.id, titulo: 'L', estado: 'terminada', detalle: {}, documento: null }], resultados: [] });
    const c = (await luis('GET', '/cuenta')).d; assert.equal(c.terminados, 1, 'cada vídeo cuenta una vez'); assert.equal(c.pedidos, 6); assert.equal(c.estilo, 'Demo');
    const r = await pcLuis('POST', '/nodo/archivos', { solicitud: s.id, ruta: 'l.mp4', tam: 10 }), p = await pcLuis('PUT', `/nodo/archivos/${r.d.id}/1`, new Uint8Array(10));
    await pcLuis('POST', `/nodo/archivos/${r.d.id}/fin`, { partes: [p.d] }); assert.equal((await luis('GET', `/archivos/${r.d.id}`)).s, 200);
    const usado = (await dueno('GET', '/estado')).d.espacio.usado;
    assert.equal((await luis('DELETE', '/cuenta')).s, 200);
    assert.equal((await luis('GET', '/cuenta')).d.estado, 'nuevo'); assert.equal((await luis('GET', '/estado')).s, 403);
    assert.equal((await pcLuis('POST', '/nodo/sync', { huella: 'h', estados: [], resultados: [] })).s, 403); assert.equal((await dueno('GET', `/archivos/${r.d.id}`)).s, 404);
    const e = (await dueno('GET', '/estado')).d; assert.equal(e.solicitudes.length, mios); assert.ok(!e.solicitudes.some((x: any) => x.correo === LUIS)); assert.equal(e.espacio.usado, usado - 10);
    assert.equal((await dueno('DELETE', '/usuarios/eva@ejemplo.test')).s, 200); assert.equal((await dueno('GET', '/usuarios')).d.length, 1);
  });
  await prueba('una persona no puede llenar la web ni estropear la lista del dueño', async () => {
    const NORA = 'nora@ejemplo.test', nora = como(NORA);
    assert.equal((await nora('POST', '/cuenta/solicitar', { nombre: 'Nora', mensaje: '' })).s < 300, true); assert.equal((await dueno('PUT', `/usuarios/${NORA}`, { estado: 'activo' })).s, 200);
    await pc('PUT', '/nodo/catalogo', { huella: 'h1', catalogo: { pc: { estilos: [], clones: [{ id: 'clon-9', nombre: 'Voz del dueño' }] }, estilos: [{ id: 'demo', nombre: 'Demo', entrada: 'idea' }], grupos: [], idiomas: [] } });
    assert.ok(!JSON.stringify((await nora('GET', '/catalogo')).d).includes('Voz del dueño'), 'las voces clonadas del dueño no salen'); assert.ok(JSON.stringify((await dueno('GET', '/catalogo')).d).includes('Voz del dueño'));
    const k = JSON.parse(Buffer.from((await nora('POST', '/equipo')).d.codigo.replace('UMBRA-', ''), 'base64').toString()), pcNora = como(null, { authorization: `Bearer ${k.clave}` });
    const vuelta = (x: object = {}) => pcNora('POST', '/nodo/sync', { huella: 'h', estados: [], resultados: [], publisher: {}, ...x });
    await vuelta();
    const id = (await nora('POST', '/solicitudes', nuevo())).d.id, [o] = (await vuelta()).d.ordenes; await vuelta({ resultados: [{ orden: o.id, ok: true, mensaje: null }] });
    // Almacén: su parte, no todo.
    const total = (await dueno('GET', '/estado')).d.espacio.total;
    assert.equal((await pcNora('POST', '/nodo/archivos', { solicitud: id, ruta: 'a.mp4', tam: Math.floor(total * 0.5) })).s, 507); assert.equal((await pcNora('POST', '/nodo/archivos', { solicitud: id, ruta: 'a.mp4', tam: 1 })).s, 200);
    // Lo que cuenta su PC, roto a propósito.
    for (const detalle of [{}, { fases: 'x' }, { fases: [null, 3, { estado: { a: 1 } }] }, [], 'x', { fases: [], mensaje: 'x'.repeat(3e5) }]) {
      assert.equal((await vuelta({ estados: [{ solicitud: id, titulo: 'T', estado: 'en_marcha', detalle, documento: { fase: 'f', titulo: 't', texto: 'y'.repeat(9e5) } }] })).s, 200);
      const d = (await dueno('GET', '/estado')).d.solicitudes.find((x: any) => x.id === id).detalle; assert.ok(d === null || (Array.isArray(d.fases) && d.fases.every((x: any) => typeof x.estado === 'string') && JSON.stringify(d).length < 60_001));
      assert.equal((await nora('GET', `/solicitudes/${id}`)).d.documento.texto.length, 200_000);
    }
    // Órdenes sin medida.
    const orden = (x: object) => nora('POST', `/solicitudes/${id}/orden`, x);
    assert.equal((await orden({ tipo: 'aprobar', fase: 'x'.repeat(5000) })).s, 400); assert.equal((await orden({ tipo: 'aprobar', fase: 'guion', texto: 'x'.repeat(5001) })).s, 400); assert.equal((await orden({ tipo: 'aprobar', fase: 'guion', texto: 'x'.repeat(70_000) })).s, 413); assert.equal((await orden({ tipo: 'aprobar', fase: 'guion' })).s, 200);
    // Listas de Publisher y respuestas del PC.
    const ids = Array.from({ length: 1000 }, (_, i) => ({ id: `p${i}`, proyecto: 'x', canal: 'c', estado: 'lista', mensaje: null, titulo: 't', modo: 'ya', privacidad: null, creado: '2020-01-01', fecha: null }));
    await vuelta({ publisher: { estado: { publicaciones: ids, listos: [], canales: [], listo: true } } }); assert.equal((await nora('GET', '/publisher/publicaciones')).d.publicaciones.length, 200);
    const grande = nora('GET', '/motores'); let q: any; for (let i = 0; i < 30 && !q; i++) { await new Promise((r) => setTimeout(r, 200)); q = (await vuelta()).d.publisher.ordenes.at(-1); }
    await vuelta({ publisher: { respuestas: [{ id: q.id, ok: true, datos: { estado: 200, tipo: 'application/json', texto: 'z'.repeat(2e6) } }] } }); assert.match((await grande).d.error, /demasiado grande/);
    // Pedir y anular sin parar.
    let n = 0; for (; n < 60; n++) { const r = await nora('POST', '/solicitudes', nuevo()); if (r.s !== 201) break; assert.equal((await nora('POST', `/solicitudes/${r.d.id}/anular`)).s, 200); }
    assert.equal(n, 39, 'como mucho, 40 al día');
    assert.ok((await dueno('GET', '/estado')).d.solicitudes.some((x: any) => x.id === id), 'lo anulado no tapa lo demás');
    assert.equal((await dueno('DELETE', `/usuarios/${NORA}`)).s, 200); await pc('PUT', '/nodo/catalogo', { huella: 'h1', catalogo: { pc: {}, estilos: [{ id: 'demo', nombre: 'Demo', entrada: 'idea' }], grupos: [], idiomas: [] } });
  });
  await prueba('lo que se borra en el PC desaparece también de la web y del celular', async () => {
    const sql = (q: string) => execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'umbra', '--local', '--persist-to', tmp, '--command', q], { cwd: raiz, env: { ...process.env, CI: '1' }, stdio: 'pipe' });
    const fila = (id: string, correo: string, estado: string, t: string, aviso = 'NULL') => `('${id}', '${correo}', 1, 1, '', '', 'Resto', '', '{}', '${estado}', '${t}', '${t}', ${aviso})`, viejo = '2026-01-01T00:00:00.000Z', hoy = new Date().toISOString();
    sql(`INSERT INTO solicitudes (id, correo, propia, privada, estilo, estilo_nombre, titulo, origen, opciones, estado, creado, actualizado, aviso) VALUES ${[
      fila('fantasma', DUENO, 'en_marcha', viejo), fila('hecho', DUENO, 'terminada', viejo), fila('sigue', DUENO, 'en_marcha', viejo), fila('reciente', DUENO, 'en_marcha', hoy),
      fila('anulado', DUENO, 'anulada', viejo, "'El proyecto se borró en el PC'"), fila('borrado', DUENO, 'en_marcha', viejo), fila('deotro', LUIS, 'en_marcha', viejo)].join(', ')}`);
    const quedan = async () => (await dueno('GET', '/estado')).d.solicitudes.map((x: any) => x.id).filter((x: string) => ['fantasma', 'hecho', 'sigue', 'reciente', 'anulado', 'borrado'].includes(x)).sort();
    await sync(); assert.equal((await quedan()).length, 6, 'una Umbra anterior no borra nada');
    const otras = (await dueno('GET', '/estado')).d.solicitudes.filter((x: any) => x.mia).map((x: any) => x.id).filter((x: string) => !['fantasma', 'hecho', 'sigue', 'reciente', 'anulado', 'borrado'].includes(x));
    await sync({ enlazadas: [...otras, 'sigue', 'borrado'], estados: [{ solicitud: 'borrado', titulo: '', estado: 'borrada', detalle: null, documento: null }] });
    assert.deepEqual(await quedan(), ['reciente', 'sigue']);
    // Borrar el proyecto desde el celular: el PC lo borra y sale de la web en el momento.
    await sync({ enlazadas: [...otras, 'sigue'], proyectos: [{ id: 'p-sigue', titulo: 'Resto', estilo: 'Demo', estado: 'esperando', fase: null, creado: hoy, fases: [], solicitud: 'sigue' }] });
    const q = dueno('DELETE', '/proyectos/p-sigue'); let orden: any;
    for (let i = 0; i < 30 && !orden; i++) { await new Promise((ok) => setTimeout(ok, 100)); orden = (await sync({ enlazadas: [...otras, 'sigue'], publisher: {} })).d.publisher?.ordenes.find((x: any) => x.tipo === 'umbra'); }
    assert.deepEqual([orden.datos.metodo, orden.datos.ruta], ['DELETE', '/api/proyectos/p-sigue']);
    await sync({ publisher: { respuestas: [{ id: orden.id, ok: true, datos: { estado: 200, tipo: 'application/json', texto: '{"ok":true}' } }] } });
    assert.equal((await q).s, 200); assert.deepEqual(await quedan(), ['reciente']); assert.equal((await dueno('GET', '/estado')).d.pc.proyectos.length, 0);
    sql("DELETE FROM solicitudes WHERE id IN ('reciente', 'sigue', 'deotro') AND (SELECT COUNT(*) FROM solicitudes WHERE id = 'deotro') = 1");
    assert.deepEqual(await quedan(), [], 'lo de otra persona seguía ahí');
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
