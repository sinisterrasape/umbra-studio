// Motor de voces clonadas: un proceso de Python (scripts/clonar.py, VoxCPM2 en Windows y en Mac) que atiende de una en una. Tarda ~45 s en
// cargar, así que se queda abierto entre frases; se cierra solo al rato, o antes si un render necesita la tarjeta.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR, ROOT } from '../config.js';

export const BASE = process.env.UMBRA_CLONACION ?? path.join(DATOS_DIR, 'voces');
const PYTHON = path.join(BASE, 'entorno', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
// Cada sistema tiene su versión del modelo (scripts/instalar_clonacion.py descarga solo la suya).
const MODELO = path.join(BASE, process.platform === 'darwin' ? 'voxcpm2-mac' : 'voxcpm2');
const REPOSO_MS = 90_000;
const LIMITE_MS = 15 * 60_000;

/** Pruebas: UMBRA_CLONADOR_FALSO=ruta.mjs sustituye el motor por un simulador de Node. */
const FALSO = process.env.UMBRA_CLONADOR_FALSO;
/** La ficha que deja el instalador. Sin ella es una instalación anterior: la versión 1, completa. */
const ficha = (): { version: number; completa: boolean } => { try { return JSON.parse(fs.readFileSync(path.join(BASE, 'motor.json'), 'utf8')); } catch { return { version: 1, completa: true }; } };
export const instalado = () => !!FALSO || (fs.existsSync(PYTHON) && fs.existsSync(path.join(MODELO, 'config.json')) && ficha().completa);
/** Umbra trae un motor más nuevo que el instalado (scripts/clonacion.json). */
export const hayNuevo = () => !FALSO && instalado() && ficha().version < JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/clonacion.json'), 'utf8'))[process.platform === 'darwin' ? 'mac' : 'windows'];
let cerrado = false;
/** Mientras se instala o actualiza no se puede hablar. */
export function cerrar(si: boolean) { cerrado = si; if (si) soltar(); }

let hijo: ChildProcess | null = null;
let reposo: NodeJS.Timeout | undefined;
let turno: Promise<unknown> = Promise.resolve();
let pendientes = 0;
let enCurso: ((r: Record<string, any>) => void) | null = null;
let errores = '';

function abrir(): ChildProcess {
  const h = FALSO ? spawn(process.execPath, [FALSO], { windowsHide: true })
    : spawn(PYTHON, ['-X', 'utf8', path.join(ROOT, 'apps/server/scripts/clonar.py')], { windowsHide: true, env: { ...process.env, UMBRA_VOXCPM: MODELO, HF_HUB_DISABLE_TELEMETRY: '1' } });
  let resto = '';
  errores = '';
  h.stdout!.setEncoding('utf8').on('data', (d: string) => {
    const ls = (resto + d).split('\n');
    resto = ls.pop()!;
    for (const l of ls) if (l.startsWith('@@')) enCurso?.(JSON.parse(l.slice(2)));
  });
  h.stderr!.setEncoding('utf8').on('data', (d: string) => (errores = (errores + d).slice(-4000)));
  h.stdin!.on('error', () => {});
  const fin = () => {
    if (hijo !== h) return;
    hijo = null;
    enCurso?.({ ok: false, error: /insufficient memory|out of memory/i.test(errores) ? 'No queda memoria libre: cierra otros programas y repite.' : `El motor de voz se ha cerrado. ${errores.trim().split(/\r?\n/).at(-1)?.slice(-200) ?? ''}`.trim() });
  };
  h.on('error', fin);
  h.on('close', fin);
  return h;
}

/** Cierra el motor si no está hablando, para dejar libre la memoria de la tarjeta. */
export function soltar() {
  if (pendientes || !hijo) return;
  clearTimeout(reposo);
  const h = hijo;
  hijo = null;
  h.kill();
}
process.on('exit', () => hijo?.kill());
export const hablando = () => pendientes > 0;

export function pedir<T>(peticion: Record<string, unknown>): Promise<T> {
  if (cerrado) return Promise.reject(new Error('La clonación de voz se está actualizando: espera a que termine.'));
  if (!instalado()) return Promise.reject(new Error('Falta instalar la clonación de voz: abre Voces → Clonar mi voz.'));
  pendientes++;
  clearTimeout(reposo);
  const mia = turno.then(() => new Promise<T>((ok, mal) => {
    const h = (hijo ??= abrir());
    const t = setTimeout(() => { enCurso?.({ ok: false, error: 'El motor de voz ha tardado demasiado. Inténtalo otra vez.' }); if (hijo === h) hijo = null; h.kill(); }, LIMITE_MS);
    enCurso = (r) => { clearTimeout(t); enCurso = null; if (r.ok) ok(r as T); else mal(new Error(r.error)); };
    h.stdin!.write(JSON.stringify(peticion) + '\n');
  }));
  turno = mia.catch(() => {}).then(() => { if (--pendientes === 0) reposo = setTimeout(soltar, REPOSO_MS).unref(); });
  return mia;
}
