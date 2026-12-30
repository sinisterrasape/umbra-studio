// Lee la base de datos de Umbra en modo de solo lectura y la convierte en «quién hace qué». Nunca escribe.
import path from 'node:path';
import Database from 'better-sqlite3';

export const EQUIPO = [
  { id: 'director', nombre: 'Bruno', oficio: 'Director', hace: 'Reparte cada proyecto a quien le toca. Hoy es un programa, no una IA: no gasta suscripción.', ia: false },
  { id: 'investigador', nombre: 'Leo', oficio: 'Investigador', hace: 'Analiza vídeos de referencia y busca canales e ideas en Tendencias.', ia: true },
  { id: 'guionista', nombre: 'Vera', oficio: 'Guionista', hace: 'Escribe el guion y comprueba los datos.', ia: true },
  { id: 'animador', nombre: 'Nico', oficio: 'Animador', hace: 'Prepara las escenas y revisa la prueba en baja calidad.', ia: true },
  { id: 'editor', nombre: 'Marta', oficio: 'Editora', hace: 'Prepara la entrega: títulos, textos, subtítulos y vídeo final.', ia: true },
  { id: 'autor', nombre: 'Teo', oficio: 'Autor', hace: 'Propone ideas, índices y textos para los libros de Productos.', ia: true },
  { id: 'revisor', nombre: 'Inés', oficio: 'Revisora', hace: 'Revisará guion y fotogramas antes de enseñártelos. Todavía no existe en Umbra.', ia: true, falta: true },
];
const DE_FASE = { entrada: 'director', analisis: 'investigador', guion: 'guionista', prueba: 'animador', preparar: 'editor', entrega: 'editor' };
export const agenteDeFase = (f) => DE_FASE[f] ?? 'director';

const FASES = { entrada: 'la entrada', analisis: 'el análisis', guion: 'el guion', prueba: 'la prueba', preparar: 'la preparación', entrega: 'la entrega' };
const nombreFase = (f) => FASES[f] ?? f;
const corto = (t, n = 150) => { const s = String(t ?? '').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const json = (t) => { try { return JSON.parse(t); } catch { return {}; } };

/** Una herramienta de la IA, en palabras normales. */
export function accionDe(nombre, detalle) {
  const archivo = path.win32.basename(String(detalle ?? '').split('\n')[0]);
  if (/^(Read|read_file)$/i.test(nombre)) return { accion: 'lee', texto: `Lee ${corto(archivo, 60)}` };
  if (/^(Write|Edit|MultiEdit|write_file|replace)$/i.test(nombre)) return { accion: 'escribe', texto: `Escribe ${corto(archivo, 60)}` };
  if (/^(Grep|Glob)$/i.test(nombre)) return { accion: 'lee', texto: 'Busca en los archivos' };
  if (/^Web|search/i.test(nombre)) return { accion: 'busca', texto: `Busca en internet: ${corto(detalle, 70)}` };
  if (/^(Bash|PowerShell|shell|run_shell_command)$/i.test(nombre)) return { accion: 'consola', texto: 'Ejecuta una orden' };
  if (/^(Agent|Task)$/i.test(nombre)) return { accion: 'ayuda', texto: 'Pide ayuda a otra IA' };
  return { accion: 'escribe', texto: `Usa ${corto(nombre, 40)}` };
}

/** Estado de una fase → lo que le pasa al personaje. null = nada en marcha. */
export function estadoDe(f) {
  if (f.estado === 'en_curso') return f.nombre === 'entrada' || String(f.etapa ?? '').startsWith('local') ? 'maquina' : 'trabaja';
  if (f.estado === 'esperando') return 'espera';
  if (['error', 'limite', 'sin_sesion', 'interrumpida'].includes(f.estado)) return 'problema';
  return null;
}

function actividadDe(e) {
  const d = json(e.datos), base = { id: e.id, hora: e.ts, agente: agenteDeFase(e.fase), proyecto: e.titulo, proyectoId: e.proyecto_id };
  if (e.tipo === 'claude') {
    if (d.tipo === 'herramienta') return { ...base, tipo: 'accion', texto: accionDe(d.nombre, d.detalle).texto };
    if (d.tipo === 'texto') return { ...base, tipo: 'dice', texto: corto(d.texto) };
    if (d.tipo === 'inicio') return { ...base, tipo: 'accion', texto: `Empieza con ${d.ia ?? 'la IA'}` };
    return { ...base, tipo: 'aviso', texto: corto(d.texto) };
  }
  if (e.tipo === 'fase') {
    const s = estadoDe({ ...d, nombre: e.fase });
    if (s === 'espera') return { ...base, tipo: 'espera', texto: `Te espera en ${nombreFase(e.fase)}` };
    if (s === 'problema') return { ...base, tipo: 'problema', texto: corto(d.mensaje) };
    if (d.estado === 'hecha') return { ...base, tipo: 'hecho', texto: `Termina ${nombreFase(e.fase)}` };
    return null;
  }
  if (e.tipo === 'trabajo') return d.estado === 'cola' ? null : { ...base, agente: null, tipo: d.estado === 'ok' ? 'maquina' : 'problema', texto: d.estado === 'ok' ? 'Un programa ha terminado su trabajo' : 'Un programa ha fallado o se ha cancelado' };
  if (e.tipo === 'resultado') return d.ok ? { ...base, tipo: 'hecho', texto: `Acaba su encargo${d.duracionMs ? ` en ${Math.max(1, Math.round(d.duracionMs / 60000))} min` : ''}` } : null;
  if (e.tipo === 'usuario') return { ...base, agente: 'tu', tipo: 'tu', texto: corto(d.texto) };
  if (e.tipo === 'terminado') return { ...base, tipo: 'hecho', texto: 'Proyecto terminado' };
  if (e.tipo === 'aviso') return { ...base, tipo: 'aviso', texto: corto(d.texto) };
  return null;
}

/** Foto completa de lo que pasa ahora. Abre, lee y cierra: así nunca retiene los archivos de Umbra. */
export function leer(archivo, ahora = Date.now()) {
  const db = new Database(archivo, { readonly: true, fileMustExist: true, timeout: 800 });
  try {
    db.pragma('query_only = ON');
    const hay = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all());
    const encargos = [], esperan = [];

    const activas = db.prepare(`SELECT f.proyecto_id, f.nombre, f.estado, f.etapa, f.mensaje, f.actualizado, p.titulo, p.estilo
      FROM fases f JOIN proyectos p ON p.id = f.proyecto_id
      WHERE f.estado NOT IN ('pendiente', 'hecha') ORDER BY f.actualizado DESC`).all();
    const ultima = db.prepare("SELECT datos, ts FROM eventos WHERE proyecto_id = ? AND fase = ? AND tipo = 'claude' AND ts >= ? ORDER BY id DESC LIMIT 12");
    const inicio = db.prepare("SELECT MIN(ts) FROM (SELECT ts FROM eventos WHERE proyecto_id = ? AND fase = ? AND tipo = 'fase' ORDER BY id DESC LIMIT 3)").pluck();
    for (const f of activas) {
      const estado = estadoDe(f);
      if (!estado) continue;
      const e = { agente: agenteDeFase(f.nombre), estado, proyecto: f.titulo, proyectoId: f.proyecto_id, enlace: `#/p/${f.proyecto_id}`, fase: nombreFase(f.nombre), desde: f.actualizado, accion: null, texto: '' };
      if (estado === 'trabaja') {
        e.texto = `Trabaja en ${e.fase}`;
        for (const x of ultima.all(f.proyecto_id, f.nombre, f.actualizado)) {
          const d = json(x.datos);
          if (d.tipo === 'herramienta') { Object.assign(e, accionDe(d.nombre, d.detalle), { novedad: x.ts }); break; }
          e.novedad ??= x.ts;
        }
      } else if (estado === 'maquina') e.texto = f.nombre === 'entrada' ? 'Recibe el proyecto' : 'Espera a la sala de máquinas';
      else {
        e.texto = estado === 'espera' ? `Te espera: ${nombreFase(f.nombre).replace(/^(el|la) /, '')}` : f.estado === 'limite' ? 'La IA ha llegado a su límite' : f.estado === 'sin_sesion' ? 'La IA no está conectada' : f.estado === 'interrumpida' ? 'Se quedó a medias' : 'Ha fallado algo';
        esperan.push({ clave: `${f.proyecto_id}|${f.nombre}|${f.actualizado}`, agente: e.agente, tipo: estado, proyecto: f.titulo, enlace: e.enlace, texto: e.texto, detalle: corto(f.mensaje, 220), desde: f.actualizado });
      }
      encargos.push(e);
    }

    // Tendencias y Productos solo guardan «en curso» y el nombre del paso.
    const tarea = (agente, r, enlace, proyecto) => encargos.push({ agente, estado: 'trabaja', proyecto: corto(proyecto, 80), proyectoId: r.id, enlace, fase: '', desde: r.creado, accion: agente === 'autor' ? 'escribe' : 'busca', texto: corto(r.paso ?? 'Trabajando', 80) });
    if (hay.has('tendencias_busquedas')) for (const r of db.prepare("SELECT id, tema, paso, creado FROM tendencias_busquedas WHERE estado = 'en_curso'").all()) tarea('investigador', r, '#/tendencias', `Buscar canales: ${r.tema}`);
    for (const [tabla, agente, enlace, nombre] of [['tendencias_estudios', 'investigador', '#/tendencias', 'Estudiar un canal'], ['tendencias_desmontajes', 'investigador', '#/tendencias', 'Desmontar un vídeo'], ['productos_tareas', 'autor', '#/productos', 'Libro'], ['productos_parrafos', 'autor', '#/productos', 'Cambiar un texto del libro']]) {
      if (!hay.has(tabla)) continue;
      for (const r of db.prepare(`SELECT id, creado, json_extract(datos, '$.paso') paso FROM ${tabla} WHERE json_extract(datos, '$.estado') = 'en_curso'`).all()) tarea(agente, r, enlace, nombre);
    }

    const trabajos = db.prepare("SELECT t.nombre, t.recurso, t.estado, t.inicio, t.fase, t.proyecto_id, p.titulo FROM trabajos t LEFT JOIN proyectos p ON p.id = t.proyecto_id WHERE t.estado IN ('corriendo', 'cola') ORDER BY t.id").all();
    const progreso = db.prepare("SELECT datos FROM eventos WHERE proyecto_id = ? AND fase = ? AND tipo = 'progreso' AND ts >= ? ORDER BY id DESC LIMIT 1").pluck();
    const corriendo = trabajos.filter((t) => t.estado === 'corriendo').map((t) => {
      const texto = corto(json(progreso.get(t.proyecto_id, t.fase, t.inicio) ?? '{}').texto, 90);
      const m = /(\d+)\s*\/\s*(\d+)/.exec(texto);
      return { recurso: t.recurso, proyecto: t.titulo ?? 'Umbra', desde: t.inicio, texto, avance: m && Number(m[2]) > 0 ? Math.min(1, Number(m[1]) / Number(m[2])) : null };
    });

    const medias = {};
    for (const r of db.prepare("SELECT fase, datos FROM eventos WHERE tipo = 'resultado' ORDER BY id").all()) {
      const d = json(r.datos), m = medias[agenteDeFase(r.fase)] ??= { encargos: 0, coste: 0, conCoste: 0, ms: 0, conTiempo: 0, ia: '' };
      m.encargos++; m.ia = d.ia ?? m.ia;
      if (d.costeUsd) { m.coste += d.costeUsd; m.conCoste++; }
      if (d.duracionMs) { m.ms += d.duracionMs; m.conTiempo++; }
    }
    const actividad = db.prepare(`SELECT e.*, p.titulo FROM eventos e JOIN proyectos p ON p.id = e.proyecto_id WHERE e.tipo NOT IN ('progreso', 'documento', 'edicion', 'opciones') ORDER BY e.id DESC LIMIT 160`).all().map(actividadDe).filter(Boolean)
      .filter((a, i, t) => !i || a.texto !== t[i - 1].texto || a.proyectoId !== t[i - 1].proyectoId).slice(0, 80);
    const ultimoCambio = db.prepare("SELECT ts FROM eventos WHERE tipo = 'fase' ORDER BY id DESC LIMIT 1").pluck().get();

    const enMarcha = encargos.filter((e) => e.estado === 'trabaja' || e.estado === 'maquina').length;
    const ORDEN = ['trabaja', 'maquina', 'problema', 'espera'];
    const agentes = EQUIPO.map((a) => {
      const suyos = encargos.filter((e) => e.agente === a.id).sort((x, y) => ORDEN.indexOf(x.estado) - ORDEN.indexOf(y.estado));
      let estado = suyos[0]?.estado ?? 'libre', texto = suyos[0]?.texto ?? 'Libre';
      if (a.falta) { estado = 'falta'; texto = 'Todavía no existe'; }
      if (a.id === 'director' && !suyos.length && enMarcha) {
        const reciente = ultimoCambio && ahora - Date.parse(ultimoCambio) < 12000;
        estado = reciente ? 'trabaja' : 'vigila';
        texto = reciente ? 'Reparte el siguiente paso' : `Vigila ${enMarcha === 1 ? 'un encargo' : `${enMarcha} encargos`}`;
      }
      return { ...a, estado, texto, accion: suyos[0]?.accion ?? null, desde: suyos[0]?.desde ?? null, novedad: suyos[0]?.novedad ?? null, encargos: suyos, media: medias[a.id] ?? null };
    });
    return { agentes, esperan, actividad, maquina: { corriendo, cola: trabajos.length - corriendo.length, gpu: corriendo.some((t) => t.recurso === 'gpu') }, enMarcha };
  } finally { db.close(); }
}

/** Oficina sin datos: todo el mundo libre. */
export const vacia = () => ({ agentes: EQUIPO.map((a) => ({ ...a, estado: a.falta ? 'falta' : 'libre', texto: a.falta ? 'Todavía no existe' : 'Libre', accion: null, desde: null, novedad: null, encargos: [], media: null })), esperan: [], actividad: [], maquina: { corriendo: [], cola: 0, gpu: false }, enMarcha: 0 });
