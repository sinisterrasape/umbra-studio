// Instalar la clonación con el botón: qué se ofrece en cada ordenador, avance, fallo, cancelar y terminar (instalador simulado):
// npx tsx test/instalar-clonacion.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'instalar-')), fallo = path.join(tmp, 'falla');
Object.assign(process.env, { PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), UMBRA_INSTALADOR_FALSO: path.join(dir, 'instalador-falso.mjs'), FALLO_INSTALADOR: fallo });
delete process.env.UMBRA_CLONACION; delete process.env.UMBRA_CLONADOR_FALSO;
const { crearApp } = await import('../src/api/app.js');
const { valorar } = await import('../src/voces/instalar.js');
const app = crearApp();
const llamar = async (ruta: string, metodo = 'GET', cab = {}) => { const r = await app.fetch(new Request(`http://localhost${ruta}`, { method: metodo, headers: cab })); return { status: r.status, d: await r.json() as any }; };
let fallos = 0;
const ok = (n: string, c: unknown) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const hasta = async (c: (d: any) => boolean) => { const vistos: any[] = []; for (let i = 0; i < 400; i++) { const { d } = await llamar('/api/clonacion'); vistos.push(d); if (c(d)) return vistos; await new Promise((r) => setTimeout(r, 25)); } throw new Error('no llega'); };

const mac = { mac: true, arm: true, macos: 15, memoriaGB: 8, grafica: null }, pc = { mac: false, arm: false, macos: 0, memoriaGB: 16, grafica: { nombre: 'RTX 5050', mb: 8151 } };
ok('Mac con chip de Apple: puede, sin NVIDIA y con menos descarga', valorar(mac).apto && valorar(mac).gb === 4 && valorar({ ...mac, memoriaGB: 16 }).gb === 5);
ok('Mac Intel o macOS 13: no, y dice por qué', /chip de Apple/.test(valorar({ ...mac, arm: false }).motivo) && /macOS 14/.test(valorar({ ...mac, macos: 13 }).motivo));
ok('Windows con NVIDIA de 8 GB: puede', valorar(pc).apto && valorar(pc).gb === 14);
ok('Windows sin NVIDIA o con 6 GB: no, y dice por qué', /NVIDIA/.test(valorar({ ...pc, grafica: null }).motivo) && /6 GB/.test(valorar({ ...pc, grafica: { nombre: 'RTX 3050', mb: 6144 } }).motivo));

ok('sin pulsar no se instala nada', !(await llamar('/api/clonacion')).d.avance && !fs.existsSync(path.join(tmp, 'datos/voces/entorno')));
ok('otra web no puede instalar', (await llamar('/api/clonacion/instalar', 'POST', { origin: 'https://otra.example' })).status === 403);
fs.writeFileSync(fallo, '');
await llamar('/api/clonacion/instalar', 'POST');
ok('un fallo llega con su motivo y sin el ruido de pip', (await hasta((d) => !d.avance)).at(-1).error === 'hacen falta 5 GB libres en el disco y quedan 1');
fs.rmSync(fallo);
await llamar('/api/clonacion/instalar', 'POST'); await hasta((d) => d.avance?.paso === 2); await llamar('/api/clonacion/cancelar', 'POST');
const c = (await hasta((d) => !d.avance)).at(-1);
ok('cancelar la para, sin decir que ha fallado', !c.instalada && c.error === '');
await Promise.all([llamar('/api/clonacion/instalar', 'POST'), llamar('/api/clonacion/instalar', 'POST')]);
const v = await hasta((d) => !d.avance);
ok('enseña los pasos y el porcentaje, y termina instalada', v.some((d) => d.avance?.paso === 2) && v.some((d) => d.avance?.fraccion > 0 && d.avance.fraccion < 1) && v.at(-1).instalada && v.at(-1).error === '');
ok('Voces ya la da por instalada', (await llamar('/api/voces')).d.clonacion.instalada);

// Actualizar: la ficha dice qué versión hay puesta.
const motor = path.join(tmp, 'datos/voces/motor.json'), poner = (x: object | null) => (x ? fs.writeFileSync(motor, JSON.stringify(x)) : fs.rmSync(motor));
poner(null);
ok('una instalación anterior, sin ficha, vale y no pide actualizar', (await llamar('/api/clonacion')).d.instalada && !(await llamar('/api/clonacion')).d.nueva);
poner({ version: 0, modelo: 'x', completa: false });
ok('una actualización a medias no se da por instalada', !(await llamar('/api/clonacion')).d.instalada);
poner({ version: 0, modelo: 'x', completa: true });
const voz = path.join(tmp, 'datos/voces/clones/guardada.txt'); fs.mkdirSync(path.dirname(voz), { recursive: true }); fs.writeFileSync(voz, 'mi voz');
ok('avisa de que hay una nueva, y la actual sigue sirviendo', (await llamar('/api/voces')).d.clonacion.nueva && (await llamar('/api/voces')).d.clonacion.instalada);
await llamar('/api/clonacion/instalar', 'POST'); await hasta((d) => d.avance?.paso === 2);
const { pedir } = await import('../src/voces/motor.js');
ok('mientras se actualiza, la voz lo dice', await pedir({ op: 'decir' }).then(() => false, (e: Error) => /actualizando/.test(e.message)));
const u = (await hasta((d) => !d.avance)).at(-1);
ok('queda al día y las voces guardadas siguen', u.instalada && !u.nueva && fs.readFileSync(voz, 'utf8') === 'mi voz');
console.log(fallos ? `${fallos} fallos` : 'Todo bien');
process.exit(fallos ? 1 : 0);
