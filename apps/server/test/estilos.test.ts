// npx tsx test/estilos.test.ts
const { cargarEstilos, fasesDe } = await import('../src/estilos/cargador.js');
const es = cargarEstilos();
for (const e of es) console.log(e.errores.length ? '✘' : '✔', e.id, '→', fasesDe(e).join(' > '), e.errores.join('; '));
const ok = ['100vs100', 'animatomia'].every((id) => es.some((e) => e.id === id && !e.errores.length));
process.exit(ok ? 0 : 1);
