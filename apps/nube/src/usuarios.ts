// Cuentas: quién puede entrar, su nombre y sus datos. Access solo comprueba que el correo es suyo; el permiso se decide aquí.
import { Hono, type Context } from 'hono';
import { archivosDe, borrarArchivo } from './almacen';
import { avisar } from './avisos';
import type { Usuario } from './identidad';
import { olvidar } from './publisher';
import { cuentasDe } from './permiso';
import { ahora, encendido, Fallo, type Entorno } from './tipos';
import { umbraDe } from './version';

export type EstadoCuenta = 'nuevo' | 'pendiente' | 'activo' | 'bloqueado';
interface Fila { correo: string; nombre: string | null; color: string; mensaje: string | null; estado: Exclude<EstadoCuenta, 'nuevo'>; pedidos: number; terminados: number; creado: string; decidido: string | null; visto: string | null }
type Entrada = { Bindings: Entorno; Variables: { usuario: Usuario } };

const COLORES = ['cian', 'verde', 'amarillo', 'naranja', 'rojo', 'rosa', 'morado', 'azul'];
/** Solicitudes de acceso sin contestar que se admiten a la vez, y avisos al dueño por hora: por si alguien abusa. */
const MAX_ESPERA = 100, MAX_AVISOS = 10;

const filaDe = (env: Entorno, correo: string) => env.DB.prepare('SELECT * FROM usuarios WHERE correo = ?').bind(correo).first<Fila>();

/** Deja pasar solo a las cuentas activas. El dueño entra siempre; su fila se crea la primera vez. */
export async function exigirActivo(c: Context<Entrada>) {
  const u = c.get('usuario'), db = c.env.DB, t = ahora();
  let f = await filaDe(c.env, u.correo);
  if (u.admin && f?.estado !== 'activo') {
    await db.prepare("INSERT INTO usuarios (correo, estado, creado, decidido) VALUES (?1, 'activo', ?2, ?2) ON CONFLICT (correo) DO UPDATE SET estado = 'activo'").bind(u.correo, t).run();
    f = await filaDe(c.env, u.correo);
  }
  if (f?.estado !== 'activo') throw new Fallo(403, 'Tu cuenta no tiene acceso a Umbra Studio');
  if (!f.visto || Date.now() - Date.parse(f.visto) > 6e5) c.executionCtx.waitUntil(db.prepare('UPDATE usuarios SET visto = ? WHERE correo = ?').bind(t, u.correo).run());
}

/** El nombre es único aunque cambien mayúsculas, tildes o espacios, para que nadie se haga pasar por otro. */
function nombreValido(x: unknown) {
  const nombre = typeof x === 'string' ? x.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{1,19}$/u.test(nombre)) throw new Fallo(400, 'El nombre debe tener entre 2 y 20 letras o números');
  return { nombre, clave: nombre.normalize('NFKD').replace(/[\p{M} ._-]/gu, '').toLowerCase() };
}
const libre = async (env: Entorno, clave: string, correo: string) => {
  if (await env.DB.prepare('SELECT 1 FROM usuarios WHERE nombre_clave = ? AND correo != ?').bind(clave, correo).first()) throw new Fallo(409, 'Ese nombre ya lo usa otra persona');
};

/** Borra de la web todo lo de una persona. Los vídeos de su ordenador no se tocan. */
async function eliminar(env: Entorno, correo: string) {
  const db = env.DB;
  // Primero se corta el acceso, también al PC: nada nuevo puede entrar mientras se borra.
  await db.batch([db.prepare("UPDATE usuarios SET estado = 'bloqueado' WHERE correo = ?").bind(correo), db.prepare('DELETE FROM equipos WHERE correo = ?').bind(correo), db.prepare('DELETE FROM avisos WHERE correo = ?').bind(correo), ...olvidar(db, correo)]);
  const { results } = await db.prepare('SELECT DISTINCT solicitud FROM archivos WHERE solicitud IN (SELECT id FROM solicitudes WHERE correo = ?)').bind(correo).all<{ solicitud: string }>();
  for (const s of results) for (const a of await archivosDe(env, s.solicitud)) await borrarArchivo(env, a);
  await db.batch([
    db.prepare('DELETE FROM ordenes WHERE solicitud IN (SELECT id FROM solicitudes WHERE correo = ?)').bind(correo),
    db.prepare('DELETE FROM solicitudes WHERE correo = ?').bind(correo),
    db.prepare('DELETE FROM usuarios WHERE correo = ?').bind(correo),
  ]);
}

/** Lo único que puede usar quien todavía no tiene acceso. */
export const cuenta = new Hono<Entrada>();
cuenta.get('/', async (c) => {
  const u = c.get('usuario');
  if (u.admin) await exigirActivo(c);
  const f = await filaDe(c.env, u.correo);
  if (f?.estado !== 'activo') return c.json({ correo: u.correo, admin: false, estado: f?.estado ?? 'nuevo', nombre: f?.nombre ?? null });
  const estilo = await c.env.DB.prepare('SELECT estilo_nombre FROM solicitudes WHERE correo = ? GROUP BY estilo_nombre ORDER BY COUNT(*) DESC, MAX(creado) DESC LIMIT 1').bind(u.correo).first<string>('estilo_nombre');
  const espera = u.admin ? Number(await c.env.DB.prepare("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'pendiente'").first('n')) : 0;
  const { nombre, color, pedidos, terminados, decidido, visto } = f;
  return c.json({ correo: u.correo, admin: u.admin, estado: 'activo', nombre, color, pedidos, terminados, estilo, desde: decidido ?? f.creado, visto, espera });
});
cuenta.post('/solicitar', async (c) => {
  const u = c.get('usuario'), b = await c.req.json<{ nombre?: unknown; mensaje?: unknown }>();
  const { nombre, clave } = nombreValido(b.nombre), mensaje = typeof b.mensaje === 'string' ? b.mensaje.trim().slice(0, 200) : '';
  await libre(c.env, clave, u.correo);
  const r = await c.env.DB.prepare(`INSERT INTO usuarios (correo, nombre, nombre_clave, mensaje, creado) SELECT ?1, ?2, ?3, ?4, ?5
    WHERE (SELECT COUNT(*) FROM usuarios WHERE estado = 'pendiente') < ${MAX_ESPERA} ON CONFLICT DO NOTHING`).bind(u.correo, nombre, clave, mensaje || null, ahora()).run();
  if (!r.meta.changes) throw new Fallo(409, await filaDe(c.env, u.correo) ? 'Ya pediste acceso con este correo' : 'Ahora no se admiten más solicitudes: prueba otro día');
  const recientes = Number(await c.env.DB.prepare("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'pendiente' AND creado > ?").bind(new Date(Date.now() - 36e5).toISOString()).first('n'));
  if (recientes <= MAX_AVISOS) c.executionCtx.waitUntil(avisar(c.env, c.env.ADMIN_CORREO!.trim().toLowerCase(), [{ ruta: '#/usuarios', titulo: `${nombre} quiere entrar`, texto: u.correo }]));
  return c.json({ ok: true }, 201);
});
cuenta.use('*', async (c, next) => { await exigirActivo(c); await next(); });
cuenta.put('/', async (c) => {
  const u = c.get('usuario'), b = await c.req.json<{ nombre?: unknown; color?: unknown }>();
  const { nombre, clave } = nombreValido(b.nombre);
  if (typeof b.color !== 'string' || !COLORES.includes(b.color)) throw new Fallo(400, 'Elige un color');
  await libre(c.env, clave, u.correo);
  await c.env.DB.prepare('UPDATE usuarios SET nombre = ?, nombre_clave = ?, color = ? WHERE correo = ?').bind(nombre, clave, b.color, u.correo).run();
  return c.json({ ok: true });
});
cuenta.delete('/', async (c) => {
  const u = c.get('usuario');
  if (u.admin) throw new Fallo(403, 'La cuenta de administrador no se puede eliminar');
  await eliminar(c.env, u.correo);
  return c.json({ ok: true });
});

/** Solo el dueño. */
export const usuarios = new Hono<Entrada>();
usuarios.use('*', async (c, next) => { if (!c.get('usuario').admin) throw new Fallo(404, 'No existe'); await next(); });
/** Todas las cuentas menos la de quien pregunta. */
export const listaDe = async (env: Entorno, menos: string) => (await env.DB.prepare(`SELECT u.correo, u.nombre, u.color, u.mensaje, u.estado, u.pedidos, u.terminados, u.creado, u.decidido, u.visto, e.visto AS pc, e.version, e.actualizar, e.cuentas
  FROM usuarios u LEFT JOIN equipos e ON e.correo = u.correo WHERE u.correo != ? ORDER BY u.creado DESC LIMIT 500`).bind(menos).all<Fila & { pc: string | null; version: string | null; actualizar: string | null; cuentas: string | null }>()).results
  .map(({ version, actualizar, cuentas, ...p }) => {
    // A quien se acaba de bloquear se le ha cerrado Umbra: ya no está encendida ni hace nada.
    const on = p.estado === 'activo' && encendido(p.pc);
    return { ...p, encendido: on, cuentas: cuentasDe(cuentas, on), umbra: umbraDe({ version, actualizar, visto: p.pc }) };
  });
usuarios.get('/', async (c) => c.json(await listaDe(c.env, c.get('usuario').correo)));
/** Nunca sobre la propia cuenta: el dueño no puede quedarse fuera. */
async function otra(c: Context<Entrada>) {
  const correo = (c.req.param('correo') ?? '').toLowerCase();
  if (correo === c.get('usuario').correo || !await filaDe(c.env, correo)) throw new Fallo(404, 'No existe esa cuenta');
  return correo;
}
usuarios.put('/:correo', async (c) => {
  const correo = await otra(c), { estado } = await c.req.json<{ estado?: string }>();
  if (estado !== 'activo' && estado !== 'bloqueado') throw new Fallo(400, 'Estado no válido');
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE usuarios SET estado = ?1, decidido = CASE WHEN ?1 = estado THEN decidido ELSE ?2 END WHERE correo = ?3').bind(estado, ahora(), correo),
    ...(estado === 'bloqueado' ? [c.env.DB.prepare('DELETE FROM avisos WHERE correo = ?').bind(correo)] : []),
  ]);
  return c.json({ ok: true });
});
usuarios.delete('/:correo', async (c) => { await eliminar(c.env, await otra(c)); return c.json({ ok: true }); });
