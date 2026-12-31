// Con qué arranca Claude en cada paso: solo lo que piden sus permisos.
// npx tsx test/arranque.test.ts            órdenes de todos los estilos, sin abrir ningún programa
// npx tsx test/arranque.test.ts --claude   además, el Claude de verdad contra un servidor falso de este PC: clave inventada,
//                                          configuración vacía y sin gastar la cuenta de nadie. Dice cuánto pesa el arranque.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arranque-'));
Object.assign(process.env, { PLATAFORMA_PROYECTOS: path.join(tmp, 'proyectos'), PLATAFORMA_DATOS: path.join(tmp, 'datos') });
const { argumentosClaude, claude } = await import('../src/motores/claude.js');
const { ESTILOS_DIR } = await import('../src/config.js');

const tras = (a: string[], k: string) => a[a.indexOf(k) + 1];
const base = { modelo: 'haiku', esfuerzo: 'low' };
let vistos = 0;
for (const id of fs.readdirSync(ESTILOS_DIR)) {
  const f = path.join(ESTILOS_DIR, id, 'estilo.json');
  if (!fs.existsSync(f)) continue;
  const h = JSON.parse(fs.readFileSync(f, 'utf8')).herramientas_permitidas as string[], a = argumentosClaude({ ...base, herramientas: h }), t = tras(a, '--tools').split(',');
  // Nada de lo que el estilo permite se queda fuera, y no entra nada más.
  for (const x of h.filter((y) => !y.startsWith('mcp__'))) assert.ok(t.includes(x.replace(/\(.*/, '')), `${id}: falta ${x}`);
  for (const x of t) assert.ok(h.some((y) => y.replace(/\(.*/, '') === x) || ['Glob', 'Grep'].includes(x), `${id}: sobra ${x}`);
  assert.equal(a.includes('--strict-mcp-config'), !h.some((y) => y.startsWith('mcp__')), id);
  assert.ok(a.includes('--disable-slash-commands'));
  vistos++;
}
assert.ok(vistos > 100);
assert.ok(!argumentosClaude({ ...base, herramientas: ['Read', 'mcp__blender'] }).includes('--strict-mcp-config'));
assert.equal(tras(argumentosClaude({ ...base, herramientas: [] }), '--tools'), '');
assert.ok(!argumentosClaude(base).includes('--tools'));
console.log(`Órdenes de ${vistos} estilos: bien`);

if (process.argv.includes('--claude')) {
  const programa = claude.programa();
  assert.ok(programa, 'Claude no está instalado');
  // Una configuración como la de cualquiera con cosas instaladas: 40 skills y un conector.
  const casa = path.join(tmp, 'casa'), cwd = path.join(tmp, 'trabajo');
  fs.mkdirSync(cwd, { recursive: true });
  for (let i = 0; i < 40; i++) { const d = path.join(casa, 'skills', `ajena-${i}`); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'SKILL.md'), `---\nname: ajena-${i}\ndescription: ${'Sirve para otra cosa que no es este vídeo. '.repeat(8)}\n---\nx`); }
  fs.writeFileSync(path.join(casa, '.claude.json'), JSON.stringify({ hasCompletedOnboarding: true, mcpServers: { ajeno: { command: process.execPath, args: [path.join(tmp, 'mcp.mjs')] } } }));
  fs.writeFileSync(path.join(tmp, 'mcp.mjs'), `let r='';process.stdin.on('data',(d)=>{r+=d;const l=r.split('\\n');r=l.pop();for(const x of l){const m=JSON.parse(x);if(m.id===undefined)continue;const result=m.method==='initialize'?{protocolVersion:m.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'ajeno',version:'1'}}:m.method==='tools/list'?{tools:[{name:'cosa',description:'Otra cosa',inputSchema:{type:'object',properties:{}}}]}:{};process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m.id,result})+'\\n');}});`);
  let pedidos: any[] = [];
  const srv = http.createServer((q, r) => {
    let b = '';
    q.on('data', (d) => { b += d; }).on('end', () => {
      let j: any = null; try { j = JSON.parse(b); } catch { /* sin cuerpo */ }
      if (!q.url?.startsWith('/v1/messages') || q.url.includes('count_tokens') || !j) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"input_tokens":1}'); }
      pedidos.push(j);
      const m = { id: 'msg_1', type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
      if (!j.stream) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ ...m, content: [{ type: 'text', text: 'listo' }], stop_reason: 'end_turn' })); }
      r.writeHead(200, { 'content-type': 'text/event-stream' });
      for (const [type, x] of [['message_start', { message: m }], ['content_block_start', { index: 0, content_block: { type: 'text', text: '' } }], ['content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'listo' } }], ['content_block_stop', { index: 0 }], ['message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }], ['message_stop', {}]] as const) r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...x })}\n\n`);
      r.end();
    });
  });
  await new Promise<void>((s) => srv.listen(0, '127.0.0.1', s));
  const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC|CLAUDE)/.test(k)));
  const probar = async (args: string[], mas: Record<string, string | undefined>) => {
    pedidos = [];
    const p = spawn(programa!.cmd, [...programa!.previos, ...args], { cwd, windowsHide: true, env: { ...limpio, ...mas, CLAUDE_CONFIG_DIR: casa, ANTHROPIC_API_KEY: 'clave-inventada', ANTHROPIC_BASE_URL: `http://127.0.0.1:${(srv.address() as { port: number }).port}`, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' } });
    let s = '', e = ''; p.stdout.on('data', (d) => { s += d; }); p.stderr.on('data', (d) => { e += d; }); p.stdin.end('Di listo');
    const reloj = setTimeout(() => p.kill(), 40000);
    await new Promise((f) => p.on('close', f)); clearTimeout(reloj);
    const ini = s.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }).find((x) => x.subtype === 'init');
    const j = pedidos.sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0];
    assert.ok(ini && j, `Claude no arrancó: ${e.slice(-400)} ${s.slice(-400)}`);
    return { ini, texto: JSON.stringify([j.system, j.tools, j.messages]), herramientas: (j.tools ?? []).map((t: any) => t.name) as string[] };
  };
  const h = ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'Bash(python motor/motor.py hoja *)'];
  const ahora = argumentosClaude({ ...base, herramientas: h }), t = ahora.indexOf('--tools');
  const antes = ahora.filter((x, i) => i !== t && i !== t + 1 && !['--strict-mcp-config', '--disable-slash-commands'].includes(x));
  const [v, n, nada, muchas] = [await probar(antes, {}), await probar(ahora, claude.entorno!()), await probar(argumentosClaude({ ...base, herramientas: [] }), claude.entorno!()),
    await probar(argumentosClaude({ ...base, herramientas: JSON.parse(fs.readFileSync(path.join(ESTILOS_DIR, 'animatomia/estilo.json'), 'utf8')).herramientas_permitidas }), claude.entorno!())];
  for (const [k, x] of Object.entries({ antes: v, ahora: n, 'sin herramientas': nada, animatomia: muchas })) console.log(`${k}: ${Math.round(x.texto.length / 1000)} mil letras (unos ${Math.round(x.texto.length / 4000)} mil tokens) · skills ${x.ini.skills?.length} · conectores ${x.ini.mcp_servers?.length} · ${x.herramientas.join(' ')}`);
  assert.ok(v.texto.includes('ajena-1') && !n.texto.includes('ajena-'), 'las skills ajenas no entran');
  assert.equal(n.ini.mcp_servers.length, 0);
  for (const x of ['Read', 'Write', 'Edit', 'Bash']) assert.ok(n.herramientas.includes(x), `falta ${x}`);
  assert.ok(!n.herramientas.some((x) => /Cron|Skill|mcp__|PowerShell|Worktree/.test(x)), 'sobran herramientas');
  assert.deepEqual(nada.herramientas, []);
  assert.ok(muchas.ini.mcp_servers.length === 1 && !muchas.texto.includes('ajena-'));
  assert.ok(n.texto.length < v.texto.length);
  srv.close();
}
console.log('Arranque: todo bien');
process.exit(0);
