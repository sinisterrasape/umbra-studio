// Instalar y actualizar la clonación de voz desde Voces: mira si este ordenador puede y lanza scripts/instalar_clonacion.py, que baja solo lo de su sistema.
import { spawn, type ChildProcess } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../config.js';
import { matarArbol } from '../jobs/cola.js';
import { ejecutar } from '../util.js';
import { BASE, cerrar, hablando, hayNuevo, instalado } from './motor.js';

/** Pruebas: UMBRA_INSTALADOR_FALSO=ruta.mjs sustituye al instalador. */
const FALSO = process.env.UMBRA_INSTALADOR_FALSO;
const MAC = process.platform === 'darwin';
interface Equipo { apto: boolean; motivo: string; nombre: string; gb: number }

/** Lo que se sabe del ordenador → si puede clonar y cuánto ocupa. Aparte, para probar los dos sistemas desde cualquiera. */
export function valorar(e: { mac: boolean; arm: boolean; macos: number; memoriaGB: number; grafica: { nombre: string; mb: number } | null }): Equipo {
  if (e.mac) {
    const nombre = `Mac con ${Math.round(e.memoriaGB)} GB de memoria`;
    const motivo = !e.arm ? 'Hace falta un Mac con chip de Apple (M1 o posterior).' : e.macos < 14 ? 'Hace falta macOS 14 o posterior.' : '';
    return { apto: !motivo, motivo, nombre, gb: e.memoriaGB < 12 ? 4 : 5 };
  }
  const motivo = !e.grafica ? 'Hace falta una tarjeta gráfica NVIDIA de 8 GB y en este ordenador no la encuentro.' : e.grafica.mb < 7500 ? `Hace falta una tarjeta NVIDIA de 8 GB y la tuya (${e.grafica.nombre}) tiene ${Math.round(e.grafica.mb / 1024)} GB.` : '';
  return { apto: !motivo, motivo, nombre: e.grafica?.nombre ?? '', gb: 14 };
}

let mirado: Promise<Equipo> | null = null;
/** Se mira una vez; si no puede clonar, se vuelve a mirar por si han puesto la tarjeta o su programa. */
export function equipo(): Promise<Equipo> {
  return (mirado ??= (async () => {
    if (FALSO) return valorar({ mac: true, arm: true, macos: 15, memoriaGB: 8, grafica: null });
    const base = { mac: MAC, arm: process.arch === 'arm64', macos: 0, memoriaGB: os.totalmem() / 2 ** 30, grafica: null as { nombre: string; mb: number } | null };
    if (MAC) base.macos = parseInt((await ejecutar('sw_vers', ['-productVersion'], { timeoutMs: 10_000 })).salida, 10) || 0;
    else {
      const r = await ejecutar('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { timeoutMs: 20_000 });
      const [nombre, mb] = r.codigo === 0 ? r.salida.trim().split(/\r?\n/)[0]!.split(/,\s*(?=\d+$)/) : [];
      if (nombre && mb) base.grafica = { nombre, mb: Number(mb) };
    }
    return valorar(base);
  })().then((e) => { if (!e.apto) mirado = null; return e; }));
}

interface Avance { paso: number; pasos: number; texto: string; fraccion: number | null }
let hijo: ChildProcess | null = null, avance: Avance | null = null, fallo = '', cancelada = false;
export const instalando = () => !!hijo;
export const estado = async () => ({ instalada: instalado(), nueva: hayNuevo(), equipo: await equipo(), avance, error: fallo });

export async function instalar() {
  const e = await equipo();
  if (hijo || (instalado() && !hayNuevo())) return;
  if (!e.apto) throw new Error(e.motivo);
  if (hablando()) throw new Error('Hay una voz clonada hablando: espera a que termine.');
  cerrar(true);
  avance = { paso: 1, pasos: 4, texto: 'Preparando el espacio', fraccion: null }; fallo = ''; cancelada = false;
  const h = hijo = spawn(FALSO ? process.execPath : 'python', FALSO ? [FALSO] : ['-X', 'utf8', path.join(ROOT, 'scripts/instalar_clonacion.py')],
    { windowsHide: true, detached: false, env: { ...process.env, UMBRA_CLONACION: BASE, UMBRA_AVANCE: '1', HF_HUB_DISABLE_TELEMETRY: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let resto = '', dicho = '';
  h.stdout!.setEncoding('utf8').on('data', (d: string) => {
    const ls = (resto + d).split('\n'); resto = ls.pop()!;
    for (const l of ls) if (l.startsWith('@@')) avance = JSON.parse(l.slice(2));
  });
  h.stderr!.setEncoding('utf8').on('data', (d: string) => (dicho = (dicho + d).slice(-8000)));
  const fin = (codigo: number | null) => {
    if (hijo !== h) return;
    hijo = null; avance = null; cerrar(false);
    if (codigo === 0 || cancelada) return;
    fallo = /^ERROR: (.+)/m.exec(dicho)?.[1]?.trim() ?? 'No se ha podido instalar. Repite: sigue por donde iba';
    console.error(`Clonación de voz: ${dicho.trim().slice(-1500)}`);
  };
  h.on('error', () => { dicho = 'ERROR: no encuentro Python: vuelve a abrir Umbra con su acceso directo'; fin(-1); });
  h.on('close', fin);
}
/** Para la descarga. Lo bajado se queda: al volver a pulsar, sigue. */
export function cancelar() { if (hijo) { cancelada = true; matarArbol(hijo); } }
process.on('exit', () => hijo?.kill());
