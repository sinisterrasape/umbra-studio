// Dibuja las muestras de las plantillas y las portadas que se ven en «Diseño»: node scripts/miniaturas-plantillas.mjs
// Hay que repetirlo al añadir o cambiar una. Usa el Typst que ya tiene esta copia de Umbra.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '../../..'), plantillas = path.join(raiz, 'apps/server/plantillas'), sale = path.join(raiz, 'apps/web/public/plantillas'), dir = path.join(raiz, 'datos/typst/miniaturas');
const version = fs.readdirSync(path.join(raiz, 'datos/typst')).filter((v) => /^\d/.test(v)).sort().at(-1), typst = path.join(raiz, 'datos/typst', version, process.platform === 'win32' ? 'typst.exe' : 'typst');
const hacer = (programa, args) => { const r = spawnSync(programa, args, { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); };
const t = (x) => [{ t: x }], texto = 'Una buena masa necesita pocas cosas: harina, agua, sal y tiempo. Lo demás se aprende con las manos, repitiendo cada paso con calma hasta que sale solo.';
const libro = {
  titulo: 'Pan en casa', subtitulo: 'De la harina a la mesa, paso a paso',
  capitulos: [
    { id: 'c_1', titulo: 'La primera masa', bloques: [{ id: 'b_1', tipo: 'texto', texto: t(texto) }, { id: 'b_2', tipo: 'apartado', texto: t('Antes de empezar') }, { id: 'b_3', tipo: 'lista', numerada: true, items: ['Pesa la harina', 'Templa el agua', 'Mezcla sin prisa'].map(t) }, { id: 'b_4', tipo: 'aviso', titulo: t('Un consejo'), texto: t('La masa pegajosa es buena señal.') }, { id: 'b_5', tipo: 'texto', texto: t(texto) }] },
    { id: 'c_2', titulo: 'El horno', bloques: [{ id: 'b_6', tipo: 'texto', texto: t(texto) }] },
  ],
};
const { plantillas: ps, portadas } = JSON.parse(fs.readFileSync(path.join(plantillas, 'plantillas.json'), 'utf8'));
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(sale, { recursive: true });
for (const f of fs.readdirSync(plantillas)) if (/\.(typ|svg)$/.test(f)) fs.copyFileSync(path.join(plantillas, f), path.join(dir, f));
const COLORES = ['#1d5fa8', '#0e6b4a', '#d9730d', '#7b4fb5', '#7a4a1c', '#c62828', '#13708a', '#e9664e', '#1d5fa8'];
const muestras = [...ps.map((p) => ({ n: p.id, typ: p.id, pagina: 3, diseno: { portada: 'lisa', color: p.color } })), ...portadas.map((p, i) => ({ n: `portada-${p.id}`, typ: 'sobria', pagina: 1, diseno: { portada: p.id, color: COLORES[i % 9] } }))];
for (const m of muestras) {
  fs.writeFileSync(path.join(dir, 'libro.json'), JSON.stringify({ ...libro, diseno: { plantilla: m.typ, tamano: 'a5', imagen: null, autor: 'Tu nombre', ...m.diseno } }));
  const png = path.join(dir, `${m.n}.png`);
  hacer(typst, ['compile', '--root', dir, '--font-path', path.join(plantillas, 'letras'), '--ignore-system-fonts', '--package-cache-path', path.join(raiz, 'datos/typst/paquetes'), '--input', 'libro=/libro.json', '--pages', String(m.pagina), '--ppi', '120', path.join(dir, `${m.typ}.typ`), png]);
  hacer('ffmpeg', ['-y', '-v', 'error', '-i', png, '-vf', 'scale=320:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', path.join(sale, `${m.n}.webp`)]);
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${muestras.length} muestras en ${path.relative(raiz, sale)}`);
