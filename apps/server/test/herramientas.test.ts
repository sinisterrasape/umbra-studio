// npx tsx test/herramientas.test.ts
const { comprobarHerramientas } = await import('../src/herramientas.js');
for (const h of await comprobarHerramientas()) console.log(h.ok ? '✔' : h.obligatoria ? '✘' : '⚠', h.nombre, '|', h.detalle);
