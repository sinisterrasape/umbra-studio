// Claves que escribe el usuario en Ajustes (Freesound, Gemini): datos/claves.json, fuera de git. Nunca salen del servidor.
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from './config.js';

/** PLATAFORMA_CLAVES: otro archivo (pruebas). */
const CLAVES = process.env.PLATAFORMA_CLAVES ?? path.join(DATOS_DIR, 'claves.json');

export function leerClaves(): Record<string, string> {
  try { return JSON.parse(fs.readFileSync(CLAVES, 'utf8')); } catch { return {}; }
}
/** Guarda una clave, o la quita si no se da valor. */
export function ponerClave(nombre: string, valor?: string) {
  const { [nombre]: _, ...resto } = leerClaves();
  fs.mkdirSync(DATOS_DIR, { recursive: true });
  fs.writeFileSync(CLAVES, JSON.stringify(valor ? { ...resto, [nombre]: valor } : resto, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.chmodSync(CLAVES, 0o600); // el archivo podía existir de antes
}
