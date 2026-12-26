// Cifra los permisos de YouTube de este equipo. La llave la guarda el sistema: DPAPI en Windows (datos/publisher.llave
// solo se abre con este usuario de este PC) y el Llavero en Mac (el archivo solo lleva el nombre de la entrada).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';
import { ejecutar } from '../util.js';

const ARCHIVO = path.join(DATOS_DIR, 'publisher.llave');
const SERVICIO = 'Umbra Studio Publisher';

async function dpapi(accion: 'Protect' | 'Unprotect', b64: string) {
  const guion = `Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${accion}($b,$null,'CurrentUser'))`;
  const r = await ejecutar('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', guion], { entrada: b64, timeoutMs: 30_000 });
  if (r.codigo !== 0 || !r.salida.trim()) throw new Error('Windows no pudo abrir la llave de los permisos');
  return r.salida.trim();
}

async function abrir(): Promise<Buffer> {
  const guardado = fs.readFileSync(ARCHIVO, 'utf8').trim();
  let b64: string;
  if (process.platform === 'win32') b64 = await dpapi('Unprotect', guardado);
  else {
    const r = await ejecutar('security', ['find-generic-password', '-s', SERVICIO, '-a', guardado, '-w'], { timeoutMs: 60_000 });
    b64 = r.salida.trim();
  }
  const llave = Buffer.from(b64, 'base64');
  if (llave.length !== 32) throw new Error('No se pudo abrir la llave de los permisos');
  return llave;
}

async function crear(): Promise<Buffer> {
  const b64 = crypto.randomBytes(32).toString('base64');
  if (process.platform === 'win32') fs.writeFileSync(ARCHIVO, await dpapi('Protect', b64));
  else if (process.platform === 'darwin') {
    const cuenta = crypto.randomUUID();
    await ejecutar('security', ['-i'], { entrada: `add-generic-password -s "${SERVICIO}" -a ${cuenta} -w ${b64}\n`, timeoutMs: 60_000 });
    fs.writeFileSync(ARCHIVO, cuenta);
  } else throw new Error('Publisher funciona en Windows y Mac');
  return abrir(); // comprueba que quedó bien guardada
}

let llave: Buffer | null = null, turno: Promise<unknown> = Promise.resolve();
/** Al cifrar, si la llave guardada no se abre (carpeta traída de otro equipo) se crea otra: lo cifrado antes hay que volver a conectarlo. */
function pedirLlave(crearla: boolean): Promise<Buffer> {
  const p = turno.then(async () => (llave ??= await abrir().catch((e) => { if (crearla) return crear(); throw e; })));
  turno = p.catch(() => {});
  return p;
}

export async function cifrar(texto: string): Promise<string> {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', await pedirLlave(true), iv);
  return Buffer.concat([iv, c.update(texto, 'utf8'), c.final(), c.getAuthTag()]).toString('base64');
}
export async function descifrar(b64: string): Promise<string> {
  const b = Buffer.from(b64, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', await pedirLlave(false), b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return d.update(b.subarray(12, -16), undefined, 'utf8') + d.final('utf8');
}
