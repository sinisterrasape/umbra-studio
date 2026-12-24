// Simulador de `claude -p --output-format stream-json` para pruebas sin gastar la suscripción.
// FAKE_MODO=ok (por defecto) | limite | sesion
import { randomUUID } from 'node:crypto';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: process.env.FAKE_MODO !== 'sesion', authMethod: 'simulado' })); process.exit(0); }
let prompt = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => (prompt += d));
process.stdin.on('end', async () => {
  const args = process.argv.slice(2);
  const i = args.indexOf('--resume');
  const sesion = i >= 0 ? args[i + 1] : randomUUID();
  const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
  out({ type: 'system', subtype: 'init', session_id: sesion, model: args[args.indexOf('--model') + 1], cwd: process.cwd() });
  const modo = process.env.FAKE_AGOTADAS?.includes('claude') ? 'limite' : process.env.FAKE_MODO ?? 'ok';
  if (process.env.FAKE_ESPERA) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_ESPERA)));
  if (modo === 'limite') {
    out({ type: 'result', subtype: 'success', is_error: true, api_error_status: 429, session_id: sesion, result: "You've hit your usage limit · resets 7pm" });
    process.exit(1);
  }
  if (modo === 'sesion') {
    out({ type: 'result', subtype: 'success', is_error: true, session_id: sesion, result: 'Failed to authenticate: OAuth session expired and could not be refreshed' });
    process.exit(1);
  }
  // FAKE_PROMPTS=1: guarda cada prompt recibido (para comprobar qué le llega a Claude)
  if (process.env.FAKE_PROMPTS) (await import('node:fs')).appendFileSync('prompts.log', prompt + '\n=====\n');
  (await import('node:fs')).writeFileSync('analisis.md', `# Documento falso

${prompt.slice(0, 200)}
`);
  out({ type: 'assistant', message: { content: [{ type: 'text', text: `Recibido (${prompt.length} caracteres).` }, { type: 'tool_use', name: 'Write', input: { file_path: 'falso.md' } }] } });
  out({ type: 'result', subtype: 'success', is_error: false, session_id: sesion, result: `hecho: ${prompt.slice(0, 40)}`, total_cost_usd: 0, num_turns: 1, duration_ms: 5 });
});
