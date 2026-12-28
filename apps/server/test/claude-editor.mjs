// IA simulada para editor.test.ts: si hay cambios preparados (FAKE_EDITOR: [[busca, pone], …]), los hace en las escenas; si hay que poner al día
// una traducción, traduce solo lo que cambió; si no, lo de claude-stickman.mjs.
import fs from 'node:fs';
const orden = process.env.FAKE_EDITOR, escenas = ['escenas.js', 'escenas.py'].find((f) => fs.existsSync(f)), leer = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
if (process.argv[2] !== 'auth' && orden && fs.existsSync(orden) && escenas) {
  let s = fs.readFileSync(escenas, 'utf8');
  for (const [busca, pone] of JSON.parse(fs.readFileSync(orden, 'utf8'))) { if (!s.includes(busca)) throw new Error(`no está: ${busca}`); s = s.replace(busca, () => pone); }
  fs.writeFileSync(escenas, s);
  await import('./claude-falso.mjs');
} else {
  const editadas = process.argv[2] === 'auth' ? null : leer('traducciones/editadas.json'), origen = leer('traducciones/origen.json');
  await import(origen ? './claude-falso.mjs' : './claude-stickman.mjs');
  if (editadas) {
    const tr = leer('traducciones/en.json'), g = leer('guion.json');
    for (const [f, e] of Object.entries(editadas)) {
      for (const [k, x] of Object.entries(e)) if (x?.texto) ((tr.subtitulos ??= {})[f] ??= {})[k] = `EN ${x.texto}`;
      origen?.en?.[f]?.lineas.forEach((x, k) => { if (g[f].lineas[k].texto !== x) tr[f][k] = 'New words.'; });
    }
    fs.writeFileSync('traducciones/en.json', JSON.stringify(tr));
  }
}
