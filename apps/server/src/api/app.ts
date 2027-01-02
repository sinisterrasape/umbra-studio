import fs from 'node:fs';
import path from 'node:path';
import { Hono, type Context, type Handler } from 'hono';
import { streamSSE } from 'hono/streaming';
import { puerta, SIN_CODIGO } from './puerta.js';
import * as medidas from '../medidas/informe.js';
import { actualizar, estadoVersion } from '../actualizar.js';
import { comprobarHerramientas } from '../herramientas.js';
import { ESTILOS_DIR, PROYECTOS_DIR, WEB_DIST } from '../config.js';
import { cargarEstilos, cargarGrupos, estilo } from '../estilos/cargador.js';
import * as sonidos from '../sonidos/biblioteca.js';
import { bus, eventosDe, type Evento } from '../eventos.js';
import { estadoCola } from '../jobs/cola.js';
import { db } from '../db.js';
import * as motor from '../proyectos/motor.js';
import * as edicion from '../proyectos/edicion.js';
import { borrarProyecto, tamanoProyecto } from '../proyectos/borrado.js';
import { elegirPrimera, fichaMotor, iniciarSesion, instalarMotor, motorActivo, motorDe, ordenMotores, primeraElegida } from '../motores/index.js';
import { guardarClaveGemini } from '../motores/gemini.js';
import { ponerClave } from '../claves.js';
import { CATALOGO, IDIOMAS, leerOpciones, OPCIONES_POR_DEFECTO, type OpcionesEntrega } from '../proyectos/opciones.js';
import { imagenesDe } from '../proyectos/imagenes.js';
import type { Que } from '../errores.js';
import { muestraDeVoz } from '../proyectos/muestras.js';
import * as clones from '../voces/clones.js';
import { INSTALAR, instalado } from '../voces/motor.js';
import * as nube from '../nube/conector.js';
import * as canales from '../publisher/canales.js';
import * as subida from '../publisher/subida.js';
import * as tendencias from '../tendencias/buscador.js';
import * as desmontaje from '../tendencias/desmontaje.js';
import { MIRADA, PEGADA } from '../ingest/referencia.js';
import { estadoGemini, instalarGemini } from '../tendencias/gemini.js';
import * as estudio from '../tendencias/estudio.js';
import { cancelar as cancelarTendencias } from '../tendencias/tarea.js';
import * as analisis from '../tendencias/analisis.js';
import * as fuentes from '../tendencias/fuentes.js';
import { IDIOMAS_YT } from '../tendencias/idiomas.js';
import * as productos from '../productos/almacen.js';
import * as adaptar from '../productos/adaptar.js';
import { catalogo } from '../productos/catalogo.js';
import * as escribir from '../productos/escribir.js';
import * as exportar from '../productos/exportar.js';
import * as indice from '../productos/indice.js';
import * as materiales from '../productos/material.js';
import * as pagina from '../productos/pagina.js';
import * as fotos from '../productos/fotos.js';
import * as imagenes from '../productos/imagenes.js';
import * as revision from '../productos/revisar.js';
import * as parrafo from '../productos/parrafo.js';
import * as typst from '../productos/typst.js';
import * as casting from '../casting/almacen.js';
import * as dibujante from '../casting/dibujar.js';
import * as acceso from '../acceso.js';
import { abrirCarpeta } from '../util.js';
import * as dora from '../limpieza/dora.js';
import * as oficina from '../oficina/foto.js';
import { llamar } from '../oficina/equipo.js';
import { guardarMiniatura, material, materialPublico, miniatura } from '../publisher/material.js';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.log': 'text/plain; charset=utf-8', '.jsonl': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.aac': 'audio/aac', '.zip': 'application/zip', '.pdf': 'application/pdf', '.epub': 'application/epub+zip', '.srt': 'text/plain; charset=utf-8',
};

/** Sirve un archivo con soporte de Range (para que el reproductor de vídeo pueda saltar). */
function servirArchivo(ruta: string, rango: string | undefined, descargar = false): Response {
  const tam = fs.statSync(ruta).size;
  const cabeceras: Record<string, string> = { 'content-type': MIME[path.extname(ruta).toLowerCase()] ?? 'application/octet-stream', 'accept-ranges': 'bytes' };
  if (/\.(html?|svg|xml|xhtml)$/i.test(ruta)) cabeceras['content-security-policy'] = SIN_CODIGO;
  if (descargar) cabeceras['content-disposition'] = `attachment; filename="${encodeURIComponent(path.basename(ruta))}"`;
  const m = rango?.match(/bytes=(\d*)-(\d*)/);
  if (m) {
    const ini = m[1] ? Number(m[1]) : tam - Number(m[2]);
    const fin = m[1] && m[2] ? Math.min(Number(m[2]), tam - 1) : tam - 1;
    if (!(ini >= 0 && ini <= fin)) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${tam}` } });
    const flujo = fs.createReadStream(ruta, { start: ini, end: fin });
    return new Response(flujo as unknown as BodyInit, { status: 206, headers: { ...cabeceras, 'content-range': `bytes ${ini}-${fin}/${tam}`, 'content-length': String(fin - ini + 1) } });
  }
  return new Response(fs.createReadStream(ruta) as unknown as BodyInit, { headers: { ...cabeceras, 'content-length': String(tam) } });
}

const error = (e: unknown) => ({ error: e instanceof Error ? e.message : String(e) });

function detalleProyecto(id: string) {
  const p = motor.proyecto(id);
  if (!p) return null;
  const e = estilo(p.estilo);
  const fases = motor.fases(id).map((f) => {
    const cfg = e?.fases[f.nombre];
    const entregables = motor.entregablesDe(cfg, leerOpciones(p.opciones)).map((r) => ({ ruta: r, existe: !!motor.rutaSegura(p, r) }));
    return { ...f, intentos: undefined, fallo: f.nombre === p.fase_actual ? motor.falloActual(id) : null, titulo: f.nombre === 'entrada' ? 'Entrada' : cfg?.titulo ?? f.nombre, documento: cfg?.documento ?? null, pausa: f.nombre !== 'entrada' && cfg?.pausa !== false, modelo: cfg?.modelo ?? null, entregables,
      imagenes: f.estado === 'pendiente' ? null : imagenesDe(cfg?.imagenes, motor.rutas(p).trabajo), imagenesEditables: !!cfg?.imagenes && motor.imagenesEditables(id, f.nombre) };
  });
  const trabajos = db.prepare('SELECT id, fase, nombre, recurso, estado, codigo, creado, inicio, fin FROM trabajos WHERE proyecto_id = ? ORDER BY id DESC LIMIT 50').all(id);
  const editable = motor.opcionesEditables(id);
  return {
    proyecto: p, motor: { id: motorDe(p.motor).id, nombre: motorDe(p.motor).nombre }, estiloNombre: e?.nombre ?? p.estilo, fases, trabajando: motor.trabajando(id), trabajos, eventos: eventosDe(id),
    opciones: leerOpciones(p.opciones), opcionesEditables: editable.editable, opcionesMotivo: editable.motivo ?? null, formatos: e?.entrega?.formatos ?? ['horizontal', 'vertical'],
    editor: edicion.situacion(id), editorPorAplicar: edicion.porAplicar(id),
    narrador: e?.narrador !== false, campos: e?.opciones ?? [], personajes: e?.personajes ?? 'texto', entrada: e?.entrada ?? 'video', medio: e?.entrada === 'medio' ? motor.medioDe(p) : null,
    puedeSubir: p.tipo_origen === 'link' && motor.esperaArchivo(p), faltaGemini: motor.faltaGemini(p), mirada: fs.existsSync(path.join(p.carpeta, 'entrada', MIRADA)), sinFotogramas: ['escenas.md', PEGADA].some((f) => fs.existsSync(path.join(p.carpeta, 'entrada', f))),
  };
}

const ABIERTO = /^\/api\/(salud$|acceso(\/|$)|version(\/|$))/;

export function crearApp() {
  const app = new Hono();

  // Antes que cualquier ruta: otra web abierta en el navegador no puede usar nada de Umbra.
  app.use('*', puerta);
  // Sin permiso solo queda lo justo para entrar, comprobarlo y actualizar Umbra.
  app.use('/api/*', async (c, sigue) => (ABIERTO.test(c.req.path) || acceso.estadoAcceso() === 'abierta' ? sigue() : c.json({ error: 'No tienes acceso a Umbra en este momento', acceso: acceso.estadoAcceso() }, 403)));
  app.get('/api/herramientas', async (c) => c.json({ herramientas: await comprobarHerramientas(), carpetaProyectos: PROYECTOS_DIR, cola: estadoCola() }));

  app.get('/api/salud', (c) => c.json({ ok: true }));

  // El permiso para usar Umbra: entrar con el correo, comprobarlo y salir.
  const ficha = () => acceso.fichaAcceso(nube.estadoNube().error);
  app.get('/api/acceso', (c) => c.json(ficha()));
  app.post('/api/acceso/comprobar', (c) => { nube.comprobarYa(); return c.json(ficha()); });
  app.post('/api/acceso/salir', (c) => { nube.desconectar(); return c.json(ficha()); });
  app.post('/api/acceso/carpeta', (c) => { abrirCarpeta(PROYECTOS_DIR); return c.json({ ok: true }); });
  // La vuelta de la web. Viene en el cuerpo y no en la dirección: el código no queda en el historial del navegador.
  app.post('/api/acceso/volver', async (c) => {
    const b = await c.req.parseBody().catch(() => ({} as Record<string, unknown>));
    if (!acceso.codigoValido(b.estado)) return c.json({ error: 'Este enlace ya no vale. Vuelve a Umbra y pulsa «Entrar con mi correo» otra vez.' }, 403);
    try { await nube.conectar(String(b.codigo ?? '')); acceso.vueltaHecha(''); } catch (e) { acceso.vueltaHecha(e instanceof Error ? e.message : String(e)); }
    return c.redirect('/#/', 303);
  });

  // Versión de Umbra y su botón de actualizar.
  app.get('/api/version', async (c) => c.json(await estadoVersion()));
  app.post('/api/version/actualizar', async (c) => { actualizar(); return c.json(await estadoVersion()); });

  // Idiomas y voces para elegir (con la frase de su muestra) y opciones por defecto.
  app.get('/api/idiomas', (c) => c.json({ idiomas: IDIOMAS, porDefecto: OPCIONES_POR_DEFECTO }));
  app.get('/api/voces/:id/muestra', async (c) => {
    try { return servirArchivo(await muestraDeVoz(c.req.param('id'), c.req.query('idioma'), c.req.query('frase')), c.req.header('range')); } catch (e) { return c.json(error(e), 502); }
  });
  app.get('/api/voces', (c) => c.json({ voces: CATALOGO, clones: clones.clones(), clonacion: { instalada: instalado(), comando: INSTALAR } }));

  // Publisher: canales de YouTube de este equipo. «conectar» lleva a Google y «vuelta» es la dirección a la que Google regresa.
  app.get('/api/publisher/canales', (c) => { void canales.revisar(); return c.json({ listo: canales.listo(), canales: canales.canales().map((x) => ({ ...x, programados: subida.programados(x.id) })) }); });
  app.get('/api/publisher/conectar', (c) => {
    try { return c.redirect(canales.empezar()); } catch (e) { return c.html(canales.paginaVuelta(error(e).error, false), 400); }
  });
  app.get('/api/publisher/vuelta', async (c) => {
    c.header('Cache-Control', 'no-store'); c.header('Referrer-Policy', 'no-referrer');
    try { return c.html(canales.paginaVuelta(`«${await canales.terminar(c.req.query())}» está conectado`, true)); } catch (e) { return c.html(canales.paginaVuelta(error(e).error, false), 400); }
  });
  app.put('/api/publisher/canales/:id/horario', async (c) => {
    try { canales.ponerHorario(c.req.param('id'), (await c.req.json()).horario); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/publisher/canales/:id', async (c) => {
    try { const aviso = await canales.desconectar(c.req.param('id')); subida.limpiar(); return c.json({ aviso }); } catch (e) { return c.json(error(e), 404); }
  });
  // Publisher: lo que aporta cada vídeo terminado y las subidas.
  app.get('/api/publisher/material/:proyecto/:formato', async (c) => {
    try {
      return c.json(await materialPublico(c.req.param('proyecto'), c.req.param('formato')));
    } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/publisher/material/:proyecto/:formato/video', async (c) => {
    try { return servirArchivo((await material(c.req.param('proyecto'), c.req.param('formato'))).video, c.req.header('range')); } catch (e) { return c.json(error(e), 404); }
  });
  app.get('/api/publisher/material/:proyecto/:formato/miniatura/:cual', (c) => {
    const f = miniatura(c.req.param('proyecto'), c.req.param('formato'), c.req.param('cual'));
    return f ? servirArchivo(f, undefined) : c.notFound();
  });
  app.put('/api/publisher/material/:proyecto/:formato/miniatura', async (c) => {
    try {
      if (!(Number(c.req.header('content-length')) <= 40_000_000)) throw new Error('La imagen no puede pasar de 40 MB');
      await guardarMiniatura(c.req.param('proyecto'), c.req.param('formato'), Buffer.from(await c.req.arrayBuffer()));
      return c.json({ ok: true });
    } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/publisher/publicaciones', (c) => { subida.limpiar(); void subida.sincronizar(); return c.json({ publicaciones: subida.publicaciones(), listos: subida.listos() }); });
  app.post('/api/publisher/publicaciones', async (c) => {
    try { return c.json({ ids: await subida.publicar(await c.req.json()) }); } catch (e) { return c.json(error(e), 400); }
  });
  app.put('/api/publisher/publicaciones/:id/fecha', async (c) => {
    try { await subida.cambiar(c.req.param('id'), await c.req.json()); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/publisher/publicaciones/:id/audios/carpeta', async (c) => {
    try { abrirCarpeta(await subida.carpetaAudios(c.req.param('id'))); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.put('/api/publisher/publicaciones/:id/audios/:idioma', async (c) => {
    try { subida.marcarAudio(c.req.param('id'), c.req.param('idioma'), (await c.req.json()).hecho === true); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/publisher/publicaciones/:id/reintentar', (c) => {
    try { subida.reintentar(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/publisher/publicaciones/:id', (c) => {
    try { subida.quitar(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 404); }
  });
  app.get('/api/publisher/publicaciones/:id/miniatura', (c) => { const f = subida.imagenDe(c.req.param('id')); return f ? servirArchivo(f, undefined) : c.notFound(); });

  // Tendencias: buscar canales de YouTube y guardar los de referencia.
  app.get('/api/tendencias', (c) => c.json({ idiomas: IDIOMAS_YT.map(({ codigo, nombre }) => ({ codigo, nombre })), busquedas: tendencias.historial(), guardados: tendencias.guardados(), fuentes: fuentes.fuentes(), analisis: analisis.analisis(), costeAnalisis: analisis.COSTE, estudios: estudio.estudios(), desmontados: desmontaje.desmontados() }));
  // Consultas que quedan. La de vidIQ se le pregunta (gratis); si no contesta, el resto se ve igual.
  app.get('/api/tendencias/cuotas', async (c) => c.json({ nexlev: fuentes.conectadas().some((f) => f.id === 'nexlev') ? fuentes.cuotaNexlev() : null, vidiq: await analisis.saldo().catch(() => null) }));
  app.put('/api/tendencias/plan', async (c) => {
    try { fuentes.ponerPlan(String((await c.req.json<{ plan?: string }>()).plan)); return c.json(fuentes.cuotaNexlev()); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/tendencias/analisis/:canal', async (c) => {
    const canal = tendencias.canalConocido(c.req.param('canal'));
    if (!canal) return c.json({ error: 'Ese canal ya no está en Tendencias' }, 404);
    try { return c.json(await analisis.analizar(canal)); } catch (e) { return c.json(error(e), 400); }
  });
  // NexLev y vidIQ: «conectar» lleva a su web y «vuelta» es la dirección a la que regresan.
  app.get('/api/tendencias/fuentes', (c) => c.json(fuentes.fuentes()));
  app.get('/api/tendencias/fuentes/vuelta', async (c) => {
    c.header('Cache-Control', 'no-store'); c.header('Referrer-Policy', 'no-referrer');
    try { return c.html(canales.paginaVuelta(`${await fuentes.terminar(c.req.query())} está conectado`, true)); } catch (e) { return c.html(canales.paginaVuelta(error(e).error, false), 400); }
  });
  app.get('/api/tendencias/fuentes/:id/conectar', async (c) => {
    try { return c.redirect(await fuentes.empezar(c.req.param('id'))); } catch (e) { return c.html(canales.paginaVuelta(error(e).error, false), 400); }
  });
  app.delete('/api/tendencias/fuentes/:id', (c) => {
    try { fuentes.desconectar(c.req.param('id')); return c.json(fuentes.fuentes()); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/tendencias/fuentes/:id/ia/:ia', (c) => {
    try { fuentes.ponerEnIA(c.req.param('id'), c.req.param('ia')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/tendencias/busquedas', async (c) => {
    try { return c.json(tendencias.empezar(await c.req.json())); } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/tendencias/busquedas/:id', (c) => { const b = tendencias.busqueda(c.req.param('id')); return b ? c.json(b) : c.json({ error: 'No existe la búsqueda' }, 404); });
  app.delete('/api/tendencias/busquedas/:id', (c) => {
    try { tendencias.borrarBusqueda(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/tendencias/cancelar', (c) => { cancelarTendencias(); return c.json({ ok: true }); });
  app.put('/api/tendencias/guardados/:canal', async (c) => {
    try { tendencias.guardarCanal((await c.req.json<{ busqueda?: string }>()).busqueda ?? '', c.req.param('canal')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/tendencias/guardados/:canal', (c) => { tendencias.olvidarCanal(c.req.param('canal')); return c.json({ ok: true }); });

  // Estudiar un canal (temas, fórmulas, mercado por idiomas e ideas) y desmontar un vídeo para rehacerlo con cambios.
  app.get('/api/tendencias/estudios/:canal', (c) => {
    const id = c.req.param('canal'), canal = tendencias.canalConocido(id), e = estudio.estudio(id);
    return canal || e ? c.json({ canal, estudio: e }) : c.json({ error: 'Ese canal ya no está en Tendencias' }, 404);
  });
  app.post('/api/tendencias/estudios/:canal', async (c) => {
    try { estudio.estudiar(c.req.param('canal'), await c.req.json()); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/tendencias/estudios/:canal', (c) => {
    try { estudio.borrarEstudio(c.req.param('canal')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/tendencias/videos/:id', (c) => c.json({ desmontaje: desmontaje.desmontaje(c.req.param('id')), segundos: desmontaje.duracionVista(c.req.param('id')), gemini: estadoGemini() }));
  app.post('/api/tendencias/gemini/instalar', (c) => { try { return c.json({ pasos: instalarGemini() }); } catch (e) { return c.json(error(e), 400); } });
  app.post('/api/tendencias/videos/:id', async (c) => {
    try { desmontaje.desmontar(c.req.param('id'), await c.req.json()); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/tendencias/videos/:id', (c) => {
    try { desmontaje.borrarDesmontaje(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });

  // Casting: los personajes de este PC, sus imágenes y el dibujo que hace la IA.
  const cs = '/api/casting/:id';
  const conPersonaje = (hacer: (id: string, c: Context) => unknown): Handler => async (c) => {
    try { const id = c.req.param('id')!; await hacer(id, c); return c.json(dibujante.detalle(id)); } catch (e) { return c.json(error(e), 400); }
  };
  app.get('/api/casting', (c) => c.json(dibujante.todos()));
  app.post('/api/casting', async (c) => { try { return c.json(dibujante.detalle(casting.crear(await c.req.json()).id)); } catch (e) { return c.json(error(e), 400); } });
  app.post('/api/casting/cancelar', (c) => { dibujante.cancelar(); return c.json({ ok: true }); });
  app.get(cs, (c) => { try { return c.json(dibujante.detalle(c.req.param('id'))); } catch (e) { return c.json(error(e), 404); } });
  app.put(cs, conPersonaje(async (id, c) => casting.guardar(id, await c.req.json())));
  app.delete(cs, (c) => { try { dibujante.borrar(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); } });
  app.post(`${cs}/entender`, conPersonaje(async (id, c) => dibujante.entender(id, await c.req.json())));
  app.post(`${cs}/dibujar`, conPersonaje(async (id, c) => dibujante.dibujar(id, await c.req.json())));
  app.post(`${cs}/volver`, conPersonaje((id) => dibujante.volver(id)));
  app.get(`${cs}/dibujo/:vista`, (c) => {
    try { return new Response(dibujante.svg(c.req.param('id'), c.req.param('vista'), c.req.query('c')), { headers: { 'content-type': 'image/svg+xml', 'content-security-policy': SIN_CODIGO, 'cache-control': 'private, max-age=86400' } }); } catch (e) { return c.json(error(e), 404); }
  });
  app.post(`${cs}/imagenes`, conPersonaje(async (id, c) => { dibujante.parado(id); if (!c.req.raw.body) throw new Error('No ha llegado la imagen'); await casting.subir(id, decodeURIComponent(c.req.header('x-nombre') ?? ''), c.req.raw.body); }));
  app.delete(`${cs}/imagenes/:cual`, conPersonaje((id, c) => { dibujante.parado(id); casting.quitar(id, c.req.param('cual')!); }));
  app.get(`${cs}/imagenes/:cual`, (c) => { try { return servirArchivo(casting.vista(c.req.param('id'), c.req.param('cual')), undefined); } catch (e) { return c.json(error(e), 404); } });
  // Las láminas que devuelve Flow: se recortan y cada pose queda con su nombre.
  app.post(`${cs}/laminas/:lamina`, async (c) => {
    try {
      const id = c.req.param('id'); dibujante.parado(id);
      if (!c.req.raw.body) throw new Error('No ha llegado la imagen');
      const recorte = await casting.subirLamina(id, c.req.param('lamina'), c.req.query('casilla'), decodeURIComponent(c.req.header('x-nombre') ?? ''), c.req.raw.body);
      return c.json({ ...dibujante.detalle(id), recorte });
    } catch (e) { return c.json(error(e), 400); }
  });
  app.delete(`${cs}/poses/:cual`, conPersonaje((id, c) => { dibujante.parado(id); casting.quitarPose(id, c.req.param('cual')!); }));
  app.get(`${cs}/poses/:cual`, (c) => { try { return servirArchivo(casting.pose(c.req.param('id'), c.req.param('cual')), undefined); } catch (e) { return c.json(error(e), 404); } });

  // Productos digitales: fichas, material, índice y versiones.
  const pr = '/api/productos/:id';
  const detalle = (id: string) => ({ ...indice.detalle(id), escritura: escribir.estado(id), imagenes: imagenes.estado(id), revision: revision.estado(id) });
  /** Hace algo con un producto y devuelve cómo queda entero. */
  const conProducto = (hacer: (id: string, c: Context) => unknown): Handler => async (c) => {
    try { const id = c.req.param('id')!; await hacer(id, c); return c.json(detalle(id)); } catch (e) { return c.json(error(e), 400); }
  };
  app.get('/api/productos', (c) => c.json(productos.productos()));
  app.post('/api/productos', async (c) => { try { return c.json(productos.crear(await c.req.json())); } catch (e) { return c.json(error(e), 400); } });
  app.get('/api/productos/ideas', (c) => c.json(indice.ideas()));
  app.post('/api/productos/ideas', async (c) => { try { indice.pedirIdeas(await c.req.json()); return c.json(indice.ideas()); } catch (e) { return c.json(error(e), 400); } });
  app.post('/api/productos/typst', (c) => { typst.instalar(); return c.json(typst.estado()); });
  app.get('/api/productos/typst', (c) => c.json(typst.estado()));
  // Las plantillas: las de Umbra, las que añade la persona desde el catálogo de Typst y lo que esté haciendo la IA con ellas.
  const pl = '/api/productos/plantillas', plantillas = () => ({ ...catalogo(), tarea: adaptar.tarea() });
  const conPlantillas = (hacer: (c: Context) => unknown): Handler => async (c) => { try { await hacer(c); return c.json(plantillas()); } catch (e) { return c.json(error(e), 400); } };
  app.get(pl, (c) => c.json(plantillas()));
  app.post(pl, conPlantillas(async (c) => adaptar.adaptar(await c.req.json())));
  app.get(`${pl}/catalogo`, async (c) => { try { return c.json(await adaptar.mas()); } catch (e) { return c.json(error(e), 400); } });
  app.delete(`${pl}/tarea`, conPlantillas(() => adaptar.olvidar()));
  app.post(`${pl}/:cual/cambio`, conPlantillas(async (c) => adaptar.cambiar(c.req.param('cual')!, await c.req.json())));
  app.post(`${pl}/:cual/volver`, conPlantillas((c) => adaptar.volver(c.req.param('cual')!)));
  app.delete(`${pl}/:cual`, conPlantillas((c) => adaptar.quitar(c.req.param('cual')!, c.req.query('libro') ?? null)));
  app.get(`${pl}/:cual/muestra`, (c) => { try { return servirArchivo(adaptar.muestra(c.req.param('cual')), undefined); } catch (e) { return c.json(error(e), 404); } });
  app.post('/api/productos/cancelar', (c) => { indice.cancelar(); return c.json({ ok: true }); });
  app.get(pr, (c) => { try { return c.json(detalle(c.req.param('id'))); } catch (e) { return c.json(error(e), 404); } });
  app.put(pr, async (c) => { try { return c.json(productos.guardar(c.req.param('id'), await c.req.json())); } catch (e) { return c.json(error(e), 400); } });
  app.delete(pr, (c) => { try { indice.borrar(c.req.param('id')); imagenes.borrar(c.req.param('id')); revision.borrar(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); } });
  app.post(`${pr}/duplicar`, (c) => { try { return c.json(indice.duplicar(c.req.param('id'))); } catch (e) { return c.json(error(e), 400); } });
  app.put(`${pr}/archivado`, async (c) => {
    try { return c.json(productos.archivar(c.req.param('id'), (await c.req.json<{ archivado?: unknown }>()).archivado === true)); } catch (e) { return c.json(error(e), 400); }
  });
  app.post(`${pr}/versiones`, conProducto(async (id, c) => productos.guardarVersion(id, (await c.req.json<{ nota?: unknown }>()).nota)));
  app.post(`${pr}/versiones/:numero/recuperar`, conProducto((id, c) => indice.recuperar(id, Number(c.req.param('numero')))));
  app.post(`${pr}/indice`, conProducto(async (id, c) => indice.proponer(id, await c.req.json())));
  app.post(`${pr}/material`, conProducto((id, c) => {
    if (!c.req.raw.body) throw new Error('Falta el archivo');
    return materiales.subir(id, decodeURIComponent(c.req.header('x-nombre') ?? ''), c.req.raw.body);
  }));
  app.post(`${pr}/material/nota`, conProducto(async (id, c) => materiales.anadirNota(id, await c.req.json())));
  app.post(`${pr}/material/video`, conProducto(async (id, c) => materiales.anadirVideo(id, (await c.req.json<{ enlace?: unknown }>()).enlace)));
  app.delete(`${pr}/material/:cual`, conProducto((id, c) => materiales.quitar(id, c.req.param('cual')!)));
  // La IA escribe los capítulos: la muestra, el resto, los cambios y el visto bueno final.
  for (const [que, hacer] of [['muestra', escribir.muestra], ['seguir', escribir.seguir], ['cambio', escribir.cambiar], ['terminar', escribir.terminar]] as [string, (id: string, q: any) => void][]) app.post(`${pr}/escritura/${que}`, conProducto(async (id, c) => hacer(id, await c.req.json())));
  // Las imágenes: la lista que propone la IA, los dibujos y las fotos gratis. Lo elegido pasa al material y de ahí al libro.
  app.get(`${pr}/imagenes`, (c) => { try { return c.json(imagenes.estado(c.req.param('id'))); } catch (e) { return c.json(error(e), 404); } });
  const conMaterial = (hacer: (id: string, c: Context) => Promise<string>): Handler => async (c) => { try { return c.json({ material: await hacer(c.req.param('id')!, c) }); } catch (e) { return c.json(error(e), 400); } };
  app.post(`${pr}/imagenes/proponer`, conProducto(async (id, c) => imagenes.proponer(id, await c.req.json())));
  app.put(`${pr}/imagenes/aspecto`, conProducto(async (id, c) => imagenes.aspecto(id, (await c.req.json<{ aspecto?: unknown }>()).aspecto)));
  app.post(`${pr}/imagenes/dibujo`, conProducto(async (id, c) => imagenes.dibujar(id, await c.req.json())));
  app.delete(`${pr}/imagenes/dibujo`, conProducto((id) => imagenes.descartarBoceto(id)));
  app.get(`${pr}/imagenes/dibujo.png`, async (c) => { try { return servirArchivo(await imagenes.pngBoceto(c.req.param('id')), undefined); } catch (e) { return c.json(error(e), 404); } });
  app.post(`${pr}/imagenes/dibujo/usar`, conMaterial((id) => imagenes.aceptarBoceto(id)));
  app.post(`${pr}/imagenes/foto`, conMaterial(async (id, c) => imagenes.usarFoto(id, await c.req.json())));
  app.post(`${pr}/imagenes/subida`, conMaterial(async (id, c) => { if (!c.req.raw.body) throw new Error('Falta el archivo'); return (await materiales.subir(id, decodeURIComponent(c.req.header('x-nombre') ?? ''), c.req.raw.body, c.req.header('x-origen') === 'flow' ? { origen: 'flow' } : {})).id; }));
  app.post(`${pr}/imagenes/:cual/poner`, conProducto(async (id, c) => imagenes.poner(id, c.req.param('cual')!, await c.req.json())));
  app.delete(`${pr}/imagenes/:cual`, conProducto((id, c) => imagenes.quitar(id, c.req.param('cual')!)));
  app.post('/api/productos/fotos/buscar', async (c) => { try { return c.json(await fotos.buscar(await c.req.json())); } catch (e) { return c.json(error(e), 400); } });
  app.put('/api/productos/fotos/pexels', async (c) => { try { await fotos.guardarClave((await c.req.json<{ clave?: unknown }>()).clave); return c.json({ hayPexels: true }); } catch (e) { return c.json(error(e), 400); } });
  app.delete('/api/productos/fotos/pexels', (c) => { fotos.quitarClave(); return c.json({ hayPexels: false }); });
  // El editor: el texto del libro, la página real y los cambios con IA de un solo bloque.
  const conLibro = (hacer: (id: string, c: Context) => unknown): Handler => async (c) => {
    try {
      const id = c.req.param('id')!; await hacer(id, c);
      return c.json({ ...productos.libro(id), v: materiales.versionDe(id), imagenes: materiales.materiales(id).filter((m) => m.tipo === 'imagen').map((m) => ({ id: m.id, nombre: m.nombre, dibujo: !!m.dibujo })), versiones: productos.versiones(id), propuesta: parrafo.propuesta(id), escribiendo: escribir.escribiendo(id), typst: typst.estado() });
    } catch (e) { return c.json(error(e), 400); }
  };
  app.get(`${pr}/libro`, conLibro(() => {}));
  app.post(`${pr}/libro/capitulos`, conLibro((id) => productos.anadirCapitulo(id)));
  app.put(`${pr}/libro/capitulos/:cual`, async (c) => { try { return c.json(productos.guardarCapitulo(c.req.param('id'), c.req.param('cual'), await c.req.json())); } catch (e) { return c.json(error(e), 400); } });
  app.post(`${pr}/libro/versiones`, conLibro(async (id, c) => productos.guardarVersion(id, (await c.req.json<{ nota?: unknown }>()).nota)));
  app.post(`${pr}/libro/versiones/:numero/recuperar`, conLibro((id, c) => indice.recuperar(id, Number(c.req.param('numero')))));
  app.post(`${pr}/libro/propuesta`, conLibro(async (id, c) => parrafo.pedir(id, await c.req.json())));
  app.delete(`${pr}/libro/propuesta`, conLibro((id) => parrafo.descartar(id)));
  // La revisión: la de Umbra, la lectura de la IA y cada arreglo que propone.
  app.post(`${pr}/revision`, conProducto((id) => exportar.revisar(id)));
  app.post(`${pr}/revision/leer`, conProducto(async (id, c) => revision.leer(id, await c.req.json())));
  app.post(`${pr}/revision/:cual`, conProducto(async (id, c) => revision.decidir(id, c.req.param('cual')!, await c.req.json())));
  // Diseño y descarga: el libro se prepara y después se baja con su nombre.
  app.put(`${pr}/libro/diseno`, conLibro(async (id, c) => productos.guardarDiseno(id, await c.req.json())));
  app.post(`${pr}/exportar/:que`, async (c) => { try { return c.json(await exportar.exportar(c.req.param('id'), c.req.param('que'))); } catch (e) { return c.json(error(e), 400); } });
  app.get(`${pr}/descarga/:huella/:que`, (c) => {
    try {
      const { ruta, nombre } = exportar.descarga(c.req.param('id'), c.req.param('huella'), c.req.param('que')), r = servirArchivo(ruta, undefined);
      r.headers.set('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(nombre).replace(/['()*]/g, (x) => `%${x.charCodeAt(0).toString(16)}`)}`);
      return r;
    } catch (e) { return c.json(error(e), 404); }
  });
  app.get(`${pr}/vista`, async (c) => { try { return c.json(await pagina.vista(c.req.param('id'))); } catch (e) { return c.json(error(e), 400); } });
  app.get(`${pr}/vista/:huella/:n`, async (c) => { try { return servirArchivo(await pagina.pagina(c.req.param('id'), c.req.param('huella'), Number(c.req.param('n'))), undefined); } catch (e) { return c.json(error(e), 404); } });
  // La copia ligera de una imagen, o el texto que se sacó del resto: así se comprueba qué va a leer la IA.
  app.get(`${pr}/material/:cual`, async (c) => {
    try {
      const id = c.req.param('id'), m = materiales.material(id, c.req.param('cual'));
      return servirArchivo(m.tipo === 'imagen' ? await materiales.vistaDe(id, m) : materiales.rutaTexto(id, m), undefined);
    } catch (e) { return c.json(error(e), 404); }
  });

  // Motores de IA: cuál usa este equipo y su sesión. Umbra solo pregunta a cada programa si hay sesión; nunca lee credenciales.
  app.get('/api/motores', async (c) => c.json({ primera: primeraElegida(), motores: await Promise.all(ordenMotores().map(fichaMotor)) }));
  app.put('/api/motores', async (c) => {
    try { elegirPrimera((await c.req.json<{ primera: string | null }>()).primera); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/motores/:id', async (c) => {
    try { const id = c.req.param('id'); return c.json(await fichaMotor(id === 'activo' ? await motorActivo() : motorDe(id))); } catch (e) { return c.json(error(e), 404); }
  });
  app.post('/api/motores/:id/login', (c) => {
    try { iniciarSesion(motorDe(c.req.param('id'))); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/motores/:id/instalar', (c) => {
    try { instalarMotor(motorDe(c.req.param('id'))); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.put('/api/motores/gemini/clave', async (c) => {
    try { await guardarClaveGemini((await c.req.json<{ clave?: string }>()).clave ?? ''); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/motores/gemini/clave', (c) => { ponerClave('gemini'); return c.json({ ok: true }); });

  // Conexión con la web de Umbra.
  app.get('/api/nube', (c) => c.json(nube.estadoNube()));
  app.put('/api/nube', async (c) => {
    try { await nube.conectar((await c.req.json<{ codigo?: string }>()).codigo ?? ''); return c.json(nube.estadoNube()); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/nube', (c) => { nube.desconectar(); return c.json(nube.estadoNube()); });

  // Personas de la web, solo en el PC de su dueño. Son datos de otros: tampoco se dan a una dirección que apunte a este equipo.
  app.get('/api/nube/personas', async (c) => {
    try { return c.json(await nube.comoDueno().personas()); } catch (e) { return c.json(error(e), 502); }
  });
  app.put('/api/nube/personas/:correo', async (c) => {
    try { await nube.comoDueno().contestar(c.req.param('correo'), (await c.req.json<{ estado?: string }>()).estado); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });

  // Voces clonadas.
  app.get('/api/clones', (c) => c.json({ clones: clones.clones(), clonacion: { instalada: instalado(), comando: INSTALAR } }));
  app.post('/api/clones/grabacion', async (c) => {
    try {
      if (!c.req.raw.body) throw new Error('Falta la grabación');
      return c.json(await clones.grabar(c.req.raw.body));
    } catch (e) { return c.json(error(e), 400); }
  });
  app.put('/api/clones/:id', async (c) => {
    try { return c.json(clones.guardar(c.req.param('id'), await c.req.json())); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/clones/:id', (c) => {
    try { clones.borrar(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/clones/:id/decir', async (c) => {
    try {
      const b = await c.req.json<{ texto: string; idioma: string }>();
      if (!IDIOMAS.some((i) => i.codigo === b.idioma)) throw new Error(`Idioma no disponible: ${b.idioma}`);
      return c.json(await clones.decir(c.req.param('id'), b.texto, b.idioma));
    } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/clones/:id/audio/:archivo', (c) => {
    const f = clones.esClon(c.req.param('id')) && clones.audioDe(c.req.param('id'), c.req.param('archivo'));
    return f ? servirArchivo(f, c.req.header('range'), c.req.query('descargar') === '1') : c.json({ error: 'No existe el audio' }, 404);
  });

  // Biblioteca de sonidos (Freesound CC0 + archivos a mano). La clave nunca sale del servidor.
  app.get('/api/sonidos', async (c) => c.json(await sonidos.resumenBiblioteca()));
  app.put('/api/sonidos/clave', async (c) => {
    try { await sonidos.guardarClave((await c.req.json<{ clave: string }>()).clave ?? ''); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/sonidos/clave', (c) => { sonidos.borrarClave(); return c.json({ ok: true }); });
  app.post('/api/sonidos/descargar', async (c) => {
    try {
      const b = await c.req.json<{ porCategoria?: number; categorias?: string[] }>().catch(() => ({} as { porCategoria?: number; categorias?: string[] }));
      return c.json(sonidos.descargar(b.porCategoria ?? 8, b.categorias));
    } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/sonidos/cancelar', (c) => { sonidos.cancelarDescarga(); return c.json({ ok: true }); });

  app.get('/api/estilos', (c) => c.json(cargarEstilos().map(({ dir, ...e }) => ({ ...e, fases: Object.entries(e.fases).map(([id, f]) => ({ id, titulo: f.titulo ?? id, modelo: f.modelo, pausa: f.pausa !== false })) }))));
  app.get('/api/grupos', (c) => c.json(cargarGrupos()));
  app.get('/api/grupos/:id/miniatura', (c) => {
    const g = cargarGrupos().find((x) => x.id === c.req.param('id'));
    const f = g?.miniatura && path.join(ESTILOS_DIR, g.miniatura);
    return f && fs.existsSync(f) ? servirArchivo(f, undefined) : c.notFound();
  });
  app.get('/api/estilos/:id/miniatura', (c) => {
    const e = estilo(c.req.param('id'));
    const f = e?.miniatura && path.join(e.dir, e.miniatura);
    return f && fs.existsSync(f) ? servirArchivo(f, undefined) : c.notFound();
  });

  app.get('/api/proyectos', (c) => c.json(motor.proyectos().map((p) => ({ ...p, fases: motor.fases(p.id).map((f) => ({ nombre: f.nombre, estado: f.estado })) }))));
  app.post('/api/proyectos', async (c) => {
    try {
      const b = await c.req.json<{ estilo: string; titulo?: string; origen?: string; plan?: string; subida?: boolean; opciones?: Partial<OpcionesEntrega> }>();
      return c.json(motor.crearProyecto(b));
    } catch (e) { return c.json(error(e), 400); }
  });
  app.put('/api/proyectos/:id/archivo', async (c) => {
    try {
      if (!c.req.raw.body) throw new Error('Falta el archivo');
      await motor.recibirSubida(c.req.param('id'), decodeURIComponent(c.req.header('x-nombre') ?? 'video.mp4'), c.req.raw.body);
      return c.json({ ok: true });
    } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/proyectos/:id/transcripcion', async (c) => {
    try { motor.pegarTranscripcion(c.req.param('id'), (await c.req.json<{ texto?: unknown }>()).texto); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.put('/api/proyectos/:id/medio', async (c) => {
    try {
      if (!c.req.raw.body) throw new Error('Falta el archivo');
      return c.json(await motor.cambiarMedio(c.req.param('id'), decodeURIComponent(c.req.header('x-nombre') ?? ''), c.req.raw.body));
    } catch (e) { return c.json(error(e), 400); }
  });
  // Imágenes que el usuario genera fuera: PUT sube una; POST vuelve a dar por buena la que ya estaba.
  app.put('/api/proyectos/:id/fases/:fase/imagenes/:imagen', async (c) => {
    try {
      if (!c.req.raw.body) throw new Error('Falta el archivo');
      return c.json(await motor.subirImagen(c.req.param('id'), c.req.param('fase'), c.req.param('imagen'), { nombre: decodeURIComponent(c.req.header('x-nombre') ?? ''), cuerpo: c.req.raw.body }));
    } catch (e) { return c.json(error(e), 400); }
  });
  app.post('/api/proyectos/:id/fases/:fase/imagenes/:imagen', async (c) => {
    try { return c.json(await motor.subirImagen(c.req.param('id'), c.req.param('fase'), c.req.param('imagen'))); } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/proyectos/:id/tamano', async (c) => {
    try { return c.json(await tamanoProyecto(c.req.param('id'))); } catch (e) { return c.json(error(e), 400); }
  });
  app.delete('/api/proyectos/:id', async (c) => {
    try { return c.json({ ok: true, ...(await borrarProyecto(c.req.param('id'))) }); } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/proyectos/:id', (c) => {
    const d = detalleProyecto(c.req.param('id'));
    return d ? c.json(d) : c.json({ error: 'No existe el proyecto' }, 404);
  });
  for (const [ruta, accion] of [['aprobar', motor.aprobar], ['reintentar', motor.reintentar], ['cancelar', motor.cancelar], ['repetir', motor.repetirLocal]] as const) {
    app.post(`/api/proyectos/:id/${ruta}`, (c) => {
      try { accion(c.req.param('id')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
    });
  }
  app.post('/api/proyectos/:id/cambios', async (c) => {
    try { motor.pedirCambios(c.req.param('id'), (await c.req.json<{ texto: string }>()).texto ?? ''); return c.json({ ok: true }); }
    catch (e) { return c.json(error(e), 400); }
  });
  // Una de las soluciones que se ofrecen con el error de la fase.
  app.post('/api/proyectos/:id/solucion', async (c) => {
    try { motor.solucionar(c.req.param('id'), await c.req.json<{ que: Que; voz?: string; texto?: string }>()); return c.json({ ok: true }); }
    catch (e) { return c.json(error(e), 400); }
  });
  app.put('/api/proyectos/:id/opciones', async (c) => {
    try { return c.json(motor.cambiarOpciones(c.req.param('id'), await c.req.json<Partial<OpcionesEntrega>>())); }
    catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/proyectos/:id/archivo', (c) => {
    const p = motor.proyecto(c.req.param('id'));
    const ruta = p && motor.rutaSegura(p, c.req.query('ruta') ?? '');
    return ruta ? servirArchivo(ruta, c.req.header('range'), c.req.query('descargar') === '1') : c.json({ error: 'No existe el archivo' }, 404);
  });
  // Editor del vídeo de prueba.
  const ed = '/api/proyectos/:id/edicion';
  app.get(ed, (c) => { try { return c.json(edicion.leer(c.req.param('id'))); } catch (e) { return c.json(error(e), 404); } });
  app.put(ed, async (c) => { try { return c.json(edicion.guardar(c.req.param('id'), await c.req.json())); } catch (e) { return c.json(error(e), 400); } });
  for (const [ruta, accion] of [
    ['actualizar', edicion.actualizar], ['reabrir', motor.reabrirPrueba], ['montar', edicion.montar], ['notas', edicion.anotar], ['aplicar', edicion.aplicar], ['antes', edicion.volverAntes], ['fuera', edicion.aceptarFuera], ['decir', edicion.decir],
  ] as [string, (id: string, x: any) => unknown][]) {
    app.post(`${ed}/${ruta}`, async (c) => { try { return c.json(accion(c.req.param('id')!, await c.req.json().catch(() => ({}))) ?? { ok: true }); } catch (e) { return c.json(error(e), 400); } });
  }
  app.post(`${ed}/notas/:nota/:que`, (c) => { try { return c.json(edicion.resolver(c.req.param('id'), c.req.param('nota'), c.req.param('que') === 'volver' ? 'volver' : 'aceptar')); } catch (e) { return c.json(error(e), 400); } });
  app.delete(`${ed}/notas/:nota`, (c) => { try { edicion.borrarNota(c.req.param('id'), c.req.param('nota')); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); } });
  app.get(`${ed}/capa/:formato`, async (c) => { try { return c.html(await edicion.paginaDeCapa(c.req.param('id'), c.req.param('formato'))); } catch (e) { return c.json(error(e), 400); } });
  app.get(`${ed}/web/*`, (c) => { const f = edicion.archivoWeb(c.req.param('id'), decodeURIComponent(c.req.path.split('/edicion/web/')[1] ?? '')); return f ? servirArchivo(f, undefined) : c.notFound(); });
  app.get(`${ed}/sonidos`, (c) => c.json(edicion.sonidos(c.req.param('id'))));
  app.get(`${ed}/sonido`, (c) => { const f = edicion.archivoSonido(c.req.param('id'), c.req.query('id') ?? ''); return f ? servirArchivo(f, c.req.header('range')) : c.json({ error: 'No existe el sonido' }, 404); });
  for (const [ruta, subir] of [['sonidos', edicion.subirSonido], ['imagenes', edicion.subirImagen]] as const) {
    app.put(`${ed}/${ruta}`, async (c) => {
      try {
        if (!c.req.raw.body) throw new Error('Falta el archivo');
        return c.json(await subir(c.req.param('id'), decodeURIComponent(c.req.header('x-nombre') ?? ''), c.req.raw.body));
      } catch (e) { return c.json(error(e), 400); }
    });
  }
  app.get('/api/proyectos/:id/eventos', (c) => {
    const id = c.req.param('id');
    return streamSSE(c, async (s) => {
      const cola: Evento[] = [];
      let despertar: (() => void) | null = null;
      const oir = (ev: Evento) => { cola.push(ev); despertar?.(); };
      bus.on(`p:${id}`, oir);
      s.onAbort(() => { bus.off(`p:${id}`, oir); despertar?.(); });
      while (!s.aborted) {
        while (cola.length) await s.writeSSE({ data: JSON.stringify(cola.shift()), event: 'evento' });
        await Promise.race([new Promise<void>((r) => (despertar = r)), new Promise((r) => setTimeout(r, 15000))]);
        despertar = null;
        if (!cola.length && !s.aborted) await s.writeSSE({ data: '', event: 'latido' });
      }
    });
  });

  // Medidas: cuánto tarda y qué gasta cada paso, y una estimación para el siguiente vídeo.
  app.get('/api/medidas', (c) => c.json({ videos: medidas.videos() }));
  app.get('/api/medidas/estimar', (c) => {
    const d = Number(c.req.query('duracion')), e = c.req.query('estilo') ?? '';
    return d > 0 && d <= 36000 && e ? c.json(medidas.estimar(e, d)) : c.json({ error: 'Faltan el estilo o la duración en segundos' }, 400);
  });
  app.get('/api/medidas/:id', (c) => c.json({ pasos: medidas.deVideo(c.req.param('id')) }));

  // Oficina: quién hace qué. Solo se mira; aprobar sigue estando en la página de cada proyecto.
  // Lo único que se cambia aquí es cómo se llama cada agente.
  app.get('/api/oficina', (c) => c.json({ hay: true }));
  app.post('/api/oficina/nombre', async (c) => {
    const b = await c.req.json<{ id?: unknown; nombre?: unknown } | null>().catch(() => null);
    try { llamar(b?.id, b?.nombre); oficina.avisar(); return c.json({ ok: true }); } catch (e) { return c.json(error(e), 400); }
  });
  app.get('/api/oficina/foto', (c) => c.json(oficina.foto()));
  app.get('/api/oficina/esperan', (c) => c.json(oficina.esperan()));
  app.get('/api/oficina/directo', (c) => streamSSE(c, async (s) => {
    let nueva: string | null = null, despertar: (() => void) | null = null;
    const dejar = oficina.seguir((t) => { nueva = t; despertar?.(); });
    s.onAbort(() => { dejar(); despertar?.(); });
    try {
      while (!s.aborted) {
        if (nueva !== null) { const data = nueva; nueva = null; await s.writeSSE({ data }); continue; }
        let t: NodeJS.Timeout | undefined;
        await Promise.race([new Promise<void>((r) => (despertar = r)), new Promise<void>((r) => { t = setTimeout(r, 15_000); })]);
        clearTimeout(t); despertar = null;
        if (nueva === null && !s.aborted) await s.writeSSE({ data: '', event: 'latido' });
      }
    } finally { dejar(); }
  }));

  // Dora, la limpieza, en todas las Umbra. Se manda el nombre de la propuesta, nunca una ruta.
  app.get('/api/dora/estado', (c) => c.json(dora.estado()));
  const conDora = (f: (id?: string) => Promise<unknown>): Handler => async (c) => {
    try { await f((await c.req.json<{ id?: string }>().catch(() => ({} as { id?: string }))).id); return c.json(dora.estado()); } catch (e) { return c.json(error(e), 409); }
  };
  app.post('/api/dora/ronda', conDora(() => dora.ronda()));
  app.post('/api/dora/quitar', conDora((id) => dora.quitar(String(id))));
  app.post('/api/dora/devolver', conDora((id) => dora.devolver(String(id))));
  app.post('/api/dora/vaciar', conDora((id) => dora.vaciar(id === undefined ? undefined : String(id))));

  // Interfaz web compilada (SPA)
  app.get('*', (c) => {
    const rel = decodeURIComponent(new URL(c.req.url).pathname).replace(/^\/+/, '');
    let f = path.join(WEB_DIST, rel);
    if (!f.startsWith(WEB_DIST) || !rel || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(WEB_DIST, 'index.html');
    if (!fs.existsSync(f)) return c.text('Falta compilar la interfaz: npm run build', 500);
    return new Response(fs.readFileSync(f), { headers: { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' } });
  });

  return app;
}
