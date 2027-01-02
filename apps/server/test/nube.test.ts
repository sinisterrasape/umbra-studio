// Conector con la web, contra una nube simulada y el simulador de claude: npx tsx test/nube.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'conector-'));
for (const d of ['estilos/prueba/skill', 'estilos/prueba/plantilla', 'estilos/prueba/fases', 'proyectos', 'datos']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
fs.writeFileSync(path.join(tmp, 'estilos/prueba/plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/fases/a.md'), 'Escribe analisis.md');
fs.writeFileSync(path.join(tmp, 'estilos/prueba/estilo.json'), JSON.stringify({
  id: 'prueba', nombre: 'Prueba', descripcion: 'x', skill: 'skill', plantilla: 'plantilla', entrada: 'idea',
  fases: {
    guion: { titulo: 'Guion', modelo: 'haiku', esfuerzo: 'low', instrucciones: 'fases/a.md', documento: 'analisis.md' },
    prueba: { titulo: 'Prueba', local: ['ffmpeg -y -hide_banner -f lavfi -i testsrc2=size=320x240:rate=25 -t 1 -pix_fmt yuv420p out.mp4'], recurso: 'cpu', entregables: ['out.mp4'] },
    entrega: { titulo: 'Entrega', local: ['node -e "for (const f of [\'final.mp4\',\'Entrega_Final.zip\']) require(\'fs\').writeFileSync(f,f)"'], recurso: 'cpu', entregables: ['final.mp4', 'Entrega_Final.zip'] },
  },
}));
Object.assign(process.env, { PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'), PLATAFORMA_CLAUDE_FAKE: path.join(import.meta.dirname, 'claude-falso.mjs'), UMBRA_CLONADOR_FALSO: path.join(import.meta.dirname, 'clonador-falso.mjs') });

const { Conector, atender, origenRechazado, catalogo } = await import('../src/nube/conector.js');
const motor = await import('../src/proyectos/motor.js');
const { db } = await import('../src/db.js');

// Nada de la web puede señalar este PC ni una dirección cualquiera.
for (const o of ['C:\\Users\\x\\secreto.mp4', 'c:/x.mp4', '"C:\\x.mp4"', '\\\\servidor\\x.mp4', '/etc/passwd', 'file:///c:/x', 'http://localhost:4317', 'https://192.168.1.1/x', 'https://youtube.com.malo.test/x', 'https://youtube.com:444/x', '', 3]) assert.ok(origenRechazado(o, 'idea'), String(o));
for (const o of ['https://www.youtube.com/watch?v=abc', 'Por qué dejamos todo para mañana', 'Mira https://ejemplo.test y cuéntalo']) assert.equal(origenRechazado(o, 'idea'), null, o);
assert.ok(origenRechazado('Una idea', 'video'));
assert.deepEqual(catalogo().estilos.map((e) => e.id), ['prueba']);

const ordenes: unknown[] = [], estados: any[] = [], resultados: any[] = [], subidos: string[] = [], dias: number[] = [];
let bytes = 0, catalogos = 0, esperan: number | undefined;
const contestadas: unknown[] = [];
let version: any;
const nube = http.createServer((q, r) => {
  const trozos: Buffer[] = [];
  q.on('data', (d) => trozos.push(d)); q.on('end', () => {
    const cuerpo = Buffer.concat(trozos), di = (x: unknown) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)); };
    if (q.headers.authorization !== 'Bearer clave') { r.statusCode = 403; return di({ error: 'no' }); }
    if (q.url === '/api/nodo/sync') { const b = JSON.parse(cuerpo.toString()); version = b.version; estados.push(...b.estados); resultados.push(...b.resultados); return di({ ordenes: ordenes.splice(0), pedirCatalogo: !catalogos, libre: 1e9, esperan }); }
    if (q.url === '/api/nodo/personas') return di([{ correo: 'ana@ejemplo.test' }]);
    if (q.url?.startsWith('/api/nodo/personas/')) { contestadas.push([decodeURIComponent(q.url.slice(19)), JSON.parse(cuerpo.toString())]); return di({}); }
    if (q.url === '/api/nodo/catalogo') { catalogos++; return di({}); }
    if (q.url === '/api/nodo/archivos') { const b = JSON.parse(cuerpo.toString()); subidos.push(b.ruta); dias.push(b.dias); return di({ id: 'a1', parte: 4000 }); }
    if (q.method === 'PUT') { bytes += cuerpo.length; return di({ partNumber: 1, etag: 'e' }); }
    di({});
  });
});
await new Promise<void>((r) => nube.listen(0, '127.0.0.1', r));
const c = new Conector({ url: `http://127.0.0.1:${(nube.address() as { port: number }).port}`, clave: 'clave' });
const hasta = async (que: string, f: () => boolean) => { for (let i = 0; i < 100; i++) { if (f()) return; await c.vuelta(); await new Promise((r) => setTimeout(r, 100)); } throw new Error(`No llegó: ${que}`); };
const ultimo = () => estados.at(-1);

const crear = { id: 1, solicitud: 's1', tipo: 'crear', datos: { estilo: 'prueba', titulo: 'Ícaro', origen: 'Ícaro y el sol', opciones: { horizontal: true } } };
ordenes.push(crear);
await hasta('guion por aprobar', () => ultimo()?.detalle?.fase === 'guion' && ultimo().detalle.estado === 'esperando' && !ultimo().detalle.trabajando);
assert.match(ultimo().documento.texto, /Documento falso/);
assert.match(version.version, /^\d+\.\d+/); assert.equal(version.estado, 'quieta');
assert.deepEqual(resultados[0], { orden: 1, ok: true, mensaje: null });
ordenes.push(crear, { id: 2, solicitud: 's2', tipo: 'crear', datos: { estilo: 'prueba', origen: 'C:\\Windows\\win.ini' } }, { id: 3, solicitud: 's1', tipo: 'aprobar', datos: { fase: 'otra' } });
await hasta('rechazos', () => resultados.some((x) => x.orden === 3));
assert.equal(motor.proyectos().length, 1, 'una orden repetida no crea otro vídeo');
assert.match(resultados.find((x) => x.orden === 2).mensaje, /archivos del PC/);
assert.match(resultados.find((x) => x.orden === 3).mensaje, /otra fase/);
// Lo que sale de este PC no lleva sus carpetas, y solo se puede pedir el archivo que se ha comprobado.
{ const { atenderPantalla } = await import('../src/nube/conector.js'), p = motor.proyectos()[0], antes = db.prepare("SELECT mensaje FROM fases WHERE proyecto_id = ? AND nombre = 'guion'").get(p.id) as { mensaje: string };
  db.prepare("UPDATE fases SET mensaje = ? WHERE proyecto_id = ? AND nombre = 'guion'").run(`Falló en ${path.join(os.homedir(), 'x.py')} y ${p.carpeta}`, p.id);
  await c.vuelta(); const m = ultimo().detalle.mensaje as string; assert.ok(m.includes('Falló') && !m.includes(os.homedir()) && !m.includes(tmp), m);
  db.prepare("UPDATE fases SET mensaje = ? WHERE proyecto_id = ? AND nombre = 'guion'").run(antes.mensaje, p.id);
  fs.writeFileSync(path.join(p.carpeta, 'logs/privado.jsonl'), 'PRIVADO');
  const r = await atenderPantalla({ metodo: 'GET', ruta: `/api/proyectos/${p.id}/archivo?%72uta=analisis.md&ruta=logs/privado.jsonl` }); assert.ok(!JSON.stringify(r).includes('PRIVADO'), 'truco con «ruta» repetida');
}
ordenes.push({ id: 4, solicitud: 's1', tipo: 'aprobar', datos: { fase: 'guion' } });
await hasta('vídeo subido', () => (db.prepare('SELECT COUNT(*) AS n FROM nube_archivos').get() as { n: number }).n === 1);
assert.deepEqual(subidos, ['out.mp4']);
assert.equal(bytes, fs.statSync(path.join(motor.proyectos()[0].carpeta, 'trabajo/out.mp4')).size, 'llega entero, por partes');
await c.vuelta(); await c.vuelta();
assert.equal(subidos.length, 1, 'no se vuelve a subir lo mismo');
ordenes.push({ id: 5, solicitud: 's1', tipo: 'aprobar', datos: { fase: 'prueba' } });
await hasta('entrega por aprobar', () => ultimo()?.detalle?.fase === 'entrega' && ultimo().detalle.enPc.length === 2);
await c.vuelta(); await c.vuelta();
assert.deepEqual(subidos, ['out.mp4'], 'la entrega se queda en el PC hasta que se pide');
assert.deepEqual(ultimo().detalle.enPc.map((x: any) => [x.ruta, x.pedido]), [['final.mp4', false], ['Entrega_Final.zip', false]]);
ordenes.push({ id: 51, solicitud: 's1', tipo: 'traer', datos: { ruta: '../estado.json' } }, { id: 52, solicitud: 's1', tipo: 'traer', datos: { ruta: 'final.mp4' } });
await hasta('vídeo final traído', () => subidos.length === 2);
assert.equal(subidos[1], 'final.mp4'); assert.equal(dias.at(-1), 1); assert.equal(dias[0], 3);
await hasta('rechazo', () => resultados.some((x) => x.orden === 51));
assert.match(resultados.find((x) => x.orden === 51).mensaje, /ya no está/);
ordenes.push({ id: 6, solicitud: 's1', tipo: 'aprobar', datos: { fase: 'entrega' } });
await hasta('terminado', () => ultimo()?.estado === 'terminada');
await c.vuelta(); await c.vuelta();
assert.equal(subidos.length, 2);
ordenes.push({ id: 7, solicitud: 's1', tipo: 'traer', datos: { ruta: 'final.mp4' } }, { id: 8, solicitud: 's1', tipo: 'traer', datos: { ruta: 'Entrega_Final.zip' } });
await hasta('traído otra vez, ya caducado', () => subidos.length === 4);
assert.deepEqual(subidos.slice(2).sort(), ['Entrega_Final.zip', 'final.mp4']);
await c.vuelta(); await c.vuelta();
assert.equal(subidos.length, 4);
// Umbra se cerró a mitad de una orden: al volver no se repite y se avisa.
db.prepare('INSERT INTO nube_ordenes (orden) VALUES (9)').run();
new Conector({ url: 'http://127.0.0.1:1', clave: 'x' });
atender({ id: 9, solicitud: 's9', tipo: 'crear', datos: crear.datos });
assert.equal(motor.proyectos().length, 1);
assert.equal((db.prepare('SELECT ok FROM nube_ordenes WHERE orden = 9').get() as { ok: number }).ok, 0);
// Conectar pegando el código de la web: se prueba antes de guardar y la clave no sale por la API.
const { crearApp } = await import('../src/api/app.js');
const app = crearApp(), url = `http://127.0.0.1:${(nube.address() as { port: number }).port}`, archivo = path.join(tmp, 'datos/nube.json');
const poner = (d: unknown, cab = {}) => app.request('/api/nube', { method: 'PUT', headers: { 'content-type': 'application/json', ...cab }, body: JSON.stringify({ codigo: typeof d === 'string' ? d : `UMBRA-${Buffer.from(JSON.stringify(d)).toString('base64')}` }) });
for (const malo of ['', 'hola', 'UMBRA-xx', { url: 'http://malo.test', clave: 'clave' }, { url, clave: 'otra' }]) { assert.equal((await poner(malo)).status, 400); assert.ok(!fs.existsSync(archivo)); }
assert.equal((await poner({ url, clave: 'clave' }, { origin: 'https://malo.test' })).status, 403);
const conectado = await poner({ url, clave: 'clave' });
assert.deepEqual(await conectado.json(), { conectado: true, url, error: null, esperan: null, exige: false });
// Las personas solo se ven en el PC del dueño, y nunca desde otra página.
assert.equal((await app.request('/api/nube/personas')).status, 502);
esperan = 1; assert.equal((await poner({ url, clave: 'clave' })).status, 200);
assert.deepEqual(await (await app.request('/api/nube/personas')).json(), [{ correo: 'ana@ejemplo.test' }]);
for (const [ruta, origin] of [['/api/nube/personas', 'https://malo.test'], ['http://malo.test/api/nube/personas', '']]) assert.equal((await app.request(ruta, { headers: origin ? { origin } : {} })).status, 403);
assert.equal((await app.request('/api/nube/personas/ana%40ejemplo.test', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{"estado":"activo"}' })).status, 200);
assert.deepEqual(contestadas, [['ana@ejemplo.test', { estado: 'activo' }]]);
assert.equal(JSON.parse(fs.readFileSync(archivo, 'utf8')).clave, 'clave');
assert.equal((await (await app.request('/api/nube', { method: 'DELETE' })).json() as { conectado: boolean }).conectado, false);
assert.ok(!fs.existsSync(archivo));
// Las pantallas del PC desde el celular: solo lo que está en la lista, y sin rutas de este ordenador.
const { atenderPantalla, atenderPublisher, fotoProyectos } = await import('../src/nube/conector.js');
const no: [string, string][] = [['GET', '/api/herramientas'], ['GET', '/api/nube'], ['GET', '/api/nube/personas'], ['GET', '/api/publisher/conectar'], ['GET', '/api/tendencias/fuentes'], ['GET', '/api/tendencias/fuentes/vidiq/conectar'], ['DELETE', '/api/tendencias/fuentes/vidiq'], ['PUT', '/api/tendencias/plan'],
  ['POST', '/api/tendencias/gemini/instalar'], ['PUT', '/api/motores'], ['PUT', '/api/motores/gemini/clave'], ['POST', '/api/motores/claude/login'], ['POST', '/api/version/actualizar'], ['GET', '/api/proyectos'], ['POST', '/api/proyectos'], ['POST', '/api/proyectos/x/aprobar'], ['PUT', '/api/proyectos/x/archivo'],
  ['PUT', '/api/tendencias/guardados'], ['GET', '/api/tendencias/../nube'], ['GET', '/api/tendencias/busquedas/..%2f..%2fnube'], ['GET', '//malo.test/api/tendencias'], ['GET', 'http://malo.test/api/tendencias'], ['PATCH', '/api/tendencias'], ['GET', '/api/sonidos'], ['DELETE', '/api/proyectos/x/archivo'], ['DELETE', '/api/clones']];
for (const [metodo, ruta] of no) await assert.rejects(atenderPantalla({ metodo, ruta }), /ordenador/, `${metodo} ${ruta}`);
const mio = motor.proyectos()[0], pide = (metodo: string, ruta: string, cuerpo?: unknown) => atenderPantalla({ metodo, ruta, cuerpo });
for (const ruta of ['../estado.json', 'out.mp4', '']) await assert.rejects(pide('GET', `/api/proyectos/${mio.id}/archivo?ruta=${encodeURIComponent(ruta)}`), /ordenador/);
assert.equal((await pide('GET', `/api/proyectos/${mio.id}/archivo?ruta=${encodeURIComponent('../../secreto.md')}`)).estado, 404);
assert.match((await pide('GET', `/api/proyectos/${mio.id}/archivo?ruta=analisis.md`)).texto!, /Documento falso/);
const ficha = (await pide('GET', `/api/proyectos/${mio.id}`)).texto!; { const i = ficha.indexOf(JSON.stringify(tmp).slice(1, -1)); assert.equal(i < 0 ? '' : ficha.slice(i - 200, i + 80), '', 'sin rutas del PC'); } assert.equal(JSON.parse(ficha).proyecto.origen, 'Ícaro y el sol');
assert.equal((await pide('GET', '/api/tendencias')).estado, 200);
assert.equal((await pide('POST', '/api/tendencias/busquedas', { tema: '' })).estado, 400);
const lista = fotoProyectos(); assert.equal(lista[0].solicitud, 's1'); assert.ok(!JSON.stringify(lista).includes('carpeta'));
const cat = catalogo(); assert.deepEqual(cat.pc.estilos[0].fases.map((f) => f.id), ['guion', 'prueba', 'entrega']); assert.ok(cat.pc.voces.length > 100); assert.ok(!JSON.stringify(cat.pc.estilos).includes('"dir"'));
// Un proyecto empezado aquí pasa a seguirse desde la web; repetirlo cambia el enlace, no crea otro.
const propio = motor.crearProyecto({ estilo: 'prueba', origen: 'Hecho en el PC', opciones: { horizontal: true } });
for (const [id, solicitud] of [['a1', 'w1'], ['a2', 'w2']]) await atenderPublisher({ id, tipo: 'adoptar', datos: { proyecto: propio.id, solicitud } });
assert.deepEqual(db.prepare('SELECT solicitud FROM nube_solicitudes WHERE proyecto = ?').all(propio.id).map((x: any) => x.solicitud), ['w2']);
await atenderPublisher({ id: 'a3', tipo: 'adoptar', datos: { proyecto: '../x', solicitud: 'w3' } });
assert.equal(JSON.parse((db.prepare("SELECT respuesta FROM nube_publisher WHERE orden = 'a3'").get() as { respuesta: string }).respuesta).ok, false);
// El editor desde el celular: solo sus archivos, y a trozos en orden.
const E = `/api/proyectos/${mio.id}/edicion`, t0 = path.join(mio.carpeta, 'trabajo/out/edicion/horizontal'); fs.mkdirSync(t0, { recursive: true }); fs.writeFileSync(path.join(t0, 'imagen.mp4'), 'x'.repeat(9000)); fs.writeFileSync(path.join(t0, 'base.json'), '{}');
for (const [m, r] of [['PUT', `${E}/sonidos`], ['PUT', `${E}/imagenes`], ['GET', `${E}/web/capa.js`], ['GET', `${E}/capa/otro`], ['POST', `${E}/otra`], ['POST', `${E}/notas/x/borrar`]] as const) await assert.rejects(atenderPantalla({ metodo: m, ruta: r }), /ordenador/, r);
await assert.rejects(pide('POST', `${E}/medio`, { ruta: 'out/edicion/horizontal/imagen.mp4', v: 0 }), /no está conectada/);
const { medio, trozo } = await import('../src/nube/editor.js'), v = Math.round(fs.statSync(path.join(t0, 'imagen.mp4')).mtimeMs), antes = subidos.length;
const suyo = (ruta: string, version = v) => medio(mio.id, { ruta, v: version }, (x) => c.mandar(x));
for (const ruta of ['out/edicion/horizontal/base.json', '../estado.json', 'out/edicion/horizontal/../../../estado.json', 'guion.json', 'C:/x.mp4']) await assert.rejects(suyo(ruta), /no es del editor/);
await assert.rejects(suyo('out/edicion/horizontal/imagen.mp4', v - 5), /cambiar/); await assert.rejects(suyo('out/edicion/vertical/imagen.mp4'), /ya no está/);
bytes = 0; const [m1, m2] = await Promise.all([suyo('out/edicion/horizontal/imagen.mp4'), suyo('out/edicion/horizontal/imagen.mp4')]);
assert.deepEqual([m1, m2], [{ listo: true }, { listo: true }]); assert.deepEqual(subidos.slice(antes), [`editor/${mio.id}/${v}/out/edicion/horizontal/imagen.mp4`], 'dos peticiones, una subida'); assert.equal(bytes, 9000); assert.equal(dias.at(-1), 1);
assert.equal((db.prepare("SELECT COUNT(*) AS n FROM nube_archivos WHERE ruta LIKE 'editor/%'").get() as { n: number }).n, 0, 'no cuenta como resultado del vídeo');
const sube = (x: object) => trozo(mio.id, { subida: 'abcdefgh1', tipo: 'sonidos', nombre: 'a.mp3', b64: 'AAAA', ...x });
await assert.rejects(sube({ n: 1 }), /entero/); assert.deepEqual(await sube({ n: 0 }), { ok: true }); await assert.rejects(sube({ n: 0 }), /entero/); await assert.rejects(sube({ n: 1, tipo: 'otro' }), /no válido/); await assert.rejects(sube({ subida: '../x', n: 0 }), /no válido/);
await assert.rejects(sube({ n: 1, b64: 'A'.repeat(36_000_000) }), /25 MB/);
// Clonar la voz desde el celular: la grabación llega a trozos y lo que tarda se pregunta por su número.
const di = async (m: string, r: string, c?: unknown) => JSON.parse((await pide(m, r, c)).texto!);
const fin = async ({ tarea }: { tarea: string }) => { for (;;) { const x = await di('GET', `/api/tareas/${tarea}`); if (x.lista) return x.valor; await new Promise((ok) => setTimeout(ok, 50)); } };
assert.equal((await di('GET', '/api/clones')).clonacion.instalada, true);
const parte = (x: object) => di('POST', '/api/clones/trozo', { subida: 'voz-prueba', b64: 'AAAA', ...x });
assert.deepEqual(await parte({ n: 0, ultimo: false }), { ok: true });
const grabada = await fin(await parte({ n: 1, ultimo: true })); assert.match(grabada.id, /^clon-/); assert.equal(grabada.usado, 9);
assert.equal((await pide('PUT', `/api/clones/${grabada.id}`, { nombre: 'Mía', genero: 'hombre' })).estado, 400, 'sin permiso no se guarda');
assert.equal((await pide('PUT', `/api/clones/${grabada.id}`, { nombre: 'Mía', genero: 'hombre', permiso: true })).estado, 200);
assert.deepEqual((await di('GET', '/api/clones')).clones.map((x: any) => x.nombre), ['Mía']);
const dicho = await fin(await di('POST', `/api/clones/${grabada.id}/decir`, { texto: 'hola desde el gimnasio', idioma: 'es' })); assert.ok(!JSON.stringify(dicho).includes(JSON.stringify(tmp).slice(1, -1)), 'sin rutas del PC');
const suena = await pide('GET', `/api/clones/${grabada.id}/audio/${dicho.archivo}`); assert.equal(suena.tipo, 'audio/mpeg'); assert.ok(Buffer.from(suena.b64!, 'base64').length > 2000);
await assert.rejects(fin(await di('POST', `/api/clones/${grabada.id}/decir`, { texto: 'FALLA', idioma: 'es' })), /fallo simulado/);
await assert.rejects(pide('POST', `/api/clones/${grabada.id}/decir`, { texto: 'x', idioma: 'zz' }), /Idioma/); await assert.rejects(pide('GET', `/api/clones/${grabada.id}/audio/ficha.json`), /No existe/);
await assert.rejects(pide('GET', '/api/clones/..%2f..%2fx/audio/ref.wav'), /ordenador/); await assert.rejects(pide('POST', '/api/clones/grabacion'), /ordenador/); await assert.rejects(pide('GET', '/api/tareas/no-existe'), /otra vez/);
assert.equal((await pide('DELETE', `/api/clones/${grabada.id}`)).estado, 200); assert.equal((await di('GET', '/api/clones')).clones.length, 0);
// Borrar un proyecto desde el celular lo borra de verdad en el PC.
assert.ok((await di('GET', `/api/proyectos/${propio.id}/tamano`)).archivos >= 0);
assert.equal((await pide('DELETE', `/api/proyectos/${propio.id}`)).estado, 200); assert.equal(motor.proyecto(propio.id), undefined); assert.ok(!fs.existsSync(propio.carpeta));
const nada = await pide('DELETE', '/api/proyectos/no-existe'); assert.equal(nada.estado, 400); assert.ok(!nada.texto!.includes(JSON.stringify(tmp).slice(1, -1)));
// Casting y Productos desde el celular: crear, subir una imagen grande, verla en pequeño y borrar. Nada de claves ni de instalar.
for (const [m, r] of [['PUT', '/api/productos/fotos/pexels'], ['DELETE', '/api/productos/fotos/pexels'], ['POST', '/api/productos/typst'], ['GET', '/api/productos/x/descarga/h/pdf'], ['POST', '/api/casting/x/imagenes'], ['GET', '/api/oficina/directo'], ['GET', '/api/casting/x/../../nube'], ['POST', '/api/dora/otra']] as const) await assert.rejects(pide(m, r), /ordenador/, `${m} ${r}`);
const { execFileSync } = await import('node:child_process'), grande = path.join(tmp, 'grande.png');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'nullsrc=s=1400x1000,geq=random(1)*255:128:128', '-frames:v', '1', grande]);
const libro = await di('POST', '/api/productos', { titulo: 'Guía', idea: 'Una idea' }), png = fs.readFileSync(grande); assert.ok(libro.id, JSON.stringify(libro)); assert.ok(png.length > 900_000);
const manda = async (ruta: string, b: Buffer, nombre: string) => { const subida = crypto.randomUUID(); for (let n = 0; ; n++) { const ultimo = (n + 1) * 600_000 >= b.length, r = await di('POST', '/api/subir', { ruta, nombre, subida, n, ultimo, b64: b.subarray(n * 600_000, (n + 1) * 600_000).toString('base64') }); if (ultimo) return fin(r); } };
const con = await manda(`/api/productos/${libro.id}/material`, png, 'Foto ñ.png'); assert.equal(con.material[0].nombre, 'Foto ñ.png');
const foto = await pide('GET', `/api/productos/${libro.id}/material/${con.material[0].id}`); assert.match(foto.tipo, /^image\//); assert.ok(foto.b64!.length < 1_800_000);
await assert.rejects(manda('/api/nube', png, 'x.png'), /ordenador/); await assert.rejects(manda(`/api/productos/${libro.id}/material`, Buffer.from('x'), 'malo.exe'));
assert.equal((await pide('DELETE', `/api/productos/${libro.id}`)).estado, 200);
// Descargar: a trozos, igual que el original.
const { trozoDeBajada } = await import('../src/nube/tareas.js'), pdf = Buffer.alloc(2_000_000, 7); let pedidas = 0;
const baja = (n: number) => trozoDeBajada('/x', n, async () => { pedidas++; return new Response(pdf, { headers: { 'content-disposition': "attachment; filename*=UTF-8''Gu%C3%ADa.pdf" } }); }) as Promise<{ b64: string; partes: number; nombre: string }>;
const trozos = [await baja(0), await baja(1), await baja(2)]; assert.equal(trozos[0].partes, 3); assert.equal(trozos[0].nombre, 'Guía.pdf'); assert.equal(pedidas, 1); assert.ok(Buffer.concat(trozos.map((x) => Buffer.from(x.b64, 'base64'))).equals(pdf)); await assert.rejects(baja(3), /no válido/);
await assert.rejects(pide('POST', '/api/bajar', { ruta: '/api/nube', n: 0 }), /ordenador/);
nube.close();
console.log('OK: conector con la web');
process.exit(0);
