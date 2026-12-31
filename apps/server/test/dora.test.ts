// Dora (limpieza): qué borra sola, qué pregunta, su papelera y lo que nunca toca. Todo en carpetas de ensayo. npx tsx test/dora.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dora-')), de = (...x: string[]) => path.join(tmp, ...x);
const poner = (f: string, texto = 'x'.repeat(1000)) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, texto); return f; };
Object.assign(process.env, { PLATAFORMA_PROYECTOS: de('proyectos'), PLATAFORMA_DATOS: de('datos'), PLATAFORMA_ESTILOS: de('estilos'), PLATAFORMA_TEMP: de('temp') });
const plantilla = de('estilos/_comun/stickman/plantilla');
poner(path.join(plantilla, 'ESTADO.md')); poner(path.join(plantilla, 'motor/edicion.py'), 'VERSION = 3\n');
for (const id of ['comun', 'propio']) {
  poner(de('estilos', id, 'fases/a.md')); poner(de('estilos', id, 'skill/x')); poner(de('estilos', id, 'plantilla/ESTADO.md'));
  poner(de('estilos', id, 'estilo.json'), JSON.stringify({ id, nombre: id, descripcion: '', skill: 'skill', plantilla: id === 'comun' ? '../_comun/stickman/plantilla' : 'plantilla', entrada: 'idea', fases: { prueba: { titulo: 'Prueba', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', entregables: ['out/video.mp4', 'out/Entrega_Final.zip'] } } }));
}
const { crearApp } = await import('../src/api/app.js');
const { db } = await import('../src/db.js');
const motor = await import('../src/proyectos/motor.js'), edicion = await import('../src/proyectos/edicion.js'), dora = await import('../src/limpieza/dora.js'), { listos } = await import('../src/publisher/subida.js'), { foto, esperan } = await import('../src/oficina/foto.js');
const app = crearApp();
let fallos = 0;
const ok = (n: string, c: unknown, x?: unknown) => { console.log(c ? '✔' : '✘', n, !c && x !== undefined ? x : ''); if (!c) fallos++; };
const falla = async (f: () => unknown) => { try { await f(); return ''; } catch (e) { return (e as Error).message; } };
const DIA = 86_400_000, HOY = Date.now(), LUEGO = HOY + 8 * DIA;
const pide = async (r: string, cuerpo?: unknown, origen?: string) => { const x = await app.request(`http://localhost/api/dora/${r}`, { method: cuerpo ? 'POST' : 'GET', headers: { ...(cuerpo ? { 'content-type': 'application/json' } : {}), ...(origen ? { origin: origen } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }); return { s: x.status, d: await x.json().catch(() => null) as any }; };
const proyecto = (id: string, est = 'comun', estado = 'terminado', hace = 0) => {
  const c = de('proyectos', id), t = new Date(HOY - hace * DIA).toISOString();
  for (const f of ['trabajo/out/video.mp4', 'trabajo/out/Entrega_Final.zip', 'trabajo/out/video_baja.mp4', 'trabajo/out/edicion/horizontal/base.json', 'trabajo/out/edicion/horizontal/piezas/00000.mp4', 'trabajo/edicion/montaje.json', 'trabajo/voz/cache/a.wav', 'trabajo/guion.json', 'entrada/x']) poner(path.join(c, f), f.endsWith('.json') ? '{}' : undefined);
  poner(path.join(c, 'trabajo/motor/edicion.py'), 'VERSION = 3\n');
  db.prepare("INSERT INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, fase_actual, estado, creado, opciones) VALUES (?, ?, ?, 'x', 'idea', ?, 'prueba', ?, ?, '{\"horizontal\":true}')").run(id, `Vídeo ${id}`, est, c, estado, t);
  db.prepare("INSERT INTO fases (proyecto_id, nombre, orden, estado, actualizado) VALUES (?, 'prueba', 1, ?, ?)").run(id, estado === 'terminado' ? 'hecha' : 'esperando', t);
  return c;
};
const foto1 = (dir: string) => fs.readdirSync(dir, { recursive: true }).map(String).sort().join('|');

// ---------- sola: temporales ----------
const ajeno = de('ajeno'); poner(path.join(ajeno, 'valioso.txt'));
for (const n of ['umbra-gemini-AbC123', 'umbra-ab12cd_3', 'umbra-editor-XyZ987', 'otra-cosa', 'umbra-studio-mis-cosas', 'umbra', 'remotion-v4-abcdef']) poner(de('temp', n, 'a/b.txt'));
fs.symlinkSync(ajeno, de('temp/umbra-editor-XyZ987/skills'), 'junction'); fs.symlinkSync(ajeno, de('temp/umbra-externo-aaaaaa'), 'junction'); poner(de('temp/umbra-ab12cd99'), 'un archivo, no una carpeta');
await dora.ronda(HOY);
ok('lo de hoy no se toca, aunque sea un resto', fs.existsSync(de('temp/umbra-gemini-AbC123')) && !dora.estado().historial.length);
await dora.ronda(LUEGO);
ok('a los 7 días borra los restos de Umbra', !['umbra-gemini-AbC123', 'umbra-ab12cd_3', 'umbra-editor-XyZ987'].some((n) => fs.existsSync(de('temp', n))));
ok('y nada que no sea suyo', ['otra-cosa', 'umbra-studio-mis-cosas', 'umbra', 'remotion-v4-abcdef', 'umbra-externo-aaaaaa', 'umbra-ab12cd99'].every((n) => fs.existsSync(de('temp', n))));
ok('un enlace de dentro no arrastra la carpeta a la que apunta', fs.existsSync(path.join(ajeno, 'valioso.txt')));
ok('queda apuntado como hecho sola', dora.estado().historial[0]?.sola && /3 carpetas/.test(dora.estado().historial[0].texto));

// ---------- qué pregunta ----------
const a = proyecto('a'), b = proyecto('b', 'propio'), c = proyecto('c', 'comun', 'en_curso', 40);
poner(de('proyectos/suelta/x')); poner(de('datos/pruebas/x')); poner(de('datos/voces/clones/mia.wav')); poner(de('datos/claves.json'), '{}'); poner(de('datos/algo-nuevo/x')); poner(de('estilos/A-MEDIAS/x'));
const ids = (t = LUEGO) => dora.estado(t).propuestas.map((x) => x.id).sort().join();
ok('un vídeo recién terminado y una carpeta reciente no se proponen', ids(HOY) === 'estilo:A-MEDIAS,resto:pruebas', ids(HOY));
ok('pasados 7 días, sí; ni vídeos a medias, ni los de editor propio, ni lo que no reconoce', ids() === 'estilo:A-MEDIAS,piezas:a,resto:pruebas,suelta:suelta', ids());
ok('avisa del vídeo parado y no lo toca', dora.estado().avisos.some((x) => /Vídeo c.*40 días parado/.test(x.texto) && x.enlace === '#/p/c') && fs.existsSync(c));
poner(path.join(a, 'trabajo/edicion/antes/x')); ok('con un cambio de la IA por deshacer, no propone sus piezas', !ids().includes('piezas:a')); fs.rmSync(path.join(a, 'trabajo/edicion/antes'), { recursive: true });
const antes = foto1(tmp); await dora.ronda(LUEGO);
ok('la ronda no toca nada de lo que tiene que preguntar', fs.existsSync(path.join(a, 'trabajo/out/edicion')) && fs.existsSync(de('datos/pruebas')) && foto1(tmp).replace(/\|[^|]*dora\.json/g, '') === antes.replace(/\|[^|]*dora\.json/g, ''));
ok('mide los vídeos y lo que propone', dora.estado(LUEGO).medidas.some((x) => x.enlace === '#/p/a' && x.bytes > 5000) && dora.estado(LUEGO).propuestas.every((x) => x.bytes! > 0));

// ---------- papelera ----------
ok('mientras el vídeo trabaja, no se toca', await (async () => { const soltar = motor.reservar('a'); try { return /propuestas/.test(await falla(() => dora.quitar('piezas:a', LUEGO))) && /en marcha/.test(await falla(() => dora.ronda(LUEGO))); } finally { soltar(); } })());
ok('antes, el editor lo daba por aprobado', edicion.situacion('a') === 'cerrado');
await dora.quitar('piezas:a', LUEGO);
const [p] = dora.papelera();
ok('las piezas pasan a la papelera y el vídeo queda libre', p?.bytes > 0 && !fs.existsSync(path.join(a, 'trabajo/out/edicion')) && !motor.trabajando('a'));
ok('se quedan el vídeo, el ZIP, la prueba, la voz y los cambios de la persona', ['out/video.mp4', 'out/Entrega_Final.zip', 'out/video_baja.mp4', 'voz/cache/a.wav', 'edicion/montaje.json', 'guion.json'].every((f) => fs.existsSync(path.join(a, 'trabajo', f))));
ok('el vídeo sigue listo para publicar', listos().some((x) => x.proyecto === 'a' && x.formato === 'largo'));
motor.reabrirPrueba('a'); ok('y al volver a editarlo, el editor ofrece prepararlo', edicion.situacion('a') === 'viejo', edicion.situacion('a'));
poner(path.join(a, 'trabajo/out/edicion/nuevo')); ok('no pisa lo que haya ahora en su sitio', /no se pisa/.test(await falla(() => dora.devolver(p.id)))); fs.rmSync(path.join(a, 'trabajo/out/edicion'), { recursive: true });
await dora.devolver(p.id);
ok('se puede recuperar tal cual', fs.existsSync(path.join(a, 'trabajo/out/edicion/horizontal/piezas/00000.mp4')) && !dora.papelera().length && edicion.situacion('a') === 'listo');

await dora.quitar('resto:pruebas', LUEGO); await dora.quitar('suelta:suelta', LUEGO);
await dora.ronda(LUEGO + 6 * DIA); ok('a los 6 días sigue en la papelera', dora.papelera().length === 2);
await dora.ronda(LUEGO + 8 * DIA); ok('a los 7 días se borra sola', !dora.papelera().length);
await dora.quitar('estilo:A-MEDIAS', LUEGO); await dora.vaciar(); ok('la persona la puede vaciar antes', !dora.papelera().length && !fs.existsSync(de('estilos/A-MEDIAS')));
ok('siguen las voces, las claves, los estilos y lo que no reconoce', ['datos/voces/clones/mia.wav', 'datos/claves.json', 'datos/algo-nuevo/x', 'estilos/comun/estilo.json', 'estilos/_comun/stickman/plantilla/ESTADO.md'].every((f) => fs.existsSync(de(f))) && fs.existsSync(b));

// ---------- rutas y enlaces ----------
for (const [n, r] of Object.entries({ 'la propia raíz': de('datos'), 'una carpeta de fuera': ajeno, 'subir con «..»': de('datos/../ajeno') })) ok(`rechaza ${n}`, /fuera/.test(await falla(() => dora.segura(r, de('datos')))));
fs.symlinkSync(ajeno, de('datos/sonidos_anteriores'), 'junction');
ok('rechaza un enlace, y lo que apunta sigue ahí', /enlace/.test(await falla(() => dora.quitar('resto:sonidos_anteriores', LUEGO))) && fs.existsSync(path.join(ajeno, 'valioso.txt')));
ok('rechaza lo que cuelga de un enlace', /enlace/i.test(await falla(() => dora.segura(de('datos/sonidos_anteriores/valioso.txt'), de('datos')))));
fs.unlinkSync(de('datos/sonidos_anteriores'));
for (const id of ['resto:claves.json', 'resto:../ajeno', 'piezas:c', 'suelta:a', de('datos')]) ok(`por la web no se puede pedir «${id.replace(tmp, '…')}»`, (await pide('quitar', { id })).s === 409);
poner(de('datos/papelera/0123456789ab/ficha.json'), JSON.stringify({ nombre: 'x', ruta: path.join(ajeno, 'nuevo'), bytes: 1, fecha: new Date().toISOString() })); poner(de('datos/papelera/0123456789ab/cosa/x'));
ok('una ficha manipulada no saca nada fuera de Umbra', /fuera/.test((await pide('devolver', { id: '0123456789ab' })).d.error) && !fs.existsSync(path.join(ajeno, 'nuevo')));
ok('la papelera no admite rutas', (await pide('vaciar', { id: '../voces' })).s === 409 && fs.existsSync(de('datos/voces')));
ok('otra página web no puede usarla', (await pide('vaciar', {}, 'https://otra.example')).s === 403 && dora.papelera().length === 1);

// ---------- Oficina y disco ----------
const suya = () => foto().agentes.find((x) => x.id === 'limpieza')!;
ok('Dora está en la Oficina, libre', suya().nombre === 'Dora' && suya().estado === 'libre' && suya().texto === 'Reparte café');
const r = dora.ronda(); ok('mientras limpia se la ve trabajar, y no cuenta como vídeo en marcha', suya().estado === 'trabaja' && foto().enMarcha === 0);
ok('no hace dos cosas a la vez', /ya está trabajando/.test(await falla(() => dora.ronda()))); await r;
process.env.PLATAFORMA_POCO_GB = '99999999';
ok('con poco disco avisa en su ficha, en la Oficina y en la barra', dora.estado().avisos.some((x) => /poco sitio/.test(x.texto)) && suya().estado === 'problema' && esperan().some((x) => x.enlace === '#/dora'));

console.log(fallos ? `${fallos} fallos` : 'Todo bien');
db.close(); fs.rmSync(tmp, { recursive: true, force: true });
process.exit(fallos ? 1 : 0);
