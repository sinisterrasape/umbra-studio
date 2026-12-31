// Oficina: quién hace qué a partir de lo que Umbra ya guarda, y su aviso en directo. npx tsx test/oficina.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-'));
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos') });
const { crearApp } = await import('../src/api/app.js');
const { db } = await import('../src/db.js');
const { bus, emitir } = await import('../src/eventos.js');
const { esperan, foto } = await import('../src/oficina/foto.js');
const app = crearApp();
let fallos = 0;
const ok = (n: string, c: boolean) => { console.log(c ? '✔' : '✘', n); if (!c) fallos++; };
const T0 = new Date(Date.now() - 60_000).toISOString(), espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const agente = (id: string) => foto().agentes.find((a) => a.id === id)!;
const proyecto = (id: string, fase: string, estado: string, etapa: string | null = null) => {
  db.prepare("INSERT OR REPLACE INTO proyectos (id, titulo, estilo, origen, tipo_origen, carpeta, fase_actual, estado, creado) VALUES (?, ?, 'x', 'x', 'idea', 'x', ?, 'en_curso', ?)").run(id, `Vídeo ${id}`, fase, T0);
  db.prepare('INSERT OR REPLACE INTO fases (proyecto_id, nombre, orden, estado, etapa, actualizado) VALUES (?, ?, 1, ?, ?, ?)').run(id, fase, estado, etapa, T0);
};

ok('sin proyectos, todos libres y nadie espera', foto().agentes.every((a) => a.estado === 'libre') && !esperan().length);
ok('siete personajes, con Dora: la Revisora no sale mientras no exista', foto().agentes.length === 7 && !foto().agentes.some((a) => a.id === 'revisor'));

proyecto('a', 'guion', 'en_curso', 'claude');
emitir('a', 'guion', 'claude', { tipo: 'herramienta', nombre: 'Write', detalle: 'C:\\x\\guion.json' });
ok('guion en marcha: Vera escribe guion.json', agente('guionista').estado === 'trabaja' && agente('guionista').texto === 'Escribe guion.json' && agente('guionista').accion === 'escribe');
ok('Bruno vigila o reparte mientras hay trabajo', ['vigila', 'trabaja'].includes(agente('director').estado));

proyecto('b', 'analisis', 'esperando'); proyecto('c', 'prueba', 'limite'); proyecto('d', 'prueba', 'en_curso', 'local:0');
ok('análisis por aprobar: Leo espera, con enlace a su proyecto', agente('investigador').estado === 'espera' && esperan().some((e) => e.nombre === 'Leo' && e.enlace === '#/p/b' && e.tipo === 'espera'));
ok('límite de la IA: también necesita a la persona', esperan().some((e) => e.proyecto === 'Vídeo c' && e.tipo === 'problema' && /límite/.test(e.texto)));
ok('dos proyectos en la mesa de Nico; manda el que está en marcha', agente('animador').encargos.length === 2 && agente('animador').estado === 'maquina');

db.prepare("INSERT INTO trabajos (proyecto_id, fase, nombre, comando, cwd, recurso, estado, creado, inicio) VALUES ('d', 'prueba', 'render', 'x', 'x', 'gpu', 'corriendo', ?, ?)").run(T0, T0);
emitir('d', 'prueba', 'progreso', { texto: 'render: 30/120 fotogramas' });
ok('render en la tarjeta gráfica, con su avance', foto().maquina.gpu && foto().maquina.corriendo[0].avance === 0.25);
emitir('a', 'guion', 'resultado', { ok: true, costeUsd: 0.5, duracionMs: 60_000, ia: 'Claude' });
ok('los totales se rehacen al terminar un encargo', agente('guionista').media?.encargos === 1);
emitir('a', 'guion', 'resultado', { ok: true, costeUsd: 1.5, duracionMs: 60_000, ia: 'Claude' });
ok('…y otra vez con el siguiente', agente('guionista').media?.encargos === 2 && agente('guionista').media?.coste === 2);
db.prepare("INSERT INTO productos_plantillas (id, datos, creado) VALUES ('p', ?, ?)").run(JSON.stringify({ estado: 'en_curso', paso: 'Comprobando' }), T0);
ok('una tarea de Productos la lleva Teo', agente('autor').texto === 'Comprobando');
db.prepare("INSERT INTO productos_escritura (id, datos, creado) VALUES ('e', ?, ?)").run(JSON.stringify({ estado: 'en_curso', paso: 'Escribiendo el capítulo 1' }), T0);
ok('escribir un libro también es de Teo', agente('autor').encargos.some((e) => e.texto === 'Escribiendo el capítulo 1'));

// En directo
const antes = bus.listenerCount('global'), ctrl = new AbortController();
const r = await app.fetch(new Request('http://localhost/api/oficina/directo', { signal: ctrl.signal })), lector = r.body!.getReader();
let recibido = ''; void (async () => { for (;;) { const x = await lector.read(); if (x.done) return; recibido += new TextDecoder().decode(x.value); } })().catch(() => {});
await espera(200);
ok('al abrir llega la foto entera', recibido.includes('"agentes"'));
recibido = ''; emitir('a', 'guion', 'claude', { tipo: 'herramienta', nombre: 'Read', detalle: 'ESTADO.md' }); await espera(500);
ok('un paso nuevo llega en menos de medio segundo', recibido.includes('Lee ESTADO.md'));
await lector.cancel(); ctrl.abort(); await espera(200);
ok('al cerrar la página deja de calcular', bus.listenerCount('global') === antes);
const de = (origin: string) => app.fetch(new Request('http://localhost/api/oficina/esperan', { headers: { origin } })).then((x) => x.status);
ok('otra página web no puede preguntar', (await de('https://otra.example')) === 403 && (await de('http://localhost:4317')) === 200);

// Nombres: cada persona pone los suyos; nada más se puede cambiar.
const llamar = (b: unknown) => app.fetch(new Request('http://localhost/api/oficina/nombre', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).then(async (x) => ({ s: x.status, e: ((await x.json()) as { error?: string }).error ?? '' }));
const guardado = () => JSON.parse(fs.readFileSync(path.join(tmp, 'datos/oficina.json'), 'utf8')).nombres as Record<string, string>;
const antesLeo = agente('investigador');
ok('cambia el nombre, y solo el nombre', (await llamar({ id: 'investigador', nombre: '  Ana   María ', oficio: 'Jefa', hace: 'nada' })).s === 200 && agente('investigador').nombre === 'Ana María' && agente('investigador').oficio === antesLeo.oficio && agente('investigador').hace === antesLeo.hace && agente('investigador').original === 'Leo');
ok('el nombre nuevo sale en los avisos y queda guardado', esperan().some((e) => e.agente === 'investigador' && e.nombre === 'Ana María') && guardado().investigador === 'Ana María');
const malos = await Promise.all([{ id: 'investigador', nombre: 'dora' }, { id: 'investigador', nombre: 'x'.repeat(21) }, { id: 'investigador', nombre: '!!!' }, { id: 'investigador', nombre: 'Tú' }, { id: 'investigador', nombre: 7 }, { id: '__proto__', nombre: 'Eva' }, null].map(llamar));
ok('rechaza repetidos, largos, sin letras, reservados y agentes que no existen', malos.every((x) => x.s === 400 && x.e) && agente('investigador').nombre === 'Ana María');
await llamar({ id: 'limpieza', nombre: 'Rosa' });
const { estado } = await import('../src/limpieza/dora.js');
ok('la limpieza usa su nombre nuevo en su página', estado().nombre === 'Rosa' && agente('limpieza').id === 'limpieza');
await llamar({ id: 'guionista', nombre: 'Leo' });
ok('no recupera su nombre original si ya lo lleva otro', (await llamar({ id: 'investigador', nombre: '' })).s === 400);
await llamar({ id: 'guionista', nombre: '' });
ok('vacío: vuelve al original', (await llamar({ id: 'investigador', nombre: '' })).s === 200 && agente('investigador').nombre === 'Leo' && !('investigador' in guardado()));

console.log(fallos ? `${fallos} fallos` : 'Todo bien');
process.exit(fallos ? 1 : 0);
