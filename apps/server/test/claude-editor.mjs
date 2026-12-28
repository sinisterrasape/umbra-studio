// IA simulada para editor.test.ts: si hay cambios preparados (FAKE_EDITOR: [[busca, pone], …]), los hace en las escenas; si no, lo de claude-stickman.mjs.
import fs from 'node:fs';
const orden = process.env.FAKE_EDITOR, escenas = ['escenas.js', 'escenas.py'].find((f) => fs.existsSync(f));
if (process.argv[2] !== 'auth' && orden && fs.existsSync(orden) && escenas) {
  let s = fs.readFileSync(escenas, 'utf8');
  for (const [busca, pone] of JSON.parse(fs.readFileSync(orden, 'utf8'))) { if (!s.includes(busca)) throw new Error(`no está: ${busca}`); s = s.replace(busca, () => pone); }
  fs.writeFileSync(escenas, s);
  await import('./claude-falso.mjs');
} else await import('./claude-stickman.mjs');
