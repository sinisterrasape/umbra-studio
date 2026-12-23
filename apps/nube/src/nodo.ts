// Lo que habla el PC. Él llama siempre (cada pocos segundos): la nube nunca se conecta al PC.
import { Hono } from 'hono';
import { archivosDe, borrarArchivo, empezarSubida, espacio, subirParte, terminarSubida } from './almacen';
import { exigirNodo } from './identidad';
import { ahora, Fallo, type Archivo, type Entorno, type Orden } from './tipos';

export const nodo = new Hono<{ Bindings: Entorno }>();
nodo.use('*', async (c, next) => { await exigirNodo(c.env, c.req.raw); await next(); });

interface Estado { solicitud: string; titulo: string; estado: 'en_marcha' | 'terminada' | 'borrada'; detalle: unknown; documento: unknown }
interface Resultado { orden: number; ok: boolean; mensaje: string | null }

nodo.post('/sync', async (c) => {
  const db = c.env.DB, t = ahora();
  const b = await c.req.json<{ huella: string; estados: Estado[]; resultados: Resultado[] }>();
  const lote: D1PreparedStatement[] = [db.prepare('UPDATE nodo SET visto = ? WHERE id = 1').bind(t)];
  for (const r of (b.resultados ?? []).slice(0, 50)) {
    lote.push(
      db.prepare("UPDATE ordenes SET estado = ?, mensaje = ? WHERE id = ? AND estado = 'entregada'").bind(r.ok ? 'hecha' : 'error', r.mensaje?.slice(0, 2000) ?? null, r.orden),
      db.prepare('UPDATE solicitudes SET aviso = ?, actualizado = ? WHERE id = (SELECT solicitud FROM ordenes WHERE id = ?)').bind(r.ok ? null : r.mensaje?.slice(0, 2000) ?? 'No se pudo hacer', t, r.orden),
      db.prepare("UPDATE solicitudes SET estado = ? WHERE estado = 'enviada' AND id = (SELECT solicitud FROM ordenes WHERE id = ? AND tipo = 'crear')").bind(r.ok ? 'en_marcha' : 'error', r.orden),
    );
  }
  for (const e of (b.estados ?? []).slice(0, 50)) {
    if (e.estado === 'borrada') {
      lote.push(db.prepare("UPDATE solicitudes SET estado = 'anulada', aviso = 'El proyecto se borró en el PC', actualizado = ? WHERE id = ? AND propia = 1").bind(t, e.solicitud));
    } else {
      lote.push(db.prepare("UPDATE solicitudes SET estado = ?, titulo = ?, detalle = ?, documento = ?, actualizado = ? WHERE id = ? AND propia = 1 AND estado != 'anulada'")
        .bind(e.estado === 'terminada' ? 'terminada' : 'en_marcha', String(e.titulo).slice(0, 200), JSON.stringify(e.detalle), e.documento ? JSON.stringify(e.documento) : null, t, e.solicitud));
    }
  }
  await db.batch(lote);
  // Se entregan también las ya entregadas sin respuesta (el PC pudo apagarse): él sabe cuáles hizo y no las repite.
  // «propia = 1» es la barrera: nada de otra persona llega al Claude del dueño.
  const { results } = await db.prepare(`UPDATE ordenes SET estado = 'entregada' WHERE estado IN ('pendiente', 'entregada')
    AND solicitud IN (SELECT id FROM solicitudes WHERE propia = 1) RETURNING id, solicitud, tipo, datos`).all<Orden>();
  const huella = await db.prepare('SELECT huella FROM nodo WHERE id = 1').first('huella');
  return c.json({ ordenes: results.sort((a, z) => a.id - z.id).map((o) => ({ ...o, datos: JSON.parse(o.datos) })), pedirCatalogo: huella !== b.huella, libre: (await espacio(c.env)).libre });
});

nodo.put('/catalogo', async (c) => {
  const b = await c.req.json<{ huella: string; catalogo: unknown }>();
  const texto = JSON.stringify(b.catalogo);
  if (texto.length > 1_500_000) throw new Fallo(413, 'El catálogo es demasiado grande');
  await c.env.DB.prepare('UPDATE nodo SET catalogo = ?, huella = ? WHERE id = 1').bind(texto, b.huella).run();
  return c.json({ ok: true });
});

nodo.post('/archivos', async (c) => c.json(await empezarSubida(c.env, await c.req.json())));
nodo.put('/archivos/:id/:parte', async (c) => c.json(await subirParte(c.env, c.req.param('id'), Number(c.req.param('parte')), c.req.raw)));
nodo.post('/archivos/:id/fin', async (c) => { await terminarSubida(c.env, c.req.param('id'), (await c.req.json<{ partes: R2UploadedPart[] }>()).partes); return c.json({ ok: true }); });
nodo.delete('/archivos/:id', async (c) => {
  const a = await c.env.DB.prepare("SELECT * FROM archivos WHERE id = ? AND estado = 'subiendo'").bind(c.req.param('id')).first<Archivo>();
  if (a) await borrarArchivo(c.env, a);
  return c.json({ ok: true });
});
/** Al rehacer una fase, fuera las versiones que ya no valen. */
nodo.delete('/solicitudes/:id/archivos', async (c) => {
  for (const a of await archivosDe(c.env, c.req.param('id'))) await borrarArchivo(c.env, a);
  return c.json({ ok: true });
});
