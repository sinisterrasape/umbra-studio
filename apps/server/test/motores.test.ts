// Los cuatro motores de IA con simuladores, por la API: elegir, vídeo completo, cambios, límite, sin sesión y borrado.
// npx tsx test/motores.test.ts        (con el programa real y tu cuenta: --real <motor>, un turno muy corto)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
let fallos = 0;
const ok = (n: string, c: boolean, x: unknown = '') => { console.log(c ? '✔' : '✘', n, c ? '' : x); if (!c) fallos++; };

if (process.argv.includes('--real')) {
  const { motorDe } = await import('../src/motores/index.js');
  const { lanzarTurno } = await import('../src/motores/comun.js');
  const m = motorDe(process.argv[process.argv.indexOf('--real') + 1]);
  console.log(m.nombre, await m.estado());
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), `real-${m.id}-`));
  const turno = (prompt: string, resume?: string) => lanzarTurno(m, { cwd, prompt, resume, modelo: 'haiku', esfuerzo: 'low', herramientas: ['Read', 'Write', 'Edit'], logFile: path.join(cwd, 'salida.log'), onEvento: (e) => console.log('  ', JSON.stringify(e).slice(0, 160)) }).resultado;
  const a = await turno('Crea el archivo hola.txt con la palabra hola. Después responde solo: listo');
  ok('escribe un archivo', a.ok && fs.existsSync(path.join(cwd, 'hola.txt')), a);
  const b = await turno('¿Qué palabra escribiste en el archivo? Responde solo esa palabra.', a.sesionId);
  ok('sigue la misma conversación', b.ok && /hola/i.test(b.texto), b);
  console.log(cwd);
  process.exit(fallos ? 1 : 0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'motores-')), est = path.join(tmp, 'estilos/demo');
for (const d of ['skill', 'plantilla', 'fases']) fs.mkdirSync(path.join(est, d), { recursive: true });
fs.writeFileSync(path.join(est, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est, 'fases/a.md'), 'Escribe analisis.md');
fs.writeFileSync(path.join(est, 'estilo.json'), JSON.stringify({ id: 'demo', nombre: 'Demo', descripcion: '', entrada: 'idea', skill: 'skill', plantilla: 'plantilla',
  herramientas_permitidas: ['Read', 'Write', 'WebSearch', 'Bash(python motor/motor.py hoja *)', 'Bash(python -m json.tool *)'],
  fases: { analisis: { modelo: 'opus', esfuerzo: 'max', instrucciones: 'fases/a.md', documento: 'analisis.md' } } }));
const google = http.createServer((q, r) => { r.statusCode = q.headers['x-goog-api-key'] === 'clave-buena-1234567890' ? 200 : 400; r.end('{}'); }).listen(0);
const falso = path.join(dir, 'motores-falsos.mjs');
Object.assign(process.env, {
  PLATAFORMA_ESTILOS: path.join(tmp, 'estilos'), PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos'),
  PLATAFORMA_CLAUDE_FAKE: path.join(dir, 'claude-falso.mjs'), PLATAFORMA_CHATGPT_FAKE: falso, PLATAFORMA_ANTIGRAVITY_FAKE: falso, PLATAFORMA_GEMINI_FAKE: falso,
  CODEX_HOME: path.join(tmp, 'codex'), CLAUDE_CONFIG_DIR: path.join(tmp, 'claude'), PLATAFORMA_GEMINI_URL: `http://127.0.0.1:${(google.address() as { port: number }).port}`,
});
const { crearApp } = await import('../src/api/app.js');
const { permisosAntigravity } = await import('../src/motores/antigravity.js');
const { politicaGemini } = await import('../src/motores/gemini.js');
const { db } = await import('../src/db.js');
const app = crearApp();
const pedir = async (ruta: string, method = 'GET', b?: unknown, origin?: string) => {
  const r = await app.fetch(new Request(`http://localhost${ruta}`, { method, headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) }, body: b ? JSON.stringify(b) : undefined }));
  return { status: r.status, json: await r.json() as any };
};
const esperar = async (id: string) => { for (let i = 0; i < 150; i++) { const d = (await pedir(`/api/proyectos/${id}`)).json; if (!d.trabajando && d.fases[1].estado !== 'pendiente') return d; await new Promise((r) => setTimeout(r, 100)); } throw new Error('tiempo'); };
const recibido = (d: any) => fs.readFileSync(path.join(d.proyecto.carpeta, 'trabajo/recibido.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

ok('sin elegir, usa Claude', (await pedir('/api/motores/activo')).json.id === 'claude');
ok('rechaza un motor que no existe', (await pedir('/api/motores', 'PUT', { primera: 'otro' })).status === 400);
ok('otra web no puede cambiarlo', (await pedir('/api/motores', 'PUT', { primera: 'gemini' }, 'https://malo.example')).status === 403);
ok('Gemini sin clave: sin sesión', (await pedir('/api/motores/gemini')).json.sesion === false);
ok('rechaza una clave mala', (await pedir('/api/motores/gemini/clave', 'PUT', { clave: 'clave-mala-1234567890' })).status === 400);
ok('acepta la buena', (await pedir('/api/motores/gemini/clave', 'PUT', { clave: 'clave-buena-1234567890' })).status === 200);
const ficha = await pedir('/api/motores/gemini');
ok('la clave no sale del servidor', ficha.json.sesion && !JSON.stringify(ficha.json).includes('clave-buena'));

for (const id of ['chatgpt', 'antigravity', 'gemini']) {
  process.env.FAKE_MODO = 'ok';
  await pedir('/api/motores', 'PUT', { primera: id });
  const p = (await pedir('/api/proyectos', 'POST', { estilo: 'demo', origen: 'una idea' })).json;
  let d = await esperar(p.id);
  ok(`${id}: termina la fase`, d.fases[1].estado === 'esperando' && d.motor.id === id, d.fases[1]);
  const ev = d.eventos.filter((e: any) => e.tipo === 'claude').map((e: any) => e.datos);
  ok(`${id}: texto unido y herramientas una vez`, ev.filter((e: any) => e.tipo === 'texto').map((e: any) => e.texto).join() === 'hecho' && ev.filter((e: any) => e.tipo === 'herramienta').length === (id === 'chatgpt' ? 2 : 1), ev);
  ok(`${id}: recibe las equivalencias`, recibido(d)[0].prompt.includes('`python motor/motor.py hoja …`'));
  ok(`${id}: solo Gemini recibe la clave`, (recibido(d)[0].clave !== null) === (id === 'gemini'));
  // Cambiar de motor no afecta a un proyecto empezado, que sigue en la misma conversación.
  await pedir('/api/motores', 'PUT', { primera: null });
  await pedir(`/api/proyectos/${p.id}/cambios`, 'POST', { texto: 'más corto' });
  d = await esperar(p.id);
  const [uno, dos] = recibido(d);
  ok(`${id}: los cambios siguen la conversación`, dos?.id === uno.id && dos.cual === uno.cual && d.fases[1].estado === 'esperando', dos);
  for (const [modo, estado] of [['limite', 'limite'], ['sesion', 'sin_sesion'], ['mudo', 'error']]) {
    process.env.FAKE_MODO = modo;
    await pedir(`/api/proyectos/${p.id}/cambios`, 'POST', { texto: 'otra vez' });
    d = await esperar(p.id);
    ok(`${id}: ${modo} → ${estado}`, d.fases[1].estado === estado, d.fases[1]);
  }
  if (id === 'gemini') {
    process.env.FAKE_MODO = 'saturado';
    await pedir(`/api/proyectos/${p.id}/cambios`, 'POST', { texto: 'otra vez' });
    d = await esperar(p.id);
    const u = recibido(d).at(-1);
    ok('gemini: saturado → sigue con el modelo de reserva', d.fases[1].estado === 'esperando' && u.args.includes('flash-lite') && u.id === uno.id, d.fases[1]);
  }
  if (id === 'gemini') {
    process.env.FAKE_MODO = 'minuto';
    await pedir(`/api/proyectos/${p.id}/cambios`, 'POST', { texto: 'otra vez' });
    d = await esperar(p.id);
    ok('gemini: límite por minuto → espera y sigue', d.fases[1].estado === 'esperando' && d.eventos.some((e: any) => e.tipo === 'aviso' && /Sigo en 1 s/.test(e.datos.texto)), d.fases[1]);
    fs.rmSync(path.join(d.proyecto.carpeta, 'trabajo/espero'));
    process.env.FAKE_MODO = 'minutos';
    await pedir(`/api/proyectos/${p.id}/cambios`, 'POST', { texto: 'otra vez' });
    for (let i = 0; i < 50 && !(await pedir(`/api/proyectos/${p.id}`)).json.eventos.some((e: any) => /Sigo en 60 s/.test(e.datos.texto ?? '')); i++) await new Promise((r) => setTimeout(r, 100));
    await pedir(`/api/proyectos/${p.id}/cancelar`, 'POST', {});
    d = await esperar(p.id);
    ok('gemini: se puede cancelar durante la espera', d.fases[1].estado === 'interrumpida', d.fases[1]);
  }
  if (id !== 'antigravity') {
    const base = path.join(tmp, id === 'chatgpt' ? 'codex/sessions/2026/12' : 'datos/gemini/.gemini/tmp/x/chats');
    fs.mkdirSync(base, { recursive: true });
    const suyo = path.join(base, `sesion-${id === 'gemini' ? uno.id.slice(0, 8) : uno.id}.jsonl`), ajeno = path.join(base, 'sesion-ajena.jsonl');
    for (const f of [suyo, ajeno]) fs.writeFileSync(f, '{}');
    await pedir(`/api/proyectos/${p.id}`, 'DELETE');
    ok(`${id}: al borrar, borra solo su conversación`, !fs.existsSync(suyo) && fs.existsSync(ajeno));
  }
}
process.env.FAKE_MODO = 'ok';
const viejo = (await pedir('/api/proyectos', 'POST', { estilo: 'demo', origen: 'una idea' })).json;
db.prepare('UPDATE proyectos SET motor = NULL WHERE id = ?').run(viejo.id);
ok('un proyecto de antes sigue con Claude', (await esperar(viejo.id)).motor.id === 'claude');

// Relevo: Claude y Antigravity se agotan y sigue ChatGPT; si se agotan todas, el proyecto queda como estaba.
ok('orden: Claude, Antigravity, ChatGPT, Gemini', (await pedir('/api/motores')).json.motores.map((m: any) => m.id).join() === 'claude,antigravity,chatgpt,gemini');
process.env.FAKE_AGOTADAS = 'claude,agy';
const rel = (await pedir('/api/proyectos', 'POST', { estilo: 'demo', origen: 'una idea' })).json;
let d = await esperar(rel.id);
ok('relevo: termina ChatGPT', d.fases[1].estado === 'esperando' && d.motor.id === 'chatgpt' && d.eventos.filter((e: any) => /continúa/.test(e.datos.texto ?? '')).length === 2, d.fases[1]);
ok('relevo: sabe que empezó otra IA', recibido(d).at(-1).prompt.includes('Otra IA ya trabajó en esta fase'));
process.env.FAKE_AGOTADAS = 'claude,agy,codex,gemini';
const s0 = recibido(d).at(-1).id;
await pedir(`/api/proyectos/${rel.id}/cambios`, 'POST', { texto: 'más corto' });
d = await esperar(rel.id);
ok('relevo: todas agotadas → espera con la que iba', d.fases[1].estado === 'limite' && d.motor.id === 'chatgpt' && /Tampoco pueden seguir/.test(d.fases[1].mensaje), d.fases[1]);
ok('relevo: la petición sale una sola vez en el chat', d.eventos.filter((e: any) => e.tipo === 'usuario').length === 1);
delete process.env.FAKE_AGOTADAS;
await pedir(`/api/proyectos/${rel.id}/reintentar`, 'POST', {});
d = await esperar(rel.id);
ok('relevo: al reintentar sigue su conversación', d.fases[1].estado === 'esperando' && recibido(d).at(-1).id === s0, d.fases[1]);

// La IA se para a medias o no escribe lo suyo: se le pide seguir una vez y no se renderiza sin sus archivos.
const est2 = path.join(tmp, 'estilos/corto');
for (const x of ['skill', 'plantilla', 'fases']) fs.mkdirSync(path.join(est2, x), { recursive: true });
fs.writeFileSync(path.join(est2, 'plantilla/ESTADO.md'), '# ESTADO\n');
fs.writeFileSync(path.join(est2, 'fases/a.md'), 'Escribe analisis.md\n\n<!-- umbra escribe: analisis.md -->\n');
fs.writeFileSync(path.join(est2, 'render.mjs'), "import fs from 'node:fs'; fs.appendFileSync('render.txt', 'x');");
fs.writeFileSync(path.join(est2, 'estilo.json'), JSON.stringify({ id: 'corto', nombre: 'Corto', descripcion: '', entrada: 'idea', skill: 'skill', plantilla: 'plantilla', herramientas_permitidas: ['Read', 'Write'],
  fases: { analisis: { modelo: 'opus', esfuerzo: 'low', instrucciones: 'fases/a.md', local: ['node {estilo}/render.mjs'], entregables: ['render.txt'] } } }));
await pedir('/api/motores', 'PUT', { primera: 'antigravity' });
const corto = async (modo: string) => { process.env.FAKE_MODO = modo; return esperar((await pedir('/api/proyectos', 'POST', { estilo: 'corto', origen: 'una idea' })).json.id); };
const renders = (x: any) => { const f = path.join(x.proyecto.carpeta, 'trabajo/render.txt'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').length : 0; };
d = await corto('parado');
let v = recibido(d);
ok('parada a medias: sigue una vez y termina', d.fases[1].estado === 'esperando' && v.length === 2 && v[1].id === v[0].id && v[1].prompt.includes('Get-ChildItem -Name') && renders(d) === 1, d.fases[1]);
ok('parada a medias: se cuenta en el chat y no gana permisos', d.eventos.some((e: any) => e.tipo === 'aviso' && /se paró a medias/.test(e.datos.texto)) && JSON.stringify(v[0].args.slice(0, 8)) === JSON.stringify(v[1].args.slice(0, 8)) && !v[1].args.join().includes('Get-ChildItem'));
d = await corto('parada');
ok('parada siempre: solo se insiste una vez y no se renderiza', d.fases[1].estado === 'error' && d.fases[1].etapa === 'claude' && recibido(d).length === 2 && renders(d) === 0, d.fases[1]);
d = await corto('olvido');
ok('sin su archivo: para antes de renderizar', d.fases[1].estado === 'error' && /sin dejar escrito: analisis\.md/.test(d.fases[1].mensaje) && renders(d) === 0 && recibido(d).length === 1, d.fases[1]);
process.env.FAKE_MODO = 'ok';
db.prepare("UPDATE fases SET etapa = 'local:0' WHERE proyecto_id = ? AND nombre = 'analisis'").run(d.proyecto.id); // como quedaba antes
await pedir(`/api/proyectos/${d.proyecto.id}/reintentar`, 'POST', {});
d = await esperar(d.proyecto.id);
ok('sin su archivo: Reintentar vuelve a la IA y termina', d.fases[1].estado === 'esperando' && renders(d) === 1 && recibido(d).at(-1).prompt.includes('Todavía falta que escribas: analisis.md'), d.fases[1]);
await pedir('/api/motores', 'PUT', { primera: null });
const { sinEscribir } = await import('../src/proyectos/escritos.js');
const hoja = path.join(dir, '../../../estilos/_comun/umbra/fases/entrega.md'), vacia = fs.mkdtempSync(path.join(tmp, 'hoja-'));
const falta = (extras: object) => sinEscribir(fs.readFileSync(hoja, 'utf8'), vacia, { extras } as any).join('|');
ok('un archivo por idioma adicional', falta({}) === 'metadatos.json' && falta({ en: {}, fr: {} }) === 'metadatos.json|traducciones/en.json|traducciones/fr.json', falta({ en: {} }));
fs.writeFileSync(path.join(vacia, 'metadatos.json'), '{ roto');
ok('un JSON roto cuenta como no escrito', falta({}) === 'metadatos.json (no es un JSON válido)');

// Los estilos con instrucciones propias, con su plantilla de verdad: recién copiada, lo que trae es de otro vídeo y no cuenta.
const reales = path.join(dir, '../../../estilos'), cr = (s: string) => s.replaceAll('\n', '\r\n');
const deEstilo = (estilo: string, fase: string, plantilla: string, o: object, escritos: string[] = []) => {
  const pl = path.join(reales, estilo, plantilla), t = fs.mkdtempSync(path.join(tmp, 'estilo-'));
  fs.cpSync(pl, t, { recursive: true, filter: (x) => !/node_modules|public/.test(path.relative(pl, x)) });
  for (const x of escritos) { fs.mkdirSync(path.dirname(path.join(t, x)), { recursive: true }); fs.writeFileSync(path.join(t, x), x.endsWith('.json') ? '{"title":"nuevo"}' : 'nuevo'); }
  const a = path.join(t, 'localization/fr.json'); if (fs.existsSync(a) && !escritos.includes('localization/fr.json')) fs.writeFileSync(a, cr(fs.readFileSync(a, 'utf8').replaceAll('\r\n', '\n')));
  return sinEscribir(fs.readFileSync(path.join(reales, estilo, `fases/${fase}.md`), 'utf8'), t, { idioma: 'es', horizontal: true, vertical: false, extras: {}, ...o } as any, pl).join('|');
};
const P1 = 'skill/100vs100/template', P2 = 'skill/animatomia/template', deEjemplo = ' (sigue siendo el de la plantilla)';
let q = [deEstilo('100vs100', 'guion', P1, {}), deEstilo('100vs100', 'guion', P1, { horizontal: false, vertical: true }), deEstilo('100vs100', 'guion', P1, {}, ['src/story/guion.ts'])];
ok('100 vs 100: el guion de ejemplo no cuenta, y solo se miran los formatos elegidos', q[0] === `src/story/guion.ts${deEjemplo}` && q[1] === `src/story/short.ts${deEjemplo}` && q[2] === '', q);
q = [deEstilo('100vs100', 'entrega', P1, { extras: { fr: {}, it: {} } }), deEstilo('100vs100', 'entrega', P1, { idioma: 'en', extras: { fr: {} } }, ['localization/en.json', 'localization/fr.json'])];
ok('100 vs 100: textos de cada idioma elegido, sin los del Experimento 001', q[0] === `localization/es.json${deEjemplo}|localization/fr.json${deEjemplo}|localization/it.json` && q[1] === '', q);
q = [deEstilo('animatomia', 'guion', P2, {}), deEstilo('animatomia', 'guion', P2, {}, ['src/guiones/activo.ts']), deEstilo('animatomia', 'entrega', P2, { extras: { en: {} } }), deEstilo('animatomia', 'entrega', P2, {}, ['localization/es.json'])];
ok('Animatomía: guion activo y textos por idioma', q[0] === `src/guiones/activo.ts${deEjemplo}` && q[1] === '' && q[2] === 'localization/es.json|localization/en.json' && q[3] === '', q);
q = [deEstilo('positive-music', 'preparar', 'plantilla', {}), deEstilo('positive-music', 'preparar', 'plantilla', {}, ['mezcla.json', 'metadatos.md'])];
ok('Positive Music: mezcla y metadatos', q[0] === 'mezcla.json|metadatos.md' && q[1] === '', q);

// Permisos: la orden del estilo pasa y no se puede encadenar otra detrás.
const [, , , regla] = [0, ...permisosAntigravity({ herramientas: ['WebSearch', 'Bash(python motor/motor.py hoja *)'], carpetasExtra: ['C:\\entrada'] }, true)] as string[];
const re = new RegExp(`^${regla.slice('command(regex:'.length, -1)}$`);
ok('Antigravity: permite la orden del estilo', re.test('python motor/motor.py hoja --formato horizontal --t 3.0,3.2') && re.test('python motor/motor.py hoja'), regla);
ok('Antigravity: no permite otras', !['python motor/motor.py hoja; del x', 'python motor/motor.py hoja && x', 'python motor/motor.py hojas', 'python motor/motorXpy hoja', 'python motor/motor.py hoja $(x)'].some((x) => re.test(x)));
ok('Gemini: política sin permisos de más', politicaGemini(['Read']) === '' && politicaGemini(['Bash(npm run *)']).includes('commandPrefix = ["npm run"]'));
// ChatGPT: su herramienta «ejecutar», hablando MCP de verdad.
const { permitida } = await import('../src/motores/ordenes-mcp.mjs' as string);
const lista = [{ orden: 'node --version', resto: false }, { orden: 'python motor/motor.py hoja', resto: true }];
ok('ChatGPT: permite solo las órdenes del estilo', permitida('python motor/motor.py hoja --t 3.0,3.2', lista) && !['node --version x', 'node -e 1', 'python motor/motor.py hojas', 'python motor/motor.py hoja & del x', 'python motor/motor.py hoja\nx', 'python motor/motor.py hoja $(x)', 'python motor/motor.py hoja %PATH%'].some((x) => permitida(x, lista)));
const mcp = spawn(process.execPath, [path.join(dir, '../src/motores/ordenes-mcp.mjs'), Buffer.from(JSON.stringify(lista)).toString('base64')]);
let dicho = '';
mcp.stdout.on('data', (x) => (dicho += x));
for (const [i, x] of [{ method: 'initialize', params: {} }, { method: 'tools/list' }, ...['node --version', 'node -e 1'].map((orden) => ({ method: 'tools/call', params: { name: 'ejecutar', arguments: { orden } } }))].entries()) mcp.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: i, ...x })}\n`);
for (let i = 0; i < 50 && dicho.trim().split('\n').length < 4; i++) await new Promise((r) => setTimeout(r, 100));
mcp.stdin.end();
const resp = dicho.trim().split('\n').map((l) => JSON.parse(l)).sort((a, b) => a.id - b.id);
ok('ChatGPT: ejecuta y responde', resp[1]?.result.tools[0].name === 'ejecutar' && resp[2]?.result.content[0].text.includes(process.version) && resp[3]?.result.isError === true, dicho);
google.close();
process.exit(fallos ? 1 : 0);
