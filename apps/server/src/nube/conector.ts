// Une este PC con la web (apps/nube). El PC llama siempre hacia fuera cada pocos segundos: cuenta cómo van los vídeos,
// recoge órdenes y sube resultados. No abre ningún puerto. Sin datos/nube.json no hace nada.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { actualizar, resumenVersion } from '../actualizar.js';
import { DATOS_DIR } from '../config.js';
import { db } from '../db.js';
import { cargarEstilos, cargarGrupos, estilo } from '../estilos/cargador.js';
import * as motor from '../proyectos/motor.js';
import { IDIOMAS, leerOpciones, type OpcionesEntrega } from '../proyectos/opciones.js';

export interface ConfigNube { url: string; clave: string; accesoId?: string; accesoSecreto?: string }
interface Orden { id: number; solicitud: string; tipo: string; datos: { estilo?: string; titulo?: string; origen?: string; opciones?: Partial<OpcionesEntrega>; fase?: string; texto?: string; ruta?: string } }

db.exec(`
CREATE TABLE IF NOT EXISTS nube_solicitudes (solicitud TEXT PRIMARY KEY, proyecto TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS nube_ordenes (orden INTEGER PRIMARY KEY, ok INTEGER, mensaje TEXT, avisada INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS nube_archivos (solicitud TEXT NOT NULL, ruta TEXT NOT NULL, huella TEXT NOT NULL, PRIMARY KEY (solicitud, ruta));
CREATE TABLE IF NOT EXISTS nube_pedidos (solicitud TEXT NOT NULL, ruta TEXT NOT NULL, PRIMARY KEY (solicitud, ruta));
`);

const CADA = Number(process.env.UMBRA_NUBE_CADA ?? 10_000);
const SUBIBLE = /\.(mp4|webm|mov|mp3|jpg|png|webp|txt|srt|zip)$/i;
const ZIP = /\.zip$/i;
const PLATAFORMAS = /(^|\.)(youtube\.com|youtu\.be|instagram\.com|facebook\.com|fb\.watch|tiktok\.com)$/;

const ARCHIVO = path.join(DATOS_DIR, 'nube.json');

function validar(c: ConfigNube): ConfigNube {
  const u = new URL(c.url);
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('La dirección de la web debe empezar por https://');
  if (typeof c.clave !== 'string' || !c.clave) throw new Error('Falta la clave');
  return { url: u.origin, clave: c.clave, accesoId: c.accesoId, accesoSecreto: c.accesoSecreto };
}
export function leerConfig(): ConfigNube | null {
  return fs.existsSync(ARCHIVO) ? validar(JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')) as ConfigNube) : null;
}
/** El código que da la web en «Mi PC». */
export function leerCodigo(codigo: string): ConfigNube {
  const m = codigo.trim().match(/^UMBRA-([\w+/=-]+)$/);
  try { if (m) return validar(JSON.parse(Buffer.from(m[1], 'base64').toString('utf8')) as ConfigNube); } catch { /* código roto */ }
  throw new Error('El código no es válido. Cópialo entero desde la página «Mi PC» de la web.');
}

/**
 * Lo que llega de la web nunca puede señalar un archivo de este PC ni una dirección cualquiera: en local eso está
 * permitido, así que aquí se corta antes de crear el proyecto. Devuelve el motivo, o null si vale.
 */
export function origenRechazado(origen: unknown, entrada = 'video'): string | null {
  if (typeof origen !== 'string' || !origen.trim()) return 'Falta la idea o el link';
  const s = origen.trim().replace(/^"|"$/g, '').trim();
  if (/^https?:\/\//i.test(s) && !/\s/.test(s)) {
    try {
      const u = new URL(s);
      if (u.protocol === 'https:' && !u.username && !u.port && PLATAFORMAS.test(u.hostname.toLowerCase())) return null;
    } catch { /* no es una dirección */ }
    return 'Solo se admiten links https de YouTube, Instagram, Facebook o TikTok';
  }
  if (entrada !== 'idea') return 'Este estilo necesita un link';
  if (!/\n/.test(s) && (path.isAbsolute(s) || /^([a-z]:|file:|[\\/])/i.test(s))) return 'Desde la web no se pueden usar archivos del PC';
  return null;
}

/** Los estilos que se pueden pedir desde la web: los que parten de una idea o un link y no necesitan subir imágenes. */
export function catalogo() {
  return {
    estilos: cargarEstilos().filter((e) => !e.errores.length && e.entrada !== 'medio' && !Object.values(e.fases).some((f) => f.imagenes)).map((e) => ({
      id: e.id, nombre: e.nombre, descripcion: e.descripcion, grupo: e.grupo, entrada: e.entrada ?? 'video',
      formatos: e.entrega?.formatos ?? ['horizontal', 'vertical'], narrador: e.narrador !== false, campos: e.opciones ?? [],
    })),
    grupos: cargarGrupos().map(({ id, nombre }) => ({ id, nombre })),
    idiomas: IDIOMAS.map((i) => ({ codigo: i.codigo, nombre: i.nombre, voces: i.voces.map(({ id, nombre, acento }) => ({ id, nombre, acento })) })),
  };
}
const huellaDe = (x: unknown) => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex');

const proyectoDe = (solicitud: string) => {
  const f = db.prepare('SELECT proyecto FROM nube_solicitudes WHERE solicitud = ?').get(solicitud) as { proyecto: string } | undefined;
  return f && motor.proyecto(f.proyecto);
};

/** Lo que la fase actual tiene listo para ver o descargar. Vacío mientras se trabaja. */
function resultadosDe(p: motor.Proyecto) {
  const f = motor.fases(p.id).find((x) => x.nombre === p.fase_actual);
  if (!f || motor.trabajando(p.id) || !(f.estado === 'esperando' || p.estado === 'terminado')) return [];
  return motor.entregablesDe(estilo(p.estilo)?.fases[f.nombre], leerOpciones(p.opciones)).filter((r) => SUBIBLE.test(r)).flatMap((ruta) => {
    const archivo = motor.rutaSegura(p, ruta);
    if (!archivo) return [];
    const s = fs.statSync(archivo);
    return s.size ? [{ ruta, archivo, tam: s.size, huella: `${s.size}-${s.mtimeMs}` }] : [];
  });
}
const pedidosDe = (solicitud: string) => (db.prepare('SELECT ruta FROM nube_pedidos WHERE solicitud = ?').all(solicitud) as { ruta: string }[]).map((x) => x.ruta);

function ejecutar(o: Orden) {
  const d = o.datos;
  if (o.tipo === 'crear') {
    if (proyectoDe(o.solicitud)) return;
    const e = estilo(d.estilo ?? '');
    if (!e || !catalogo().estilos.some((x) => x.id === e.id)) throw new Error('Ese estilo no se puede usar desde la web');
    const motivo = origenRechazado(d.origen, e.entrada);
    if (motivo) throw new Error(motivo);
    const p = motor.crearProyecto({ estilo: e.id, titulo: d.titulo, origen: d.origen, opciones: d.opciones });
    db.prepare('INSERT OR REPLACE INTO nube_solicitudes (solicitud, proyecto) VALUES (?, ?)').run(o.solicitud, p.id);
    return;
  }
  const p = proyectoDe(o.solicitud);
  if (!p) throw new Error('El proyecto ya no está en el PC');
  if (o.tipo === 'resubir') { db.prepare('DELETE FROM nube_archivos WHERE solicitud = ?').run(o.solicitud); return; }
  // Desde el celular piden una copia. Solo puede ser uno de los resultados de la fase, nunca otro archivo del PC.
  if (o.tipo === 'traer') {
    if (!resultadosDe(p).some((r) => r.ruta === d.ruta)) throw new Error('Ese archivo ya no está en el ordenador');
    db.prepare('DELETE FROM nube_archivos WHERE solicitud = ? AND ruta = ?').run(o.solicitud, d.ruta);
    db.prepare('INSERT OR IGNORE INTO nube_pedidos (solicitud, ruta) VALUES (?, ?)').run(o.solicitud, d.ruta);
    return;
  }
  // La orden se dio mirando una fase: si el vídeo ya va por otra, no vale.
  if (p.fase_actual !== d.fase) throw new Error('El vídeo ya iba por otra fase: revísalo otra vez');
  if (o.tipo === 'aprobar') motor.aprobar(p.id);
  else if (o.tipo === 'cambios') motor.pedirCambios(p.id, d.texto ?? '');
  else if (o.tipo === 'reintentar') motor.reintentar(p.id);
  else if (o.tipo === 'cancelar') motor.cancelar(p.id);
  else throw new Error('Orden desconocida');
}

/** Cada orden se hace como mucho una vez, aunque la nube la repita o el PC se apague a mitad. */
export function atender(o: Orden) {
  if (!db.prepare('INSERT OR IGNORE INTO nube_ordenes (orden) VALUES (?)').run(o.id).changes) {
    db.prepare('UPDATE nube_ordenes SET avisada = 0 WHERE orden = ?').run(o.id);
    return;
  }
  let mensaje: string | null = null;
  try { ejecutar(o); } catch (e) { mensaje = e instanceof Error ? e.message : String(e); }
  db.prepare('UPDATE nube_ordenes SET ok = ?, mensaje = ? WHERE orden = ?').run(mensaje === null ? 1 : 0, mensaje, o.id);
}

function estadoDe(solicitud: string) {
  const p = proyectoDe(solicitud);
  if (!p) return { solicitud, titulo: '', estado: 'borrada', detalle: null, documento: null };
  const e = estilo(p.estilo);
  const fases = motor.fases(p.id);
  const actual = fases.find((f) => f.nombre === p.fase_actual);
  // El documento de la fase actual o, si no tiene, el último que se escribió.
  const hasta = fases.slice(0, fases.findIndex((f) => f.nombre === p.fase_actual) + 1).filter((f) => f.estado !== 'pendiente' && f.estado !== 'en_curso');
  const pedidos = pedidosDe(solicitud);
  let documento: { fase: string; titulo: string; texto: string } | null = null;
  for (const f of hasta.reverse()) {
    const cfg = e?.fases[f.nombre], ruta = cfg?.documento && motor.rutaSegura(p, cfg.documento);
    if (ruta) { documento = { fase: f.nombre, titulo: cfg!.titulo ?? f.nombre, texto: fs.readFileSync(ruta, 'utf8').slice(0, 200_000) }; break; }
  }
  return {
    solicitud, titulo: p.titulo, estado: p.estado === 'terminado' ? 'terminada' : 'en_marcha', documento,
    detalle: {
      fase: p.fase_actual, estado: actual?.estado ?? 'pendiente', mensaje: actual?.mensaje?.slice(0, 4000) ?? null, trabajando: motor.trabajando(p.id),
      videos: !!actual && motor.entregablesDe(e?.fases[actual.nombre], leerOpciones(p.opciones)).some((r) => SUBIBLE.test(r) && !!motor.rutaSegura(p, r)),
      enPc: resultadosDe(p).map(({ ruta, tam }) => ({ ruta, tam, pedido: pedidos.includes(ruta) })),
      fases: fases.map((f) => ({ nombre: f.nombre, titulo: f.nombre === 'entrada' ? 'Entrada' : e?.fases[f.nombre]?.titulo ?? f.nombre, estado: f.estado })),
    },
  };
}

interface Pendiente { solicitud: string; ruta: string; archivo: string; tam: number; huella: string; dias: number }
/**
 * Lo que hay que mandar a la web. Los vídeos se quedan en este PC: para revisar una fase se sube su vista previa (3 días),
 * y de la entrega final solo lo que se pide desde la web o el celular (1 día).
 */
function porSubir(solicitud: string): { faltan: Pendiente[]; sobran: boolean } {
  const p = proyectoDe(solicitud), todas = p ? resultadosDe(p) : [];
  if (!todas.length) return { faltan: [], sobran: false };
  const subidos = db.prepare('SELECT ruta, huella FROM nube_archivos WHERE solicitud = ?').all(solicitud) as { ruta: string; huella: string }[];
  const entrega = todas.some((r) => ZIP.test(r.ruta)), pedidos = pedidosDe(solicitud);
  // En la entrega, lo que ya se trajo y ha cambiado después se renueva: no se queda una copia vieja.
  const tocan = entrega ? todas.filter((r) => pedidos.includes(r.ruta) || subidos.some((x) => x.ruta === r.ruta)) : todas;
  return {
    faltan: tocan.filter((r) => !subidos.some((x) => x.ruta === r.ruta && x.huella === r.huella)).map((r) => ({ ...r, solicitud, dias: entrega ? 1 : 3 })),
    sobran: !entrega && subidos.some((x) => !todas.some((r) => r.ruta === x.ruta)),
  };
}

export class Conector {
  private enviados = new Map<string, string>();
  private subiendo = false;
  ultimoError = '';
  /** Cuántas personas esperan respuesta. Solo lo recibe el PC del dueño de la web; en los demás es null. */
  esperan: number | null = null;
  private reloj?: NodeJS.Timeout;
  private parado = false;
  constructor(readonly c: ConfigNube) {
    // Lo que se estaba haciendo cuando se cerró Umbra: no se sabe si llegó a hacerse, así que no se repite.
    db.prepare("UPDATE nube_ordenes SET ok = 0, mensaje = 'Umbra se cerró mientras hacía esto: compruébalo y repítelo si hace falta' WHERE ok IS NULL").run();
  }

  private async pedir<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
    const blob = cuerpo instanceof Blob;
    const r = await fetch(`${this.c.url}/api/nodo${ruta}`, {
      method: metodo, redirect: 'manual', signal: AbortSignal.timeout(blob ? 30 * 60_000 : 30_000),
      headers: {
        authorization: `Bearer ${this.c.clave}`, 'user-agent': 'UmbraStudio/1',
        ...(this.c.accesoId && this.c.accesoSecreto ? { 'cf-access-client-id': this.c.accesoId, 'cf-access-client-secret': this.c.accesoSecreto } : {}),
        ...(cuerpo && !blob ? { 'content-type': 'application/json' } : {}),
      },
      body: cuerpo === undefined ? undefined : blob ? cuerpo : JSON.stringify(cuerpo),
    });
    if (r.status >= 300 && r.status < 400) throw new Error('La web no reconoce a este PC (revisa el token de servicio)');
    const d = await r.json().catch(() => ({})) as T & { error?: string };
    if (!r.ok) throw Object.assign(new Error(d.error ?? `La web respondió ${r.status}`), { codigo: r.status });
    return d;
  }

  /** Una vuelta. Devuelve true si hubo órdenes (conviene contar el resultado enseguida). */
  async vuelta(): Promise<boolean> {
    const cat = catalogo(), huella = huellaDe(cat);
    const solicitudes = (db.prepare('SELECT solicitud FROM nube_solicitudes').all() as { solicitud: string }[]).map((x) => x.solicitud);
    const cambiados = solicitudes.map((s) => { const estado = estadoDe(s); return { estado, h: huellaDe(estado) }; }).filter((x) => this.enviados.get(x.estado.solicitud) !== x.h).slice(0, 20);
    const resultados = (db.prepare('SELECT orden, ok, mensaje FROM nube_ordenes WHERE avisada = 0 AND ok IS NOT NULL LIMIT 50').all() as { orden: number; ok: number; mensaje: string | null }[]).map((r) => ({ ...r, ok: !!r.ok }));
    const r = await this.pedir<{ ordenes: Orden[]; pedirCatalogo: boolean; libre: number; esperan?: number; actualizar?: boolean }>('POST', '/sync', { huella, estados: cambiados.map((x) => x.estado), resultados, version: resumenVersion() });
    this.esperan = r.esperan ?? null;
    // Lo ha pedido su dueño desde la web o el celular.
    if (r.actualizar) actualizar();
    for (const x of cambiados) {
      if (x.estado.estado === 'borrada') for (const t of ['nube_solicitudes', 'nube_archivos', 'nube_pedidos']) db.prepare(`DELETE FROM ${t} WHERE solicitud = ?`).run(x.estado.solicitud);
      else this.enviados.set(x.estado.solicitud, x.h);
    }
    for (const x of resultados) db.prepare('UPDATE nube_ordenes SET avisada = 1 WHERE orden = ?').run(x.orden);
    if (r.pedirCatalogo) await this.pedir('PUT', '/catalogo', { huella, catalogo: cat });
    for (const o of r.ordenes) atender(o);
    if (!this.subiendo) {
      this.subiendo = true;
      void this.subirTodo(solicitudes, r.libre).catch((e) => this.fallo(e)).finally(() => { this.subiendo = false; });
    }
    return r.ordenes.length > 0 || !!r.actualizar;
  }

  personas() { return this.pedir<unknown[]>('GET', '/personas'); }
  async contestar(correo: string, estado: unknown) {
    await this.pedir('PUT', `/personas/${encodeURIComponent(correo)}`, { estado });
    if (this.esperan) this.esperan--;
  }

  private async subirTodo(solicitudes: string[], libre: number) {
    for (const s of solicitudes) {
      const { faltan, sobran } = porSubir(s);
      if (faltan.length && sobran) {
        await this.pedir('DELETE', `/solicitudes/${s}/archivos`);
        db.prepare('DELETE FROM nube_archivos WHERE solicitud = ?').run(s);
      }
      for (const a of faltan) {
        // Sin sitio, se avisa una vez a la web y se espera a que alguien borre vídeos.
        if (a.tam > libre && this.sinSitio.has(`${s}/${a.ruta}`)) continue;
        try { await this.subir(a); this.sinSitio.delete(`${s}/${a.ruta}`); libre -= a.tam; } catch (e) {
          const codigo = (e as { codigo?: number }).codigo;
          if (codigo === 507) this.sinSitio.add(`${s}/${a.ruta}`);
          else if (codigo !== 404) throw e; // 404: ese vídeo se quitó de la web
        }
      }
    }
  }
  private sinSitio = new Set<string>();

  private async subir(a: Pendiente) {
    const { id, parte } = await this.pedir<{ id: string; parte: number }>('POST', '/archivos', { solicitud: a.solicitud, ruta: a.ruta, tam: a.tam, dias: a.dias });
    try {
      const archivo = await fs.openAsBlob(a.archivo);
      const partes: unknown[] = [];
      for (let n = 1; (n - 1) * parte < a.tam; n++) partes.push(await this.pedir('PUT', `/archivos/${id}/${n}`, archivo.slice((n - 1) * parte, Math.min(n * parte, a.tam))));
      await this.pedir('POST', `/archivos/${id}/fin`, { partes });
    } catch (e) {
      await this.pedir('DELETE', `/archivos/${id}`).catch(() => {});
      throw e;
    }
    db.prepare('INSERT OR REPLACE INTO nube_archivos (solicitud, ruta, huella) VALUES (?, ?, ?)').run(a.solicitud, a.ruta, a.huella);
    db.prepare('DELETE FROM nube_pedidos WHERE solicitud = ? AND ruta = ?').run(a.solicitud, a.ruta);
  }

  private fallo(e: unknown) {
    const m = e instanceof Error ? e.message : String(e);
    if (m !== this.ultimoError) console.error(`Web de Umbra: ${m}. Se sigue intentando.`);
    this.ultimoError = m;
  }

  iniciar() {
    this.parado = false;
    const girar = async () => {
      let pronto = false;
      try {
        pronto = await this.vuelta();
        if (this.ultimoError) { console.log('Web de Umbra: conectada otra vez.'); this.ultimoError = ''; }
      } catch (e) { this.fallo(e); }
      if (!this.parado) this.reloj = setTimeout(girar, pronto ? Math.min(CADA, 1500) : CADA);
    };
    void girar();
  }
  parar() { this.parado = true; clearTimeout(this.reloj); }
}

let actual: Conector | null = null;

/** Nunca devuelve las claves. */
export const estadoNube = () => ({ conectado: !!actual, url: actual?.c.url ?? null, error: actual?.ultimoError || null, esperan: actual?.esperan ?? null });
/** La conexión, solo si este PC es el del dueño de la web. */
export function comoDueno() {
  if (actual?.esperan == null) throw new Error('Solo el administrador de la web puede ver esto');
  return actual;
}

/** Prueba el código contra la web y, solo si funciona, lo guarda y sustituye a la conexión anterior. */
export async function conectar(codigo: string) {
  const c = leerCodigo(codigo), nuevo = new Conector(c), anterior = actual;
  anterior?.parar();
  try { await nuevo.vuelta(); } catch (e) { anterior?.iniciar(); throw e; }
  fs.writeFileSync(ARCHIVO, `${JSON.stringify(c, null, 2)}\n`, { mode: 0o600 });
  actual = nuevo;
  nuevo.iniciar();
}
export function desconectar() {
  actual?.parar();
  actual = null;
  fs.rmSync(ARCHIVO, { force: true });
}

export function iniciarNube() {
  try {
    const c = leerConfig();
    if (!c) return;
    actual = new Conector(c);
    actual.iniciar();
    console.log(`Web de Umbra: este PC atiende los vídeos de ${c.url}`);
  } catch (e) { console.error(`Web de Umbra sin conectar: ${e instanceof Error ? e.message : String(e)}`); }
}
