// El esqueleto de los personajes adaptados al estilo: huesos que no se estiran, pies en el suelo y movimientos sin saltos. npx tsx test/cuerpo.test.ts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../estilos/_comun/biblioteca/web'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cuerpo-'));
// base.js espera una página: aquí basta con sus cuentas.
const base = fs.readFileSync(path.join(web, 'base.js'), 'utf8'), cuentas = ['clamp', 'lerp', 'seg', 'ss', 'eo', 'eio'].map((n) => base.match(new RegExp(`^export const ${n} = .*$`, 'm'))![0]);
fs.writeFileSync(path.join(tmp, 'base.mjs'), `export const TAU = Math.PI * 2;\n${cuentas.join('\n')}`);
fs.writeFileSync(path.join(tmp, 'cuerpo.mjs'), fs.readFileSync(path.join(web, 'cuerpo.js'), 'utf8').replace('./base.js', './base.mjs'));
const { POSES, alReves, anda, anima, corre, enGuardia, huesos } = await import(pathToFileURL(path.join(tmp, 'cuerpo.mjs')).href);
const lejos = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), cerca = (a: number, b: number, e: number, q: string) => assert.ok(Math.abs(a - b) < e, `${q}: ${a} en vez de ${b}`);
const puntos = (E: any): number[][] => [E.pelvis, E.pecho, E.cabeza, ...['I', 'D'].flatMap((l) => [E.brazo[l].c, E.brazo[l].d, E.pierna[l].r, E.pierna[l].t])];

const todas: [string, any][] = [...Object.entries(POSES), ...Array.from({ length: 24 }, (_, i) => [`corre ${i}`, corre(i / 24)] as [string, any]), ...Array.from({ length: 24 }, (_, i) => [`anda ${i}`, anda(i / 24)] as [string, any])];
for (const medidas of [{}, { hombros: 1.3, pierna: .9, cabeza: 1.7 }]) for (const [n, p] of todas) {
  const E = huesos(p, medidas), largo = .245 * ((medidas as any).pierna ?? 1);
  for (const v of puntos(E)) assert.ok(v.every(Number.isFinite), `${n}: número imposible`);
  for (const l of ['I', 'D']) { const L = E.pierna[l], B = E.brazo[l]; cerca(lejos(L.a, L.r), largo, .003, `${n}, muslo`); cerca(lejos(L.r, L.t), largo, .003, `${n}, pierna`); cerca(lejos(B.h, B.c), .158, .001, `${n}, brazo`); cerca(lejos(B.c, B.m), .142, .001, `${n}, antebrazo`); }
  const abajo = Math.min(...puntos(E).map((v) => v[1])); assert.ok(abajo > p.y - .002 && abajo < p.y + Math.max(.08, .068 * ((medidas as any).cabeza ?? 1)), `${n}: no apoya (${abajo})`);
  if (p.planta === 1) cerca(E.pierna.I.t[1], E.pierna.D.t[1], .02, `${n}: los dos pies abajo`);
}
assert.ok(huesos(POSES.salto).pelvis[1] > .6 && huesos(POSES.tendido).cabeza[1] < .2 && huesos(POSES.gana).brazo.I.d[1] > huesos(POSES.gana).cuello[1]);
// Andar y correr cierran el ciclo; ningún movimiento da un salto entre fotogramas.
for (const f of [anda, corre]) { const a = puntos(huesos(f(0))), b = puntos(huesos(f(1))); a.forEach((v, i) => cerca(lejos(v, b[i]), 0, 1e-6, 'ciclo')); }
const linea = (t: number) => anima(t, [[0, (s: number) => corre(s * 2)], [1, enGuardia, .4], [1.6, 'agachado', .3], [2.2, 'salto', .3], [2.8, 'tendido', .5], [3.6, 'rodilla', .6], [4.4, 'gana', .5]]);
let antes = puntos(huesos(linea(0))); for (let i = 1; i < 30 * 5; i++) { const ahora = puntos(huesos(linea(i / 30))); ahora.forEach((v, k) => assert.ok(lejos(v, antes[k]) < .33, `salto en ${(i / 30).toFixed(2)} s (${lejos(v, antes[k]).toFixed(2)})`)); antes = ahora; }
// La guardia contraria es la misma vista en un espejo.
const E = huesos(POSES.directo), M = huesos(alReves(POSES.directo)); cerca(E.brazo.D.d[0], -M.brazo.I.d[0], 1e-6, 'espejo'); cerca(E.brazo.D.d[2], M.brazo.I.d[2], 1e-6, 'espejo');
fs.rmSync(tmp, { recursive: true, force: true }); console.log('Cuerpo: todo bien');
