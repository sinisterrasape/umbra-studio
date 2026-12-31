// Simulador de Codex, Antigravity y Gemini CLI: imita su salida sin gastar ninguna cuenta. Lo distingue por los argumentos.
// FAKE_MODO=ok | limite | sesion | mudo | parado (agy: se para una vez a medias) | parada (siempre) | olvido (responde sin escribir).
// Guarda lo recibido en recibido.log de la carpeta de trabajo.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
const args = process.argv.slice(2);
let modo = process.env.FAKE_MODO ?? 'ok';
const tras = (x) => (args.includes(x) ? args[args.indexOf(x) + 1] : undefined);
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
// Sesión: codex login status / agy login --status. Con FAKE_SESION=archivo, «login» la inicia creándolo (demo).
if (args[0] === 'login') {
  const f = process.env.FAKE_SESION;
  if (f && args.length === 1) { fs.writeFileSync(f, ''); console.log('Sesión simulada iniciada.'); }
  process.exit(modo === 'sesion' || (f && !fs.existsSync(f)) ? 1 : 0);
}
let entrada = '';
for await (const d of process.stdin.setEncoding('utf8')) entrada += d;
const cual = args[0] === 'exec' ? 'codex' : args.includes('--input-format') ? 'agy' : 'gemini';
if (process.env.FAKE_AGOTADAS?.includes(cual)) modo = 'limite'; // FAKE_AGOTADAS=claude,agy,codex,gemini
const id = tras('resume') ?? tras('--conversation') ?? tras('--resume') ?? randomUUID();
const prompt = cual === 'agy' ? JSON.parse(entrada).message.content : entrada;
// saturado: solo responde el segundo modelo de reserva de Gemini.
if (modo === 'saturado' && tras('--model') !== 'flash-lite') { out({ type: 'init', session_id: id }); process.stderr.write('status: 503 high demand'); process.exit(1); }
// minuto: la primera vez pide esperar un segundo (o un minuto entero con FAKE_MODO=minutos).
if (modo.startsWith('minuto') && !fs.existsSync('espero')) { fs.writeFileSync('espero', ''); out({ type: 'init', session_id: id }); out({ type: 'result', status: 'error', error: { message: `Quota exceeded. Please retry in ${modo === 'minutos' ? '1m0' : '1.0'}s.` } }); process.exit(1); }
const error = { limite: 'You have hit your usage limit (quota exceeded)', sesion: 'Not logged in: authentication required' }[modo];
if (modo === 'mudo') { process.stderr.write('algo se rompió'); process.exit(3); }
fs.appendFileSync('recibido.log', JSON.stringify({ cual, id, args, prompt, clave: process.env.GEMINI_API_KEY ?? null }) + '\n');
const para = cual === 'agy' && (modo === 'parada' || (modo === 'parado' && !fs.existsSync('paro')));
if (para) fs.writeFileSync('paro', '');
if (!error && !para && modo !== 'olvido') fs.writeFileSync('analisis.md', `# Hecho por ${cual}\n`);
if (cual === 'codex') {
  out({ type: 'thread.started', thread_id: id }); out({ type: 'turn.started' });
  if (error) { out({ type: 'error', message: error }); out({ type: 'turn.failed', error: { message: error } }); process.exit(1); }
  out({ type: 'item.started', item: { id: '1', type: 'command_execution', command: 'python x', status: 'in_progress' } });
  out({ type: 'item.completed', item: { id: '2', type: 'file_change', changes: [{ path: 'analisis.md', kind: 'add' }] } });
  out({ type: 'item.completed', item: { id: '3', type: 'agent_message', text: 'hecho' } });
  out({ type: 'turn.completed', usage: {} });
} else if (cual === 'agy') {
  const paso = (step_update) => out({ event: 'step_update', step_update });
  out({ event: 'init', conversation_id: id, init: {} });
  if (error) { out({ event: 'result', result: { conversation_id: id, status: 'ERROR', response: '', error } }); process.exit(1); }
  if (para) {
    const tool_info = { parameters: { CommandLine: 'Get-ChildItem -Name' } };
    paso({ step_index: 1, state: 'ACTIVE', step_type: 'tool', tool_name: 'run_command', tool_info });
    paso({ step_index: 1, state: 'ERROR', step_type: 'tool', tool_name: 'run_command', tool_info: { ...tool_info, error: { type: 'TOOL_ERROR', message: 'permission check failed: user denied permission to run command' } } });
    out({ event: 'result', result: { conversation_id: id, status: 'SUCCESS', response: '', denied_actions: [{ action: 'command' }] } }); process.exit(0);
  }
  for (const state of ['ACTIVE', 'DONE']) paso({ step_index: 1, state, step_type: 'tool', tool_name: 'run_command', tool_info: { parameters: { CommandLine: 'python x' } } });
  paso({ step_index: 2, state: 'ACTIVE', step_type: 'agent_response', text_delta: 'he' }); paso({ step_index: 2, state: 'DONE', step_type: 'agent_response', text_delta: 'cho' });
  out({ event: 'result', result: { conversation_id: id, status: 'SUCCESS', response: 'hecho\n', duration_seconds: 1.5, num_turns: 1 } });
} else {
  out({ type: 'init', session_id: id, model: tras('--model') });
  if (error) { out({ type: 'result', status: 'error', error: { type: 'Error', message: modo === 'sesion' ? 'API key not valid' : error } }); process.exit(1); }
  out({ type: 'message', role: 'user', content: 'x' });
  out({ type: 'tool_use', tool_name: 'write_file', parameters: { file_path: 'analisis.md' } });
  out({ type: 'message', role: 'assistant', content: 'he', delta: true }); out({ type: 'message', role: 'assistant', content: 'cho', delta: true });
  out({ type: 'result', status: 'success', stats: { duration_ms: 1500 } });
}
