// Los huecos del horario fijo, que calculan las pantallas del PC y del celular. Con la hora de Madrid y de Nueva York, por el cambio de hora.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
if (!process.env.HUECOS_ZONA) {
  for (const z of ['Europe/Madrid', 'America/New_York']) { const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], { env: { ...process.env, TZ: z, HUECOS_ZONA: z }, stdio: 'inherit' }); assert.equal(r.status, 0, z); }
  console.log('huecos: ok'); process.exit(0);
}
const { libres, siguiente, repartirEnHuecos, porSemana } = await import('../../web/src/huecos.js');
const { campo } = await import('../../web/src/fechas.js');
const T = (s: string) => new Date(s).getTime(), real = Date.now, RealDate = Date;
/** El reloj de la prueba. */
function son(s: string) { const t = T(s); Date.now = () => t; globalThis.Date = new Proxy(RealDate, { construct: (D, a) => (a.length ? Reflect.construct(D, a) : new D(t)) }); }
const canal = (horario: any, id = 'A') => ({ id, nombre: id, usuario: null, color: 0, estado: 'conectado' as const, programados: 0, horario });
const puesto = (cuando: string, x = {}) => ({ canal: 'A', formato: 'largo', modo: 'fecha' as const, cuando: T(cuando), privacidad: 'private', ...x });
const sig = (c: any, f: string, p: any[] = []) => { const t = siguiente(c, f, p); return t && campo(t); };
const c = canal([{ hora: '18:00', dias: [0, 2, 4], formato: 'largo' }, { hora: '12:00', dias: [5], formato: 'short' }]);
assert.equal(porSemana(c.horario), 4);
son('2027-01-04T10:00'); // lunes
assert.equal(sig(c, 'largo'), '2027-01-04T18:00'); assert.equal(sig(c, 'short'), '2027-01-09T12:00');
son('2027-01-04T17:30'); assert.equal(sig(c, 'largo'), '2027-01-06T18:00', 'a menos de una hora ya no da tiempo');
son('2027-01-04T10:00');
// Ocupado por ese canal a esa hora, aunque lleve segundos; lo demás no cuenta.
assert.equal(sig(c, 'largo', [puesto('2027-01-04T18:00:20')]), '2027-01-06T18:00');
for (const x of [puesto('2027-01-04T18:00', { canal: 'B' }), puesto('2027-01-04T18:00', { privacidad: 'borrado' }), puesto('2027-01-04T18:01'), puesto('2027-01-04T18:00', { modo: 'privado' }), puesto('2027-01-04T18:00', { formato: 'short' })]) assert.equal(sig(c, 'largo', [x]), '2027-01-04T18:00');
// Al quitar el del medio, su hueco es el siguiente y los demás siguen donde estaban.
const tres = [puesto('2027-01-04T18:00'), puesto('2027-01-06T18:00'), puesto('2027-01-08T18:00')];
assert.equal(sig(c, 'largo', tres), '2027-01-11T18:00'); assert.equal(sig(c, 'largo', [tres[0], tres[2]]), '2027-01-06T18:00');
// Repartir: cada uno en el suyo, sin repetir; sin hueco para ese tipo, se dice.
assert.deepEqual(repartirEnHuecos(c, [{ formato: 'largo' }, { formato: 'short' }, { formato: 'largo' }], [tres[1]]).map((t) => campo(t!)), ['2027-01-04T18:00', '2027-01-09T12:00', '2027-01-08T18:00']);
assert.deepEqual(repartirEnHuecos(canal([c.horario[0]]), [{ formato: 'short' }], []), [null]);
// «Largos y Shorts» lo ocupa cualquiera de los dos.
const dos = canal([{ hora: '09:30', dias: [0, 1, 2, 3, 4, 5, 6], formato: '' }]);
assert.equal(sig(dos, 'largo', [puesto('2027-01-05T09:30', { formato: 'short' })]), '2027-01-06T09:30');
assert.equal(libres(dos, [], '2027-01-04').length, 0, 'las 9:30 de hoy ya pasaron'); assert.equal(libres(dos, [], '2027-01-05').length, 1);
// Sin horario, o con una Umbra anterior, no se ofrece nada.
for (const x of [undefined, canal([]), canal(undefined)]) assert.equal(siguiente(x as any, 'largo', []), null);
// El cambio de hora no mueve la hora del horario (EE. UU., 14 de marzo; Europa, 28 de marzo).
for (const d of ['2027-03-13', '2027-03-14', '2027-03-15', '2027-03-27', '2027-03-28', '2027-03-29', '2027-10-31', '2027-11-07']) assert.equal(campo(libres(dos, [], d)[0].cuando), `${d}T09:30`);
globalThis.Date = RealDate; Date.now = real;
