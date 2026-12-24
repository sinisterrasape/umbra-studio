// Herramienta «ejecutar» para ChatGPT (servidor MCP por stdin/stdout). La zona aislada de Codex no puede abrir Python ni el
// navegador que dibuja; esto ejecuta, fuera de ella, solo las órdenes que permite el estilo y en la carpeta del vídeo.
// Uso: node ordenes-mcp.mjs <órdenes en base64: [{ orden, resto }]>
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';

const MAX_MS = 9 * 60 * 1000, MAX_TEXTO = 8000;

/** La orden permitida, sola o seguida de argumentos con caracteres normales: nada de encadenar, redirigir ni sustituir. */
export function permitida(texto, ordenes) {
  if (!/^[\p{L}\p{N}_ .,:/\\="'*?@+-]+$/u.test(texto)) return false;
  return ordenes.some(({ orden, resto }) => texto === orden || (resto && texto.startsWith(`${orden} `)));
}

const enMarcha = new Set();
function parar(h) {
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(h.pid), '/T', '/F'], { windowsHide: true, detached: true, stdio: 'ignore' }).unref();
  else try { process.kill(-h.pid, 'SIGTERM'); } catch { /* ya terminó */ }
}
function ejecutar(texto) {
  return new Promise((resolve) => {
    let salida = '';
    const h = spawn(texto, { shell: true, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    enMarcha.add(h);
    const t = setTimeout(() => { salida += '\nCancelada: tardaba demasiado.'; parar(h); }, MAX_MS);
    const fin = (codigo) => { clearTimeout(t); enMarcha.delete(h); resolve({ codigo, salida: salida.slice(-MAX_TEXTO) }); };
    for (const s of [h.stdout, h.stderr]) { s.setEncoding('utf8'); s.on('data', (d) => { salida = (salida + d).slice(-4 * MAX_TEXTO); }); }
    h.on('error', (e) => { salida += String(e); fin(-1); });
    h.on('close', fin);
  });
}

function servir(ordenes) {
  const responder = (id, r) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...r })}\n`);
  const lista = ordenes.map((o) => o.orden + (o.resto ? ' …' : '')).join(', ');
  const entrada = readline.createInterface({ input: process.stdin });
  entrada.on('line', async (l) => {
    let m;
    try { m = JSON.parse(l); } catch { return; }
    if (m.id === undefined) return;
    if (m.method === 'initialize') return responder(m.id, { result: { protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'umbra', version: '1.0.0' } } });
    if (m.method === 'ping') return responder(m.id, { result: {} });
    if (m.method === 'tools/list') return responder(m.id, { result: { tools: [{ name: 'ejecutar', description: `Ejecuta una orden en la carpeta de trabajo. Permitidas: ${lista}. Una cada vez, sin encadenar ni redirigir.`, inputSchema: { type: 'object', properties: { orden: { type: 'string', description: 'La orden completa' } }, required: ['orden'] } }] } });
    if (m.method !== 'tools/call') return responder(m.id, { error: { code: -32601, message: 'No disponible' } });
    const texto = String(m.params?.arguments?.orden ?? '').trim();
    if (!permitida(texto, ordenes)) return responder(m.id, { result: { isError: true, content: [{ type: 'text', text: `Orden no permitida. Solo: ${lista}` }] } });
    const r = await ejecutar(texto);
    responder(m.id, { result: { isError: r.codigo !== 0, content: [{ type: 'text', text: `Código ${r.codigo}\n${r.salida}` }] } });
  });
  // Codex terminó o se canceló la fase: no dejar nada en marcha.
  entrada.on('close', () => { enMarcha.forEach(parar); process.exit(0); });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) servir(JSON.parse(Buffer.from(process.argv[2], 'base64').toString('utf8')));
