// Une este PC con la web (apps/nube). El PC llama siempre hacia fuera cada pocos segundos: cuenta cómo van los vídeos,
// recoge órdenes y sube resultados. No abre ningún puerto. Sin datos/nube.json no hace nada.
import * as acceso from '../acceso.js';
import { parado } from '../programas.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { actualizar, resumenVersion } from '../actualizar.js';
import { DATOS_DIR, PROYECTOS_DIR } from '../config.js';
import { db } from '../db.js';
import { bus, type Evento } from '../eventos.js';
import { cargarEstilos, cargarGrupos, estilo } from '../estilos/cargador.js';
import * as canales from '../publisher/canales.js';
import { guardarMiniatura, material, materialPublico, miniatura, miniaturas, reducida } from '../publisher/material.js';
import * as subida from '../publisher/subida.js';
import * as motor from '../proyectos/motor.js';
import { paginaDeCapa } from '../proyectos/edicion.js';
import { medio, muestra, trozo, type Envio } from './editor.js';
import { CATALOGO, IDIOMAS, leerOpciones, OPCIONES_POR_DEFECTO, type OpcionesEntrega } from '../proyectos/opciones.js';
import { empezar, enPequeno, IMAGEN, imagenLigera, mirarTarea, reunir, trozoDeBajada } from './tareas.js';
import { audioDe, clones, decir, esClon, grabar } from '../voces/clones.js';

export interface ConfigNube { url: string; clave: string; accesoId?: string; accesoSecreto?: string }
interface Orden { id: number; solicitud: string; tipo: string; datos: { estilo?: string; titulo?: string; origen?: string; opciones?: Partial<OpcionesEntrega>; plan?: string; fase?: string; texto?: string; ruta?: string } }

db.exec(`
CREATE TABLE IF NOT EXISTS nube_solicitudes (solicitud TEXT PRIMARY KEY, proyecto TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS nube_ordenes (orden INTEGER PRIMARY KEY, ok INTEGER, mensaje TEXT, avisada INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS nube_archivos (solicitud TEXT NOT NULL, ruta TEXT NOT NULL, huella TEXT NOT NULL, PRIMARY KEY (solicitud, ruta));
CREATE TABLE IF NOT EXISTS nube_pedidos (solicitud TEXT NOT NULL, ruta TEXT NOT NULL, PRIMARY KEY (solicitud, ruta));
CREATE TABLE IF NOT EXISTS nube_publisher (orden TEXT PRIMARY KEY, respuesta TEXT, avisada INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS nube_fotos (clave TEXT PRIMARY KEY);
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
  const todos = cargarEstilos().filter((e) => !e.errores.length), soloPC = (e: (typeof todos)[number]) => e.entrada === 'medio' || Object.values(e.fases).some((f) => f.imagenes);
  return {
    // Lo mismo que ven las pantallas del PC: la web y el celular las reutilizan.
    pc: {
      estilos: todos.map((e) => ({ id: e.id, nombre: e.nombre, descripcion: e.descripcion, errores: [], entrega: e.entrega, entrada: e.entrada, grupo: e.grupo, narrador: e.narrador, opciones: e.opciones, personajes: e.personajes, soloPC: soloPC(e) || undefined,
        fases: Object.entries(e.fases).map(([id, f]) => ({ id, titulo: f.titulo ?? id, modelo: f.modelo, pausa: f.pausa !== false })) })),
      grupos: cargarGrupos().map(({ id, nombre, descripcion, categoria }) => ({ id, nombre, descripcion, categoria })),
      idiomas: { idiomas: IDIOMAS, porDefecto: OPCIONES_POR_DEFECTO },
      voces: CATALOGO,
      // Solo se le enseñan a su dueño. La grabación y lo que dijo en ella no salen de aquí.
      clones: clones().map(({ id, nombre, genero, idioma }) => ({ id, nombre, genero, idioma })),
    },
    estilos: todos.filter((e) => !soloPC(e)).map((e) => ({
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
    const p = motor.crearProyecto({ estilo: e.id, titulo: d.titulo, origen: d.origen, plan: d.plan, opciones: d.opciones });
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
  try { ejecutar(o); } catch (e) { mensaje = textoSinRutas(e instanceof Error ? e.message : String(e)); }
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
      fase: p.fase_actual, estado: actual?.estado ?? 'pendiente', mensaje: actual?.mensaje ? textoSinRutas(actual.mensaje).slice(0, 4000) : null, trabajando: motor.trabajando(p.id),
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

// ---- Publisher desde el celular
interface OrdenPublisher { id: string; tipo: string; datos: any }
interface Respuesta { id: string; ok: boolean; datos?: unknown; mensaje?: string }
/** Lo que la web enseña: nombres de canal, títulos, fechas y estados. El permiso de YouTube nunca sale de este PC. */
export function fotoPublisher() {
  const fecha = (t: number) => new Date(t).toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return {
    listo: canales.listo(), canales: canales.canales().map((c) => ({ ...c, programados: subida.programados(c.id) })), listos: subida.listos().slice(0, 100),
    publicaciones: subida.publicaciones().slice(0, 100).map((p) => ({ ...p, miniatura: false, fecha: p.cuando && fecha(p.cuando) })),
  };
}
/** La lista de Proyectos, para verla en el celular aunque el PC se apague. Sin carpetas ni rutas. */
export function fotoProyectos() {
  const de = new Map((db.prepare('SELECT solicitud, proyecto FROM nube_solicitudes').all() as { solicitud: string; proyecto: string }[]).map((x) => [x.proyecto, x.solicitud]));
  return motor.proyectos().slice(0, 100).map((p) => {
    const e = estilo(p.estilo), titulo = (f: string | null) => (f === 'entrada' ? 'Entrada' : (f && e?.fases[f]?.titulo) || f);
    return { id: p.id, titulo: p.titulo, estilo: e?.nombre ?? p.estilo, estado: p.estado, fase: titulo(p.fase_actual), creado: p.creado, fases: motor.fases(p.id).map((f) => f.estado), solicitud: de.get(p.id) ?? null };
  });
}

// ---- Las demás pantallas desde el celular
interface Peticion { metodo?: unknown; ruta?: unknown; cuerpo?: unknown }
const ID = '[\\w-]{1,120}', COSA = '[\\w.-]{1,120}';
/**
 * Lista cerrada de lo que el celular puede hacer con las pantallas del PC. Lo que no está aquí se rechaza: instalar programas,
 * iniciar sesión, claves (también la de Pexels), conectar servicios, abrir ventanas y crear vídeos (eso va con «crear», que revisa el origen).
 */
const PERMITIDO: [string, RegExp][] = [
  ['GET', new RegExp(`^/api/(tendencias|tendencias/cuotas|tendencias/(busquedas|estudios|videos)/${ID}|motores|voces/${ID}/muestra|proyectos/${ID}|proyectos/${ID}/archivo|proyectos/${ID}/edicion(/sonidos?|/capa/(horizontal|vertical))?)$`)],
  ['POST', new RegExp(`^/api/tendencias/(busquedas|cancelar|(analisis|estudios|videos)/${ID})$`)],
  ['POST', new RegExp(`^/api/proyectos/${ID}/(cancelar|reintentar|solucion|edicion/(actualizar|reabrir|montar|notas|aplicar|antes|fuera|decir|medio|trozo|notas/${ID}/(aceptar|volver)))$`)],
  ['PUT', new RegExp(`^/api/(tendencias/guardados/${ID}|proyectos/${ID}/(opciones|edicion))$`)],
  ['DELETE', new RegExp(`^/api/tendencias/(busquedas|guardados|estudios|videos)/${ID}$`)],
  ['DELETE', new RegExp(`^/api/proyectos/${ID}(/edicion/notas/${ID})?$`)],
  ['GET', new RegExp(`^/api/(proyectos/${ID}/tamano|tareas/${ID}|clones|clones/${ID}/audio/[\\w.]+)$`)],
  // Casting, Productos, Limpieza y Oficina: todo menos instalar programas y poner claves.
  ['GET', new RegExp(`^/api/(casting|casting/${ID}|casting/${ID}/(dibujo|imagenes|poses)/${COSA}|dora/estado|oficina|oficina/foto)$`)],
  ['POST', new RegExp(`^/api/(casting|casting/cancelar|casting/${ID}/(entender|dibujar|volver)|dora/(ronda|quitar|devolver|vaciar)|oficina/nombre)$`)],
  ['PUT', new RegExp(`^/api/casting/${ID}$`)],
  ['DELETE', new RegExp(`^/api/casting/${ID}(/(imagenes|poses)/${COSA})?$`)],
  ['GET', new RegExp(`^/api/productos(/(ideas|typst|plantillas|plantillas/catalogo|plantillas/${ID}/muestra|${ID}|${ID}/(imagenes|imagenes/dibujo\\.png|libro|vista|vista/${ID}/\\d+|material/${COSA})))?$`)],
  ['POST', new RegExp(`^/api/productos(/(ideas|cancelar|fotos/buscar|plantillas|plantillas/${ID}/(cambio|volver)|${ID}/(duplicar|versiones|versiones/\\d+/recuperar|indice|material/(nota|video)|escritura/(muestra|seguir|cambio|terminar)|imagenes/(proponer|dibujo|dibujo/usar|foto|${ID}/poner)|libro/(capitulos|versiones|versiones/\\d+/recuperar|propuesta)|revision|revision/${ID}|exportar/(pdf|epub|zip))))?$`)],
  ['PUT', new RegExp(`^/api/productos/${ID}(/(archivado|imagenes/aspecto|libro/diseno|libro/capitulos/${ID}))?$`)],
  ['DELETE', new RegExp(`^/api/productos/(plantillas/${ID}|${ID}|${ID}/(material/${COSA}|imagenes/${ID}|libro/propuesta))$`)],
  ['POST', new RegExp(`^/api/clones/(trozo|${ID}/decir)$`)],
  ['POST', /^\/api\/(subir|bajar)$/],
  ['PUT', new RegExp(`^/api/clones/${ID}$`)],
  ['DELETE', new RegExp(`^/api/clones/${ID}$`)],
];
/** Dónde se puede dejar un archivo del celular, y qué se puede descargar en él. */
const SUBIR = new RegExp(`^/api/(casting/${ID}/(imagenes|laminas/${ID})|productos/${ID}/(material|imagenes/subida))$`), BAJAR = new RegExp(`^/api/productos/${ID}/descarga/${ID}/(pdf|epub|zip)$`);
const MAX_RESPUESTA = 1_200_000;
const dentro = (ruta: unknown, lista: RegExp) => { const u = new URL(String(ruta).slice(0, 1000), 'http://127.0.0.1'); if (u.origin !== 'http://127.0.0.1' || !lista.test(u.pathname)) throw new Error('Eso solo se puede hacer en tu ordenador'); return u.pathname + u.search; };
const aUmbra = async (ruta: string, init: RequestInit) => (app ??= (await import('../api/app.js')).crearApp()).request(ruta, init);
/** Un archivo elegido en el celular llega a trozos y se sube aquí como si se hubiera elegido en este PC. */
async function subirDesdeCelular(d: Record<string, unknown>): Promise<object> {
  const ruta = dentro(d.ruta, SUBIR), b = reunir('subir', d);
  if (!b) return { ok: true };
  const cab = (x: unknown) => encodeURIComponent(String(x ?? '').slice(0, 300));
  return empezar(async () => {
    const r = await aUmbra(ruta, { method: 'POST', headers: { 'x-nombre': cab(d.nombre), 'x-origen': d.origen === 'flow' ? 'flow' : '' }, body: await b.arrayBuffer() }), x = JSON.parse(sinRutas(await r.json())) as { error?: string };
    if (!r.ok) throw new Error(x.error ?? 'No se pudo guardar el archivo');
    return x;
  });
}
export async function atenderPantalla({ metodo, ruta, cuerpo }: Peticion): Promise<{ estado: number; tipo: string; texto?: string; b64?: string }> {
  if (typeof metodo !== 'string' || typeof ruta !== 'string' || ruta.length > 2000) throw new Error('Petición no válida');
  const u = new URL(ruta, 'http://127.0.0.1');
  if (u.origin !== 'http://127.0.0.1' || !PERMITIDO.some(([m, r]) => m === metodo && r.test(u.pathname))) throw new Error('Eso solo se puede hacer en tu ordenador');
  // De un proyecto solo salen los documentos escritos; los vídeos van por su camino.
  if (u.pathname.endsWith('/archivo') && !/\.md$/i.test(u.searchParams.get('ruta') ?? '')) throw new Error('Ese archivo solo se puede ver en tu ordenador');
  const [, proyecto, parte] = /^\/api\/proyectos\/([\w-]+)\/edicion(?:\/(.+))?$/.exec(u.pathname) ?? [], d = (cuerpo ?? {}) as Record<string, unknown>;
  const json = (x: object) => ({ estado: 200, tipo: 'application/json', texto: JSON.stringify(x) });
  if (parte === 'medio') { const nube = actual; if (!nube) throw new Error('La web no está conectada'); return json(await medio(proyecto, d, (e) => nube.mandar(e))); }
  if (parte === 'trozo') return json(await trozo(proyecto, d));
  if (parte === 'sonido') return { estado: 200, tipo: 'audio/mpeg', b64: (await muestra(proyecto, u.searchParams.get('id') ?? '')).toString('base64') };
  if (parte?.startsWith('capa/')) return { estado: 200, tipo: 'text/html', texto: await paginaDeCapa(proyecto, parte.slice(5), true) };
  // Se reenvía solo la ruta ya comprobada: otro «ruta» escrito de forma distinta podría pedir un archivo diferente.
  if (u.pathname.endsWith('/archivo')) u.search = new URLSearchParams({ ruta: u.searchParams.get('ruta')! }).toString();
  // Lo que tarda se empieza y se sigue preguntando por su número.
  const tarea = /^\/api\/tareas\/([\w-]+)$/.exec(u.pathname)?.[1];
  if (tarea) return json(mirarTarea(tarea));
  if (u.pathname === '/api/clones/trozo') { const b = reunir('voz', d); return json(b ? empezar(() => grabar(b.stream() as ReadableStream)) : { ok: true }); }
  const voz = /^\/api\/clones\/([\w-]+)\/(decir|audio\/(.+))$/.exec(u.pathname);
  if (voz?.[2] === 'decir') {
    if (!IDIOMAS.some((i) => i.codigo === d.idioma)) throw new Error('Idioma no disponible');
    return json(empezar(async () => { const { archivo, duracion } = await decir(voz[1], String(d.texto ?? ''), String(d.idioma)); return { archivo, duracion }; }));
  }
  if (voz) { const f = esClon(voz[1]) && audioDe(voz[1], voz[3]); if (!f) throw new Error('No existe el audio'); return { estado: 200, tipo: 'audio/mpeg', b64: (await enPequeno(f, '80k')).toString('base64') }; }
  if (u.pathname === '/api/subir') return json(await subirDesdeCelular(d));
  if (u.pathname === '/api/bajar') return json(await trozoDeBajada(dentro(d.ruta, BAJAR), Number(d.n), (r) => aUmbra(r, { method: 'GET' })));
  const r = await aUmbra(u.pathname + u.search, { method: metodo, ...(metodo === 'GET' || metodo === 'DELETE' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo ?? {}) }) });
  const tipo = (r.headers.get('content-type') ?? '').split(';')[0], datos = Buffer.from(await r.arrayBuffer());
  if (r.ok && IMAGEN.test(tipo) && tipo !== 'image/svg+xml') { const x = await imagenLigera(datos, tipo); return { estado: 200, tipo: x.tipo, b64: x.datos.toString('base64') }; }
  if (datos.length > MAX_RESPUESTA) throw new Error('Es demasiado grande para verlo desde el celular');
  if (tipo.startsWith('audio/')) return { estado: r.status, tipo, b64: datos.toString('base64') };
  let texto = datos.toString('utf8');
  if (texto && tipo === 'application/json') texto = sinRutas(JSON.parse(texto));
  // La voz nueva tiene que poder elegirse enseguida.
  if (r.ok && metodo !== 'GET' && u.pathname.startsWith('/api/clones/')) actual?.releer();
  if (r.ok && u.pathname === '/api/motores') texto = JSON.stringify({ motores: (JSON.parse(texto) as { motores: { id: string; nombre: string; sesion: boolean }[] }).motores.map(({ id, nombre, sesion }) => ({ id, nombre, sesion })) });
  if (r.ok && metodo === 'GET' && /^\/api\/proyectos\/[^/]+$/.test(u.pathname)) {
    const d = JSON.parse(texto);
    // Lo justo: nada de rutas de este PC, y solo lo último del progreso.
    d.proyecto = { ...d.proyecto, carpeta: '', opciones: undefined, origen: origenPublico(d.proyecto) };
    texto = sinRutas({ ...d, medio: null, trabajos: [], eventos: d.eventos.slice(-60).map((e: { datos: object }) => ({ ...e, datos: { ...e.datos, log: undefined } })), fases: d.fases.map((f: object) => ({ ...f, sesion_id: null, imagenes: null, entregables: [] })) });
  }
  return { estado: r.status, tipo, texto };
}
/** Los programas y los errores nombran carpetas de este PC: se quitan antes de mandar nada. */
function sinRutas(x: unknown) {
  let t = JSON.stringify(x);
  for (const [dir, por] of [[PROYECTOS_DIR, 'proyectos'], [DATOS_DIR, 'datos'], [os.homedir(), '~']]) for (const v of [dir, dir.replaceAll('\\', '/')]) t = t.replaceAll(JSON.stringify(v).slice(1, -1), por);
  return t;
}
const textoSinRutas = (t: string) => JSON.parse(sinRutas(t)) as string;
let app: { request: (ruta: string, init: RequestInit) => Response | Promise<Response> } | undefined;
const origenPublico = (p: { tipo_origen: string; origen: string }) => (['link', 'idea'].includes(p.tipo_origen) ? p.origen : 'Un archivo de tu ordenador');

/** Un proyecto empezado en este PC pasa a seguirse también desde la web, a petición de su dueño. */
function adoptar(d: { proyecto?: unknown; solicitud?: unknown }) {
  const p = typeof d.proyecto === 'string' ? motor.proyecto(d.proyecto) : undefined;
  if (!p || typeof d.solicitud !== 'string') throw new Error('Ese proyecto ya no está en el ordenador');
  for (const { solicitud } of db.prepare('SELECT solicitud FROM nube_solicitudes WHERE proyecto = ?').all(p.id) as { solicitud: string }[])
    for (const t of ['nube_solicitudes', 'nube_archivos', 'nube_pedidos']) db.prepare(`DELETE FROM ${t} WHERE solicitud = ?`).run(solicitud);
  db.prepare('INSERT INTO nube_solicitudes (solicitud, proyecto) VALUES (?, ?)').run(d.solicitud, p.id);
  return { titulo: p.titulo, estilo: p.estilo, estiloNombre: estilo(p.estilo)?.nombre ?? p.estilo, origen: origenPublico(p).slice(0, 20_000), opciones: leerOpciones(p.opciones) };
}

/** Lista cerrada: conectar o desconectar canales y abrir carpetas solo se puede en el propio PC. */
async function hacerPublisher({ tipo, datos: d }: OrdenPublisher): Promise<unknown> {
  if (tipo === 'umbra') return atenderPantalla(d);
  if (tipo === 'adoptar') return adoptar(d);
  if (tipo === 'material') {
    const m = await materialPublico(String(d.proyecto), String(d.formato));
    return { ...m, fotos: Object.fromEntries(await Promise.all(m.miniaturas.map(async (x) => [x, await reducida(miniatura(d.proyecto, d.formato, x)!, 480)]))) };
  }
  if (tipo === 'miniatura') await guardarMiniatura(String(d.proyecto), String(d.formato), Buffer.from(String(d.jpg), 'base64'));
  else if (tipo === 'publicar') return { ids: await subida.publicar(d) };
  else if (tipo === 'fecha') await subida.cambiar(String(d.id), { modo: d.modo, cuando: d.cuando, canal: d.canal });
  else if (tipo === 'horario') canales.ponerHorario(String(d.id), d.horario);
  else if (tipo === 'audio') subida.marcarAudio(String(d.id), String(d.idioma), d.hecho === true);
  else if (tipo === 'reintentar') subida.reintentar(String(d.id));
  else if (tipo === 'quitar') subida.quitar(String(d.id));
  else throw new Error('Actualiza Umbra en tu ordenador para hacer esto');
  return { ok: true };
}
/** Como las demás órdenes: cada una, una vez como mucho. */
export async function atenderPublisher(o: OrdenPublisher) {
  if (!db.prepare('INSERT OR IGNORE INTO nube_publisher (orden) VALUES (?)').run(o.id).changes) { db.prepare('UPDATE nube_publisher SET avisada = 0 WHERE orden = ?').run(o.id); return; }
  let r: Respuesta;
  try { r = { id: o.id, ok: true, datos: await hacerPublisher(o) }; } catch (e) { r = { id: o.id, ok: false, mensaje: textoSinRutas(e instanceof Error ? e.message : String(e)) }; }
  db.prepare('UPDATE nube_publisher SET respuesta = ? WHERE orden = ?').run(JSON.stringify(r), o.id);
}

export class Conector {
  private enviados = new Map<string, string>();
  private subiendo = false;
  ultimoError = '';
  /** Cuántas personas esperan respuesta. Solo lo recibe el PC del dueño de la web; en los demás es null. */
  esperan: number | null = null;
  private reloj?: NodeJS.Timeout;
  private ronda = 0;
  constructor(readonly c: ConfigNube) {
    // Lo que se estaba haciendo cuando se cerró Umbra: no se sabe si llegó a hacerse, así que no se repite.
    db.prepare("UPDATE nube_ordenes SET ok = 0, mensaje = 'Umbra se cerró mientras hacía esto: compruébalo y repítelo si hace falta' WHERE ok IS NULL").run();
    db.prepare("DELETE FROM nube_publisher WHERE avisada = 1").run();
    db.prepare("UPDATE nube_publisher SET respuesta = json_object('id', orden, 'ok', json('false'), 'mensaje', 'Umbra se cerró mientras hacía esto: compruébalo en la lista antes de repetirlo') WHERE respuesta IS NULL").run();
  }
  private publisher = '';
  private conFotos = false;
  /** Alguien tiene abierta la web o el celular. */
  private prisa = false;
  private proyectos = '';
  /** Hay una respuesta que contar cuanto antes. */
  private porContar = false;
  private despertar = () => {};
  /** Consultas del celular: contestadas y enviadas, no hace falta recordarlas. */
  private lecturas = new Set<string>();

  private async pedir<T>(metodo: string, ruta: string, cuerpo?: unknown, corte?: AbortSignal): Promise<T> {
    const blob = cuerpo instanceof Blob;
    const r = await fetch(`${this.c.url}/api/nodo${ruta}`, {
      method: metodo, redirect: 'manual', signal: AbortSignal.any([AbortSignal.timeout(blob ? 30 * 60_000 : 30_000), ...(corte ? [corte] : [])]),
      headers: {
        authorization: `Bearer ${this.c.clave}`, 'user-agent': 'UmbraStudio/1',
        ...(this.c.accesoId && this.c.accesoSecreto ? { 'cf-access-client-id': this.c.accesoId, 'cf-access-client-secret': this.c.accesoSecreto } : {}),
        ...(cuerpo && !blob ? { 'content-type': 'application/json' } : {}),
      },
      body: cuerpo === undefined ? undefined : blob ? cuerpo : JSON.stringify(cuerpo),
    });
    if (r.status >= 300 && r.status < 400) throw new Error('La web no reconoce a este PC (revisa el token de servicio)');
    const d = await r.json().catch(() => ({})) as T & { error?: string; motivo?: string };
    if (!r.ok) throw Object.assign(new Error(d.error ?? `La web respondió ${r.status}`), { codigo: r.status, motivo: r.status === 403 ? d.motivo : undefined });
    return d;
  }

  /** Una vuelta. Devuelve true si hubo órdenes (conviene contar el resultado enseguida). */
  // Leer los estilos cuesta: no en cada vuelta.
  private leido = 0; releer() { this.leido = 0; }
  private huella = ''; private catalogo?: ReturnType<typeof catalogo>;
  async vuelta(): Promise<boolean> {
    this.porContar = false;
    if (Date.now() - this.leido > 15_000) { this.catalogo = catalogo(); this.huella = huellaDe(this.catalogo); this.leido = Date.now(); }
    const cat = this.catalogo, huella = this.huella;
    const solicitudes = (db.prepare('SELECT solicitud FROM nube_solicitudes').all() as { solicitud: string }[]).map((x) => x.solicitud);
    const cambiados = solicitudes.map((s) => { const estado = estadoDe(s); return { estado, h: huellaDe(estado) }; }).filter((x) => this.enviados.get(x.estado.solicitud) !== x.h).slice(0, 20);
    const resultados = (db.prepare('SELECT orden, ok, mensaje FROM nube_ordenes WHERE avisada = 0 AND ok IS NOT NULL LIMIT 50').all() as { orden: number; ok: number; mensaje: string | null }[]).map((r) => ({ ...r, ok: !!r.ok }));
    const foto = fotoPublisher(), hf = huellaDe(foto);
    const suyos = fotoProyectos(), hp = huellaDe(suyos);
    const respuestas = (db.prepare('SELECT respuesta FROM nube_publisher WHERE avisada = 0 AND respuesta IS NOT NULL LIMIT 5').all() as { respuesta: string }[]).map((x) => JSON.parse(x.respuesta) as Respuesta);
    const r = await this.pedir<{ permiso?: string; faltanProyectos?: boolean; youtubeApp?: string; publisher?: { ordenes: OrdenPublisher[]; falta: boolean; nueva: boolean; prisa: boolean }; ordenes: Orden[]; pedirCatalogo: boolean; libre: number; esperan?: number; actualizar?: boolean }>('POST', '/sync', { huella, estados: cambiados.map((x) => x.estado), resultados, version: resumenVersion(), cuentas: motor.cuentas(), enlazadas: solicitudes, ...(hp === this.proyectos ? {} : { proyectos: suyos }), publisher: { respuestas, ...(canales.listo() ? {} : { sinApp: true }), ...(hf === this.publisher ? {} : { estado: foto }) } });
    acceso.recibirPermiso(r.permiso, this.c.clave);
    this.proyectos = r.faltanProyectos === false ? hp : '';
    for (const x of respuestas) db.prepare(this.lecturas.delete(x.id) ? 'DELETE FROM nube_publisher WHERE orden = ?' : 'UPDATE nube_publisher SET avisada = 1 WHERE orden = ?').run(x.id);
    if (typeof r.youtubeApp === 'string') try { canales.guardarAplicacion(r.youtubeApp); } catch (e) { this.fallo(e); }
    const pub = r.publisher; // una web anterior no lo manda
    this.publisher = pub && !pub.falta ? hf : '';
    this.prisa = !!pub?.prisa;
    if (pub?.nueva) db.prepare('DELETE FROM nube_fotos').run();
    this.esperan = r.esperan ?? null;
    // Lo ha pedido su dueño desde la web o el celular.
    if (r.actualizar) actualizar();
    for (const x of cambiados) {
      if (x.estado.estado === 'borrada') for (const t of ['nube_solicitudes', 'nube_archivos', 'nube_pedidos']) db.prepare(`DELETE FROM ${t} WHERE solicitud = ?`).run(x.estado.solicitud);
      else this.enviados.set(x.estado.solicitud, x.h);
    }
    for (const x of resultados) db.prepare('UPDATE nube_ordenes SET avisada = 1 WHERE orden = ?').run(x.orden);
    if (r.pedirCatalogo) await this.pedir('PUT', '/catalogo', { huella, catalogo: cat });
    // Con Umbra cerrada no se empieza nada: la web lo vuelve a entregar.
    if (parado()) return false;
    for (const o of r.ordenes) atender(o);
    for (const o of pub?.ordenes ?? []) {
      if (o.tipo !== 'umbra') { await atenderPublisher(o); continue; }
      // Una consulta lenta no frena a las demás; en cuanto termina, se cuenta.
      if ((o.datos as Peticion).metodo === 'GET') this.lecturas.add(o.id);
      void atenderPublisher(o).finally(() => this.contar());
    }
    if (pub?.prisa) void subida.sincronizar(); // lo están mirando
    if (pub && !pub.falta && !this.conFotos) {
      this.conFotos = true;
      void this.mandarFotos(foto).catch((e) => this.fallo(e)).finally(() => { this.conFotos = false; });
    }
    if (!this.subiendo) {
      this.subiendo = true;
      void this.subirTodo(solicitudes, r.libre).catch((e) => this.fallo(e)).finally(() => { this.subiendo = false; });
    }
    return r.ordenes.length > 0 || !!r.actualizar || !!pub?.ordenes.length;
  }

  /** Miniaturas de las listas, una sola vez cada una. */
  private async mandarFotos(foto: ReturnType<typeof fotoPublisher>) {
    const hay = new Set((db.prepare('SELECT clave FROM nube_fotos').all() as { clave: string }[]).map((x) => x.clave));
    const todas: [string, () => Promise<string | null>][] = [
      ...foto.publicaciones.map((p) => [p.id, async () => subida.imagenDe(p.id)] as [string, () => Promise<string | null>]),
      ...foto.listos.map((l) => [`${l.proyecto}-${l.formato}`, async () => { const x = await miniaturas(l.proyecto, await material(l.proyecto, l.formato)); return miniatura(l.proyecto, l.formato, x.includes('propia') ? 'propia' : x[0]); }] as [string, () => Promise<string | null>]),
    ];
    for (const [clave, buscar] of todas) {
      if (hay.has(clave)) continue;
      const f = await buscar().catch(() => null), datos = f && await reducida(f, 240).catch(() => null);
      if (datos) await this.pedir('PUT', '/publisher/fotos', { clave, datos });
      db.prepare('INSERT OR IGNORE INTO nube_fotos (clave) VALUES (?)').run(clave);
    }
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
    await this.mandar(a);
    db.prepare('INSERT OR REPLACE INTO nube_archivos (solicitud, ruta, huella) VALUES (?, ?, ?)').run(a.solicitud, a.ruta, a.huella);
    db.prepare('DELETE FROM nube_pedidos WHERE solicitud = ? AND ruta = ?').run(a.solicitud, a.ruta);
  }

  async mandar(a: Envio) {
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
  }

  private fallo(e: unknown) {
    const m = e instanceof Error ? e.message : String(e);
    if (m !== this.ultimoError) console.error(`Web de Umbra: ${m}. Se sigue intentando.`);
    this.ultimoError = m;
  }

  /** Hay novedades: la próxima vuelta, ya. */
  contar() { this.porContar = true; this.despertar(); }

  /** Hasta la próxima vuelta. Con la web abierta, se queda a la escucha para contestar en un momento. */
  private async descanso(pronto: boolean) {
    if (this.porContar) return;
    const corte = new AbortController();
    const dormir = (ms: number) => new Promise<void>((ok) => { this.reloj = setTimeout(ok, ms); this.despertar = ok; });
    if (!this.prisa) await dormir(Math.min(CADA, pronto ? 1500 : CADA));
    else {
      // Con un vídeo haciéndose, el avance se cuenta más a menudo.
      const tope = pronto ? 2 : motor.proyectos().some((p) => motor.trabajando(p.id)) ? 4 : 20;
      const escuchar = this.pedir('POST', '/espera', { segundos: tope }, corte.signal).catch(() => new Promise((ok) => setTimeout(ok, 3000)));
      await Promise.race([dormir(pronto ? 1500 : tope * 1000 + 2000), escuchar]);
    }
    clearTimeout(this.reloj); corte.abort(); this.despertar = () => {};
  }

  iniciar() {
    // Al parar y volver a empezar, la ronda anterior se retira sola: nunca hay dos a la vez.
    const mio = ++this.ronda;
    void (async () => {
      while (mio === this.ronda) {
        let pronto = false;
        try {
          pronto = await this.vuelta();
          if (this.ultimoError) { console.log('Web de Umbra: conectada otra vez.'); this.ultimoError = ''; }
        } catch (e) {
          this.fallo(e);
          const { motivo } = e as { motivo?: string };
          if (mio === this.ronda && (motivo === 'bloqueado' || motivo === 'sin_equipo')) acceso.negar(motivo);
        }
        if (mio === this.ronda) await this.descanso(pronto);
      }
    })();
  }
  parar() { this.ronda++; this.despertar(); }
  /** Pregunta a la web sin esperar a la próxima vuelta. */
  yaMismo() { this.contar(); }
}

let actual: Conector | null = null;
// Una fase que cambia se cuenta enseguida: quien mira desde el celular la ve al momento.
bus.on('global', (e: Evento) => { if (['fase', 'terminado', 'opciones'].includes(e.tipo)) actual?.contar(); });

/** Nunca devuelve las claves. */
export const estadoNube = () => ({ conectado: !!actual, url: actual?.c.url ?? null, error: actual?.ultimoError || null, esperan: actual?.esperan ?? null, exige: acceso.exigido() });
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
  acceso.conectadoCon(c.clave);
  nuevo.iniciar();
}
export function desconectar() {
  actual?.parar();
  actual = null;
  fs.rmSync(ARCHIVO, { force: true });
  acceso.conectadoCon(null);
}

export const comprobarYa = () => actual?.yaMismo();
/** La clave con la que está conectado este PC, para saber si su permiso es suyo. Con el archivo roto, ninguna. */
export function claveConexion() { try { return leerConfig()?.clave ?? null; } catch { return null; } }

export function iniciarNube() {
  try {
    const c = leerConfig();
    if (!c) return;
    actual = new Conector(c);
    actual.iniciar();
    console.log(`Web de Umbra: este PC atiende los vídeos de ${c.url}`);
  } catch (e) { console.error(`Web de Umbra sin conectar: ${e instanceof Error ? e.message : String(e)}`); }
}
