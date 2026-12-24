// Motores de IA y su orden: cada vídeo empieza con el primero conectado y, si se agota, sigue con el siguiente.
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';
import { antigravity } from './antigravity.js';
import { chatgpt } from './chatgpt.js';
import { claude } from './claude.js';
import { abrirVentana, ordenDe } from './comun.js';
import { gemini } from './gemini.js';
import type { Motor } from './tipos.js';

/** En orden de preferencia (elegido por el usuario el 2026-12-24, tras comparar un vídeo de cada una). */
export const MOTORES: Motor[] = [claude, antigravity, chatgpt, gemini];
const ELEGIDO = path.join(DATOS_DIR, 'motor.json');

export function motorDe(id: string | null | undefined): Motor {
  const m = MOTORES.find((x) => x.id === (id ?? 'claude'));
  if (!m) throw new Error(`No existe el motor de IA «${id}»`);
  return m;
}
/** La IA que esta persona puso la primera en Ajustes, o null si deja el orden automático. */
export function primeraElegida(): string | null {
  try { return MOTORES.find((x) => x.id === JSON.parse(fs.readFileSync(ELEGIDO, 'utf8')).primera)?.id ?? null; } catch { return null; }
}
export function elegirPrimera(id: string | null) {
  fs.writeFileSync(ELEGIDO, JSON.stringify({ primera: id === null ? null : motorDe(id).id }, null, 2), 'utf8');
}
export function ordenMotores(): Motor[] {
  const primera = primeraElegida();
  return [...MOTORES].sort((a, b) => Number(b.id === primera) - Number(a.id === primera));
}
/** La primera IA conectada según el orden, sin contar las ya usadas ni las que no sirven para el estilo. */
export async function siguienteMotor(usados: Set<string> = new Set(), herramientas: string[] = []): Promise<Motor | null> {
  const mcp = herramientas.some((h) => h.startsWith('mcp__'));
  for (const m of ordenMotores()) if (!usados.has(m.id) && (!mcp || m.mcp) && (await m.estado()).sesion) return m;
  return null;
}
export const motorActivo = async () => (await siguienteMotor()) ?? ordenMotores()[0];

export async function fichaMotor(m: Motor) {
  return { id: m.id, nombre: m.nombre, cuenta: m.cuenta, coste: m.coste, aviso: m.aviso ?? null, clave: m.conClave ?? null, ...(await m.estado()) };
}

export function iniciarSesion(m: Motor) {
  const p = m.programa();
  if (!p) throw new Error(`${m.nombre} no está instalado`);
  if (!m.login) throw new Error(`${m.nombre} usa una clave: pégala en Ajustes`);
  abrirVentana(`sesion-${m.id}`, `Se abrirá el navegador para iniciar sesión en ${m.nombre} con tu cuenta.`, ordenDe(p, m.login));
}
export function instalarMotor(m: Motor) {
  const orden = process.platform === 'win32' ? m.instalar.win32 : m.instalar.darwin;
  abrirVentana(`instalar-${m.id}`, `Instalando el programa oficial de ${m.nombre}.`, orden);
}
