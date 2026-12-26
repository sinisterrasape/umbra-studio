// Canales de Publisher contra un Google simulado, con el cifrado real del sistema: npx tsx test/publisher.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { APP_FALSA, googleFalso } from './google-falso.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publisher-'));
const { g, cerrar } = await googleFalso();
Object.assign(process.env, { PLATAFORMA_DATOS: tmp, PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), UMBRA_GOOGLE: g.url });
const { crearApp } = await import('../src/api/app.js');
const { db } = await import('../src/db.js');
const { revisar } = await import('../src/publisher/canales.js');
const app = crearApp();
const pedir = (r: string, init?: RequestInit) => app.request(`/api/publisher/${r}`, init);
const lista = async () => (await (await pedir('canales')).json()) as { listo: boolean; canales: any[] };
const permiso = (id: string) => (db.prepare('SELECT permiso FROM canales WHERE id = ?').get(id) as { permiso: string }).permiso;
/** Lo que hace el navegador: Umbra → Google → Umbra. */
const aGoogle = async () => {
  const google = (await pedir('conectar')).headers.get('location')!;
  const v = new URL((await fetch(google, { redirect: 'manual' })).headers.get('location')!);
  return { google: new URL(google), vuelta: v.pathname.replace('/api/publisher/', '') + v.search };
};
const conectar = async () => { const r = await pedir((await aGoogle()).vuelta); return { codigo: r.status, texto: await r.text() }; };

// Sin la credencial de Umbra no se ofrece nada.
assert.deepEqual(await lista(), { listo: false, canales: [] });
assert.equal((await pedir('conectar')).status, 400);
fs.writeFileSync(path.join(tmp, 'youtube-app.json'), APP_FALSA);

// Conectar: vuelta solo a este equipo, PKCE, y cada intento vale una vez.
const { google, vuelta } = await aGoogle();
assert.match(google.searchParams.get('redirect_uri')!, /^http:\/\/127\.0\.0\.1:\d+\/api\/publisher\/vuelta$/);
assert.equal(google.searchParams.get('code_challenge_method'), 'S256');
assert.equal(google.searchParams.get('scope'), 'https://www.googleapis.com/auth/youtube.force-ssl');
const r1 = await pedir(vuelta);
assert.match(await r1.text(), /«Curiosidades» está conectado/);
assert.equal((await pedir(vuelta)).status, 400, 'la misma vuelta no sirve dos veces');
assert.equal((await pedir('vuelta?code=x&state=inventado')).status, 400);

// Varios canales, cada uno con su color; volver a conectar uno no lo repite.
g.canal = { id: 'UC2', titulo: '<b>Mitos</b>', usuario: '@mitos' };
assert.match((await conectar()).texto, /&#60;b&#62;Mitos/);
await conectar();
assert.deepEqual((await lista()).canales.map((c) => [c.id, c.color, c.estado]), [['UC1', 0, 'conectado'], ['UC2', 1, 'conectado']]);

// El permiso no sale ni queda escrito sin cifrar.
const secretos = [...g.vivos.keys()];
const todo = JSON.stringify(await lista());
db.pragma('wal_checkpoint(TRUNCATE)');
for (const f of fs.readdirSync(tmp).filter((x) => fs.statSync(path.join(tmp, x)).isFile())) for (const s of secretos) assert.ok(!fs.readFileSync(path.join(tmp, f)).includes(s), `${f} lleva un permiso sin cifrar`);
assert.ok(!todo.includes(permiso('UC1')) && secretos.every((s) => !todo.includes(s)));

// Lo que puede salir mal al conectar no cambia nada.
g.canal = { id: 'UC3', titulo: 'Otro', usuario: '@otro' };
g.negar = true; assert.match((await conectar()).texto, /No se dio el permiso/); g.negar = false;
g.sinCasilla = true; assert.match((await conectar()).texto, /casilla/); g.sinCasilla = false;
g.canal = null; assert.match((await conectar()).texto, /no tiene ningún canal/);
assert.equal((await lista()).canales.length, 2);

// Otra página web no puede mirar ni desconectar canales.
assert.equal((await pedir('canales', { headers: { origin: 'https://malo.test' } })).status, 403);
assert.equal((await pedir('canales/UC1', { method: 'DELETE', headers: { origin: 'https://malo.test' } })).status, 403);

// Al desconectar se retira en Google y se borra; el otro canal sigue.
assert.deepEqual(await (await pedir('canales/UC2', { method: 'DELETE' })).json(), { aviso: null });
assert.equal(g.revocados.length, 1);
assert.deepEqual((await lista()).canales.map((c) => c.id), ['UC1']);
assert.equal((await pedir('canales/UC2', { method: 'DELETE' })).status, 404);

// Umbra se cierra y se abre: el permiso guardado se descifra, renueva el pase y pone al día el nombre. Si se retira, avisa; a la semana, se olvida.
const { ejecutar } = await import('../src/util.js');
const otraVez = async () => {
  const r = await ejecutar(process.execPath, ['--import', 'tsx', '-e', "import('./src/publisher/canales.ts').then(async (m) => { await m.revisar(0); console.log(JSON.stringify(m.canales())); process.exit(0); })"], { cwd: path.join(import.meta.dirname, '..'), timeoutMs: 60_000 });
  assert.equal(r.codigo, 0, r.error);
  return JSON.parse(r.salida.trim().split('\n').at(-1)!) as any[];
};
for (const c of g.vivos.values()) if (c?.id === 'UC1') c.titulo = 'Curiosidades HD';
const renovados = g.renovados;
assert.deepEqual((await otraVez()).map((c) => [c.nombre, c.estado]), [['Curiosidades HD', 'conectado']]);
assert.equal(g.renovados, renovados + 1);
g.vivos.clear();
assert.equal((await otraVez())[0].estado, 'caducado');
g.canal = { id: 'UC1', titulo: 'Curiosidades', usuario: '@curiosidades' };
await conectar();
assert.equal((await lista()).canales[0].estado, 'conectado');
db.prepare("UPDATE canales SET estado = 'caducado', desde = '2020-01-01T00:00:00.000Z'").run();
await revisar(0);
assert.equal((await lista()).canales.length, 0);

// Sin poder abrir la llave (carpeta copiada de otro equipo) o sin Google: se borra aquí y se dice cómo quitarlo allí.
await conectar();
cerrar();
assert.match(((await (await pedir('canales/UC1', { method: 'DELETE' })).json()) as { aviso: string }).aviso, /myaccount\.google\.com/);
assert.equal((await lista()).canales.length, 0);

if (process.platform === 'darwin') await ejecutar('security', ['delete-generic-password', '-s', 'Umbra Studio Publisher', '-a', fs.readFileSync(path.join(tmp, 'publisher.llave'), 'utf8')]);
db.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log('publisher: ok');
process.exit(0);
