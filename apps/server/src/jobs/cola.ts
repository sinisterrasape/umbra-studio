import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.js';
import { DATOS_DIR, LIMITES } from '../config.js';
import { ahora } from '../util.js';
import { medir } from '../medidas/medidor.js';
import * as guardia from '../proyectos/guardia.js';
import { soltar } from '../voces/motor.js';

export type Recurso = 'gpu' | 'cpu';

export interface PeticionTrabajo {
  nombre: string;
  /** Línea de órdenes (se ejecuta con shell, p. ej. «npm run prueba») o [programa, ...argumentos] sin shell. */
  comando: string | string[];
  cwd: string;
  recurso?: Recurso;
  proyectoId?: string;
  fase?: string;
  /** Carpeta de logs; por defecto datos/logs. */
  carpetaLogs?: string;
  onLinea?: (linea: string) => void;
}

export interface ResultadoTrabajo { id: number; ok: boolean; codigo: number; resumen: string; log: string; cancelado: boolean }

interface Pendiente { id: number; p: PeticionTrabajo; resolve: (r: ResultadoTrabajo) => void }

/** Python en la consola de Windows usa cp1252: el workflow pide UTF-8 para imprimir otras escrituras. */
export const ENTORNO = { ...process.env, PYTHONIOENCODING: 'utf-8' };

const enCola: Pendiente[] = [];
const enMarcha = new Map<number, ChildProcess>();
const ocupados: Record<Recurso, number> = { gpu: 0, cpu: 0 };

// Lo que quedó a medias en un arranque anterior ya no tiene proceso: se marca como interrumpido.
db.prepare("UPDATE trabajos SET estado = 'interrumpido', fin = ? WHERE estado IN ('cola', 'corriendo')").run(ahora());

/** Últimas líneas útiles del log: sin barras de progreso repetidas ni líneas vacías. Es lo único que llega a Claude. */
export function resumirLog(texto: string, maxLineas = 25): string {
  const lineas = texto.split(/\r?\n/).map((l) => l.split('\r').pop()!.trimEnd()).filter((l) => l.trim());
  const sinRepetir = lineas.filter((l, i) => i === 0 || l.replace(/\d+/g, '#') !== lineas[i - 1].replace(/\d+/g, '#'));
  return sinRepetir.slice(-maxLineas).join('\n').slice(-4000);
}

export function encolar(p: PeticionTrabajo): Promise<ResultadoTrabajo> {
  const recurso = p.recurso ?? 'cpu';
  const texto = Array.isArray(p.comando) ? p.comando.join(' ') : p.comando;
  const r = db.prepare("INSERT INTO trabajos (proyecto_id, fase, nombre, comando, cwd, recurso, estado, creado) VALUES (?, ?, ?, ?, ?, ?, 'cola', ?)")
    .run(p.proyectoId ?? null, p.fase ?? null, p.nombre, texto, p.cwd, recurso, ahora());
  return new Promise((resolve) => {
    enCola.push({ id: Number(r.lastInsertRowid), p: { ...p, recurso }, resolve });
    despachar();
  });
}

function despachar() {
  for (let i = 0; i < enCola.length; ) {
    const t = enCola[i];
    const rec = t.p.recurso!;
    if (ocupados[rec] < LIMITES[rec]) {
      enCola.splice(i, 1);
      ocupados[rec]++;
      void correr(t).finally(() => { ocupados[rec]--; despachar(); });
    } else i++;
  }
}

async function correr({ id, p, resolve }: Pendiente) {
  const carpeta = p.carpetaLogs ?? path.join(DATOS_DIR, 'logs');
  fs.mkdirSync(carpeta, { recursive: true });
  const log = path.join(carpeta, `trabajo-${id}-${p.nombre.replace(/[^\w.-]+/g, '_')}.log`);
  const salida = fs.createWriteStream(log);
  const texto = Array.isArray(p.comando) ? p.comando.join(' ') : p.comando;
  salida.write(`$ ${texto}\n# cwd: ${p.cwd}\n`);
  db.prepare("UPDATE trabajos SET estado = 'corriendo', inicio = ?, log = ? WHERE id = ?").run(ahora(), log, id);

  if (p.recurso === 'gpu') soltar();
  const creado = (db.prepare('SELECT creado FROM trabajos WHERE id = ?').get(id) as { creado: string } | undefined)?.creado;
  const medido = medir({ proyectoId: p.proyectoId, fase: p.fase, tipo: 'programa', nombre: Array.isArray(p.comando) ? p.comando.map((x) => (path.isAbsolute(x) ? path.basename(x) : x)).join(' ') : texto, espera: creado ? (Date.now() - Date.parse(creado)) / 1000 : undefined });
  let cola = '';
  const codigo = await new Promise<number>((fin) => {
    let hijo: ChildProcess;
    try {
      guardia.antes(p.proyectoId, p.cwd, texto);
      hijo = Array.isArray(p.comando)
        ? spawn(p.comando[0], p.comando.slice(1), { cwd: p.cwd, windowsHide: true, env: ENTORNO })
        : spawn(p.comando, { cwd: p.cwd, shell: true, windowsHide: true, env: ENTORNO });
    } catch (e) {
      salida.write(String(e));
      cola += String(e);
      return fin(-1);
    }
    enMarcha.set(id, hijo);
    let resto = '';
    const datos = (d: Buffer) => {
      const s = d.toString('utf8');
      salida.write(s);
      cola = (cola + s).slice(-64000);
      if (p.onLinea) {
        resto += s;
        const ls = resto.split(/\r?\n|\r/);
        resto = ls.pop() ?? '';
        ls.filter((l) => l.trim()).forEach(p.onLinea);
      }
    };
    hijo.stdout?.on('data', datos);
    hijo.stderr?.on('data', datos);
    hijo.on('error', (e) => { salida.write(`\n${e}\n`); cola += String(e); });
    hijo.on('close', (c) => { enMarcha.delete(id); fin(c ?? -1); });
  });
  await new Promise<void>((r) => salida.end(r));
  const cancelado = cancelados.delete(id);
  const resumen = resumirLog(cola);
  const ok = codigo === 0 && !cancelado;
  if (ok) guardia.despues(p.proyectoId, p.cwd, texto);
  medido(ok);
  db.prepare('UPDATE trabajos SET estado = ?, codigo = ?, resumen = ?, fin = ? WHERE id = ?')
    .run(cancelado ? 'cancelado' : ok ? 'ok' : 'error', codigo, resumen, ahora(), id);
  resolve({ id, ok, codigo, resumen, log, cancelado });
}

const cancelados = new Set<number>();

/** Cancela los trabajos de un proyecto (en cola y en marcha). Mata el árbol de procesos entero. */
export function cancelarTrabajos(proyectoId: string) {
  for (let i = enCola.length - 1; i >= 0; i--) {
    const t = enCola[i];
    if (t.p.proyectoId === proyectoId) {
      enCola.splice(i, 1);
      db.prepare("UPDATE trabajos SET estado = 'cancelado', fin = ? WHERE id = ?").run(ahora(), t.id);
      t.resolve({ id: t.id, ok: false, codigo: -1, resumen: 'Cancelado', log: '', cancelado: true });
    }
  }
  const filas = db.prepare("SELECT id FROM trabajos WHERE proyecto_id = ? AND estado = 'corriendo'").all(proyectoId) as { id: number }[];
  for (const { id } of filas) {
    const h = enMarcha.get(id);
    if (!h?.pid) continue;
    cancelados.add(id);
    matarArbol(h);
  }
}

export function matarArbol(h: ChildProcess) {
  if (process.platform === 'win32' && h.pid) spawn('taskkill', ['/pid', String(h.pid), '/T', '/F'], { windowsHide: true });
  else if (h.pid) {
    // En Mac los programas que lanzó el trabajo (ffmpeg, Blender) no mueren con él: se paran uno a uno.
    const hijos = new Map<number, number[]>();
    for (const l of (spawnSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }).stdout ?? '').split('\n')) {
      const [pid, padre] = l.trim().split(/\s+/).map(Number);
      if (pid) hijos.set(padre, [...(hijos.get(padre) ?? []), pid]);
    }
    const parar = (pid: number) => { for (const x of hijos.get(pid) ?? []) parar(x); try { process.kill(pid, 'SIGTERM'); } catch { /* ya terminó */ } };
    parar(h.pid);
  }
}

export function estadoCola() {
  return { ocupados: { ...ocupados }, limites: LIMITES, enCola: enCola.map((t) => ({ id: t.id, nombre: t.p.nombre, recurso: t.p.recurso })) };
}
