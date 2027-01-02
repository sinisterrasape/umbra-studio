// El permiso para usar Umbra: se entra, se bloquea con un trabajo en marcha, se devuelve, caduca y no se puede falsificar.
// Con una web simulada y programas de verdad. Uso: npx tsx test/acceso.test.ts
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'umbra-acceso-')), DATOS = path.join(tmp, 'datos');
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: DATOS, PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), UMBRA_WEB: 'https://web.ejemplo.test' });
fs.mkdirSync(path.join(tmp, 'estilos'), { recursive: true });

const buena = generateKeyPairSync('ed25519'), mala = generateKeyPairSync('ed25519'), DIA = 864e5;
const CLAVE = 'clave-de-la-persona-de-32-letras-o-mas', OTRA = 'clave-de-otra-persona-de-32-letras-o-mas';
const huella = (x: string) => createHash('sha256').update(x).digest('hex');
const firmar = (x: object, con = buena) => { const d = Buffer.from(JSON.stringify(x)); return `${d.toString('base64url')}.${sign(null, d, con.privateKey).toString('base64url')}`; };
const permisoDe = (clave: string, mas: object = {}) => ({ correo: 'ana@ejemplo.test', equipo: huella(clave), dado: Date.now(), hasta: Date.now() + 3 * DIA, ...mas });

let modo: 'bien' | 'bloqueado' | 'sin_equipo' | 'muda' | 'caida' | 'puerta' = 'bien', hacer = (clave: string): string | undefined => firmar(permisoDe(clave)), ultima: any = null;
const web = http.createServer((q, r) => {
  let t = ''; q.on('data', (d) => { t += d; }).on('end', () => {
    const clave = String(q.headers.authorization).replace('Bearer ', ''), di = (s: number, x: object) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(x)); };
    if (modo === 'caida') return q.socket.destroy();
    if (modo === 'puerta') { r.writeHead(302, { location: 'https://otra.ejemplo.test' }); return r.end(); }
    if (modo === 'bloqueado' || modo === 'sin_equipo') return di(403, { error: 'Este equipo no está autorizado', motivo: modo });
    if (q.url!.endsWith('/sync')) { ultima = JSON.parse(t); return di(200, { permiso: modo === 'muda' ? undefined : hacer(clave), ordenes: [], pedirCatalogo: false, libre: 0, faltanProyectos: false }); }
    di(200, {});
  });
});
const URL_ = await new Promise<string>((ok) => web.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${(web.address() as { port: number }).port}`)));
const codigoDe = (clave: string) => `UMBRA-${Buffer.from(JSON.stringify({ url: URL_, clave })).toString('base64')}`;

const acceso = await import('../src/acceso.js');
const nube = await import('../src/nube/conector.js');
const { crearApp } = await import('../src/api/app.js');
const { encolar } = await import('../src/jobs/cola.js');
const { ejecutar } = await import('../src/util.js');
const { parado } = await import('../src/programas.js');
const motor = await import('../src/proyectos/motor.js');
const { db } = await import('../src/db.js');
const app = crearApp(), BASE = 'http://localhost:4317';
const pedir = async (ruta: string, init: RequestInit = {}) => { const r = await app.fetch(new Request(BASE + ruta, init)), t = await r.text(); let d: any = null; try { d = JSON.parse(t); } catch { /* no es JSON */ } return { s: r.status, d, h: r.headers }; };
const ficha = async () => (await pedir('/api/acceso')).d;
let fallos = 0;
const ok = (n: string, v: unknown, x?: unknown) => { if (!v) fallos++; console.log(`${v ? '✔' : '✘'} ${n}${v || x === undefined ? '' : ` — ${JSON.stringify(x)}`}`); };
const hasta = async (f: () => unknown, ms = 15_000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };
const ya = async (estado: string) => { await pedir('/api/acceso/comprobar', { method: 'POST' }); return hasta(async () => (await ficha()).estado === estado); };
const volver = (estado: string, codigo: string) => pedir('/api/acceso/volver', { method: 'POST', headers: { origin: 'https://web.ejemplo.test', 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ estado, codigo }).toString() });
const vivo = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };

// ---- sin la clave de la web no se pide nada (así siguen funcionando las Umbra de hoy)
acceso.usarClave(null); acceso.exigirPermiso(null);
ok('sin clave de la web, Umbra se usa como siempre', (await ficha()).estado === 'abierta' && (await pedir('/api/proyectos')).s === 200);

// ---- primera vez
acceso.usarClave(buena.publicKey.export({ format: 'jwk' }).x!); acceso.exigirPermiso(null);
let f = await ficha();
ok('sin cuenta pide entrar, con un enlace a la web', f.estado === 'entrar' && /^https:\/\/web\.ejemplo\.test\/\?conectar=\d+\.[0-9a-f]{48}$/.test(f.entrada), f);
for (const r of ['/api/proyectos', '/api/estilos', '/api/nube', '/api/herramientas', '/api/accesos', '/api/versiones']) ok(`cerrada, no atiende ${r}`, (await pedir(r)).s === 403);
ok('cerrada, sí atiende la salud y la versión', (await pedir('/api/salud')).s === 200 && (await pedir('/api/version')).s === 200);
ok('cerrada, no lanza programas', (await ejecutar(process.execPath, ['-e', '0'])).codigo === -1 && (await encolar({ nombre: 'x', comando: [process.execPath, '-e', '0'], cwd: tmp })).cancelado);
const secreto = () => f.entrada.split('.').at(-1) as string;
ok('un código sin el secreto de Umbra no conecta nada', (await volver('0'.repeat(48), codigoDe(CLAVE))).s === 403 && (await volver('', codigoDe(CLAVE))).s === 403 && (await ficha()).estado === 'entrar');
await volver(secreto(), 'UMBRA-roto');
ok('un código roto lo explica y deja repetir', /código no es válido/.test((await ficha()).error ?? ''));
const v = await volver(secreto(), codigoDe(CLAVE));
ok('al volver de la web, Umbra se abre', v.s === 303 && v.h.get('location') === '/#/' && (await ficha()).estado === 'abierta' && (await pedir('/api/proyectos')).s === 200, await ficha());
ok('el secreto sirve una sola vez', (await volver(secreto(), codigoDe(OTRA))).s === 403);
ok('cuenta los vídeos', JSON.stringify(ultima?.cuentas) === '{"marcha":0,"total":0,"mes":0}', ultima?.cuentas);

// ---- bloquear con un trabajo en marcha
const bucle = `const h=require('child_process').spawn(process.execPath,['-e','setInterval(()=>{},1000)']);require('fs').writeFileSync(process.argv[1],process.pid+' '+h.pid);setInterval(()=>{},1000)`;
const arrancar = async (n: string) => { const a = path.join(tmp, n); return { a, pids: async () => { await hasta(() => fs.existsSync(a) && fs.readFileSync(a, 'utf8')); return fs.readFileSync(a, 'utf8').split(' ').map(Number); } }; };
const t1 = await arrancar('uno'), t2 = await arrancar('dos');
const trabajo = encolar({ nombre: 'render', comando: [process.execPath, '-e', bucle, t1.a], cwd: tmp, recurso: 'gpu' }), enCola = encolar({ nombre: 'otro', comando: [process.execPath, '-e', '0'], cwd: tmp, recurso: 'gpu' }), suelto = ejecutar(process.execPath, ['-e', bucle, t2.a]);
const pids = [...await t1.pids(), ...await t2.pids()];
ok('hay programas trabajando', pids.length === 4 && pids.every(vivo));
modo = 'bloqueado'; const t0 = Date.now();
ok('bloqueada, Umbra se cierra', await ya('bloqueada'), await ficha());
ok('y se paran todos los programas, también los que lanzaron ellos', await hasta(() => !pids.some(vivo)));
console.log(`  (en ${Date.now() - t0} ms)`);
ok('lo que corría y lo que esperaba queda cancelado', (await trabajo).cancelado && (await enCola).cancelado && (await suelto).codigo !== 0);
ok('no queda nada atendiendo', (await pedir('/api/proyectos')).s === 403 && parado());
f = await ficha(); ok('dice qué correo y deja entrar con otro', f.correo === 'ana@ejemplo.test' && !!f.entrada);
acceso.exigirPermiso(nube.claveConexion());
ok('al reabrir Umbra sigue bloqueada, también sin internet', (await ficha()).estado === 'bloqueada');
modo = 'bien';
ok('al devolverle el acceso se abre sola', await ya('abierta') && !parado() && (await ejecutar(process.execPath, ['-e', '0'])).codigo === 0);

// ---- sin internet y caducidad
modo = 'caida'; await pedir('/api/acceso/comprobar', { method: 'POST' }); await new Promise((r) => setTimeout(r, 300));
ok('sin internet se puede seguir', (await ficha()).estado === 'abierta');
modo = 'puerta'; await pedir('/api/acceso/comprobar', { method: 'POST' }); await new Promise((r) => setTimeout(r, 300));
ok('un fallo de la web tampoco cierra Umbra', (await ficha()).estado === 'abierta');
const archivo = path.join(DATOS, 'permiso.json'), reabrir = (x: object) => { fs.writeFileSync(archivo, JSON.stringify(x)); acceso.exigirPermiso(nube.claveConexion()); return acceso.estadoAcceso(); };
ok('con un permiso de hace dos días, abre', reabrir({ permiso: firmar(permisoDe(CLAVE, { dado: Date.now() - 2 * DIA, hasta: Date.now() + DIA })) }) === 'abierta');
ok('y avisa de los días que quedan', (await ficha()).sinRed === 1, await ficha());
ok('pasados los días, pide conectarse', reabrir({ permiso: firmar(permisoDe(CLAVE, { dado: Date.now() - 4 * DIA, hasta: Date.now() - DIA })) }) === 'caducada' && parado());
ok('atrasar el reloj no lo alarga', reabrir({ permiso: firmar(permisoDe(CLAVE)), ultimo: Date.now() + 5 * DIA }) === 'caducada');
ok('un permiso de otro ordenador no vale', reabrir({ permiso: firmar(permisoDe(OTRA)) }) === 'comprobando');
ok('ni uno firmado por otro', reabrir({ permiso: firmar(permisoDe(CLAVE), mala) }) === 'comprobando');
const [d0, s0] = firmar(permisoDe(CLAVE)).split('.');
ok('ni uno retocado', reabrir({ permiso: `${Buffer.from(JSON.stringify(permisoDe(CLAVE, { hasta: Date.now() + 999 * DIA }))).toString('base64url')}.${s0}` }) === 'comprobando' && !!d0);
ok('ni un archivo roto', (fs.writeFileSync(archivo, '{'), acceso.exigirPermiso(nube.claveConexion()), acceso.estadoAcceso()) === 'comprobando');
modo = 'bien'; hacer = (c) => firmar(permisoDe(c, { dado: Date.now() - 9 * 36e5, hasta: Date.now() + 3 * DIA - 9 * 36e5 }));
ok('con el reloj del equipo mal puesto también funciona', await ya('abierta'));
hacer = (c) => firmar(permisoDe(c));

// ---- desconectado desde la web, y salir
modo = 'sin_equipo'; ok('si la web desconecta el ordenador, pide entrar', await ya('entrar') && parado());
modo = 'bien'; ok('y si fue un error, vuelve sola', await ya('abierta'));
await pedir('/api/acceso/salir', { method: 'POST' });
ok('salir olvida la cuenta', (await ficha()).estado === 'entrar' && !fs.existsSync(path.join(DATOS, 'nube.json')) && !fs.readFileSync(archivo, 'utf8').includes('permiso'));

// ---- la cuenta de vídeos
db.prepare("INSERT INTO videos_hechos (proyecto, fecha) VALUES ('a', ?), ('b', '2020-01-01T00:00:00.000Z')").run(new Date().toISOString());
ok('separa los de este mes', JSON.stringify(motor.cuentas()) === '{"marcha":0,"total":2,"mes":1}', motor.cuentas());

web.closeAllConnections(); web.close(); db.close();
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows aún lo usa */ }
console.log(fallos ? `${fallos} FALLOS` : 'OK: permiso para usar Umbra');
process.exit(fallos ? 1 : 0);
