// Productos: la IA (simulada) escribe la muestra, el resto y los cambios: npx tsx test/productos-escribir.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'escribir-')), en = (f: string) => path.join(tmp, f);
fs.writeFileSync(en('claude.mjs'), `
import fs from 'node:fs';
if (process.argv[2] === 'auth') { process.stdout.write(JSON.stringify({ loggedIn: true, authMethod: 'simulado' })); process.exit(0); }
let p = ''; for await (const d of process.stdin.setEncoding('utf8')) p += d;
const f = ${JSON.stringify(en('cola'))}, cola = JSON.parse(fs.readFileSync(f, 'utf8')), result = cola.shift() ?? 'no sé';
fs.writeFileSync(f, JSON.stringify(cola));
fs.appendFileSync(${JSON.stringify(en('recibido'))}, JSON.stringify({ p, args: process.argv.slice(2), archivos: fs.readdirSync('.') }) + '\\n');
if (result === 'espera') await new Promise((r) => setTimeout(r, 20000));
process.stdout.write(JSON.stringify({ type: 'result', is_error: false, session_id: 's', total_cost_usd: 0.1, result }) + '\\n');`);
Object.assign(process.env, { PLATAFORMA_PROYECTOS: en('proyectos'), PLATAFORMA_DATOS: en('datos'), PLATAFORMA_CLAUDE_FAKE: en('claude.mjs') });
const { crearApp } = await import('../src/api/app.js');
const { deMarkdown } = await import('../src/productos/escribir.js');
const { ejecutar } = await import('../src/util.js');
const app = crearApp();
const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, cabeceras = {}) => { const r = await app.fetch(new Request(`http://localhost/api/productos${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : cuerpo instanceof Uint8Array ? cuerpo as BodyInit : JSON.stringify(cuerpo) })); return { estado: r.status, x: await r.json() as any }; };
const cola = (...xs: string[]) => { fs.writeFileSync(en('cola'), JSON.stringify(xs)); fs.rmSync(en('recibido'), { force: true }); };
const recibido = () => (fs.existsSync(en('recibido')) ? fs.readFileSync(en('recibido'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []) as { p: string; args: string[]; archivos: string[] }[];
const sin = (bs: any[]) => bs.map(({ id: _, ...b }) => b);

// ---- De la respuesta a bloques
assert.deepEqual(sin(deMarkdown(`Aquí tienes:

\`\`\`markdown
# 1. La masa
Una **buena** masa
necesita \`agua\`.

## 1.1 **Mezclar**
1. Pesa.
2. Mezcla
   sin prisa.

3. Reposa.
- Sal
  - fina
* Levadura
1. Otra lista

> **Ojo.** No la
> amases de más.

> Sin título

| Harina | Agua |
|:---|---:|
| **500 g** | 1 \\| 2 |

*Pie: Medidas*
---
![La mesa](imagen-2.jpg)
![No existe](imagen-9.jpg)
Fin con [enlace](https://a.es) y [FALTA: tu horno].
\`\`\`
¿Quieres que siga?`, ['m_a', 'm_b'])), [
  { tipo: 'texto', texto: 'Una **buena** masa necesita **agua**.' }, { tipo: 'apartado', texto: 'Mezclar' }, { tipo: 'lista', numerada: true, items: ['Pesa.', 'Mezcla sin prisa.', 'Reposa.'] },
  { tipo: 'lista', numerada: false, items: ['Sal', 'fina', 'Levadura'] }, { tipo: 'lista', numerada: true, items: ['Otra lista'] }, { tipo: 'aviso', titulo: 'Ojo.', texto: 'No la amases de más.' }, { tipo: 'aviso', titulo: '', texto: 'Sin título' },
  { tipo: 'tabla', filas: [['Harina', 'Agua'], ['**500 g**', '1 | 2']], pie: 'Medidas' }, { tipo: 'imagen', material: 'm_b', pie: 'La mesa' }, { tipo: 'texto', texto: 'Fin con [enlace](https://a.es) y [FALTA: tu horno].' }]);
assert.equal(deMarkdown('', []).length, 0); assert.deepEqual(sin(deMarkdown('Texto suelto', [])), [{ tipo: 'texto', texto: 'Texto suelto' }]);

// ---- La muestra
const largo = (que: string) => `# X\n\n${que} ${'palabra '.repeat(100)}\n\n## Apartado de ${que}\n\n${que} otra vez.`;
const indice = { titulo: 'Pan en casa', subtitulo: '', resultado: 'Hacer pan', capitulos: ['uno', 'dos', 'tres', 'cuatro'].map((t) => ({ id: `c_${t}`, titulo: `Cap ${t}`, resumen: `Va de ${t}` })), otros: [], fuentes: [], por: '', aprobado: false };
const p = (await pedir('POST', '', { titulo: 'Pan', publico: 'Principiantes', extension: 'corta', indice })).x, id = p.id as string, r = `/${id}/escritura`;
const acabar = async () => { for (let i = 0; i < 400; i++) { const x = (await pedir('GET', `/${id}`)).x; if (x.escritura.tarea.estado !== 'en_curso') return x; await new Promise((s) => setTimeout(s, 50)); } throw new Error('no acaba'); };
const libro = async () => (await pedir('GET', `/${id}/libro`)).x, caps = async () => (await libro()).capitulos as { id: string; bloques: any[] }[];
const m = { tono: 'directo', nota: 'Sin inglés', capitulo: 'c_dos' };
assert.match((await pedir('POST', `${r}/muestra`, m)).x.error, /Aprueba el índice/);
await pedir('PUT', `/${id}`, { ...p, indice: { ...indice, aprobado: true } });
assert.equal((await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:s=300x200', '-frames:v', '1', en('foto.png')])).codigo, 0);
const foto = (await pedir('POST', `/${id}/material`, fs.readFileSync(en('foto.png')), { 'x-nombre': 'foto.png' })).x.material[0].id;
await pedir('POST', `/${id}/material/nota`, { nombre: 'Notas', texto: 'Mi horno es de leña' });
for (const [malo, dice] of [[{ tono: 'gritón' }, /tono/], [{ capitulo: 'c_no' }, /ya no está/], [{ ia: 'x' }, /esa IA/]] as const) assert.match((await pedir('POST', `${r}/muestra`, { ...m, ...malo })).x.error, dice);
assert.match((await pedir('POST', `${r}/seguir`, {})).x.error, /muestra/);
cola(`${largo('MUESTRA')}\n\n![Mi horno](imagen-1.jpg)`);
let x = (await pedir('POST', `${r}/muestra`, m)).x; assert.equal(x.escritura.tarea.estado, 'en_curso'); assert.equal((await libro()).escribiendo, true);
assert.match((await pedir('POST', `/${id}/versiones/1/recuperar`, {})).x.error, /trabajando/);
x = await acabar(); assert.equal(x.escritura.tarea.estado, 'lista', x.escritura.tarea.paso);
let [y] = recibido();
for (const dice of [/Directo: al grano/, /Sin inglés/, /Mi horno es de leña/, /Principiantes/, /Va de tres/, /el 2, "Cap dos"/, /alrededor de 1100 palabras/, /No busques en la web/, /imagen-1\.jpg/]) assert.match(y.p, dice);
assert.ok(y.archivos.includes('imagen-1.jpg')); assert.ok(!/WebSearch|Write|Bash/.test(y.args[y.args.indexOf('--allowedTools') + 1] ?? ''));
assert.deepEqual([x.escritura.tono, x.escritura.muestra, x.escritura.aprobada, x.escritura.capitulos.map((c: any) => c.escrito)], ['directo', 'c_dos', false, [false, true, false, false]]);
assert.ok((await caps())[1].bloques.some((b) => b.tipo === 'imagen' && b.material === foto)); assert.equal(x.producto.escritura, undefined); assert.equal(x.escritura.gasto.respuestas, 1);

// Un cambio en la muestra guarda antes la de antes.
assert.match((await pedir('POST', `${r}/cambio`, { capitulo: 'c_uno', pide: 'x' })).x.error, /todavía no tiene texto/); assert.match((await pedir('POST', `${r}/cambio`, { capitulo: 'c_dos', pide: ' ' })).x.error, /Escribe qué/);
cola(largo('NUEVA')); await pedir('POST', `${r}/cambio`, { capitulo: 'c_dos', pide: 'Más corta' }); x = await acabar(); [y] = recibido();
assert.match(y.p, /Más corta/); assert.match(y.p, /<actual>\nMUESTRA/); assert.match(x.versiones[0].nota, /volver a escribir «Cap dos»/); assert.match((await caps())[1].bloques[0].texto, /^NUEVA/);

// ---- El resto: respeta lo escrito a mano, sigue la muestra, y si algo falla conserva lo hecho y sigue por ahí.
const l = await libro(); await pedir('PUT', `/${id}/libro/capitulos/c_uno`, { titulo: 'Cap uno', bloques: [{ tipo: 'texto', texto: 'A mano' }], revision: l.revision });
cola(largo('TRES'), 'Lo siento, no puedo.'); await pedir('POST', `${r}/seguir`, {}); x = await acabar();
assert.equal(x.escritura.tarea.estado, 'error'); assert.match(x.escritura.tarea.paso, /No se pudo escribir «Cap cuatro»/); assert.equal(x.escritura.aprobada, true); assert.ok(x.versiones.some((v: any) => v.nota === 'Muestra aprobada'));
y = recibido()[1]; assert.match(y.p, /muestra que aprobó el autor/); assert.match(y.p, /TRES otra vez/); assert.match(y.p, /A mano/);
let c = await caps(); assert.equal(c[0].bloques[0].texto, 'A mano'); assert.match(c[2].bloques[0].texto, /^TRES/); assert.equal(c[3].bloques.length, 0);
assert.match((await pedir('POST', `${r}/terminar`, {})).x.error, /Falta el texto de «Cap cuatro»/); assert.match((await pedir('POST', `${r}/muestra`, m)).x.error, /Ya aprobaste/);
// Parar a mitad.
cola('espera'); await pedir('POST', `${r}/seguir`, {}); for (let i = 0; i < 100 && !recibido().length; i++) await new Promise((s) => setTimeout(s, 100)); await pedir('POST', '/cancelar', {}); x = await acabar(); assert.equal(x.escritura.tarea.estado, 'cancelada');
// Con la web permitida, los enlaces pasan a las fuentes.
const q = (await pedir('GET', `/${id}`)).x.producto; await pedir('PUT', `/${id}`, { ...q, web: true });
cola(`${largo('CUATRO')} Según [Harinas](https://harinas.es/a), 65 %. [FALTA: tu horno]`); await pedir('POST', `${r}/seguir`, {}); x = await acabar(); assert.equal(x.escritura.tarea.estado, 'lista', x.escritura.tarea.paso);
[y] = recibido(); assert.match(y.args.join(' '), /WebSearch/); assert.match(y.p, /Busca en la web/); assert.deepEqual(x.producto.indice.fuentes, [{ titulo: 'Harinas', url: 'https://harinas.es/a' }]); assert.equal(x.escritura.capitulos[3].huecos, 1);

// ---- El visto bueno, la copia y borrar
x = (await pedir('POST', `${r}/terminar`, {})).x; assert.equal(x.escritura.terminado, true); assert.equal(x.versiones[0].nota, 'Libro aprobado');
const copia = (await pedir('POST', `/${id}/duplicar`, {})).x.id, z = (await pedir('GET', `/${copia}`)).x; assert.deepEqual([z.escritura.tono, z.escritura.terminado, z.escritura.gasto], ['directo', true, null]);
cola(largo('OTRA')); await pedir('POST', `${r}/cambio`, { capitulo: 'c_tres', pide: 'x' }); x = await acabar(); assert.equal(x.escritura.terminado, false); assert.ok(x.escritura.gasto.usd > 0.4);
assert.equal((await pedir('DELETE', `/${id}`)).estado, 200);
console.log('Productos, escritura: todo bien'); process.exit(0);
