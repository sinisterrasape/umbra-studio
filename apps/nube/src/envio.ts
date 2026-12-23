// Pasa una solicitud al PC de quien la pidió. Es el único sitio que pone propia = 1 y crea la orden «crear».
import { ahora, Fallo, type Entorno, type Solicitud } from './tipos';

export async function enviar(env: Entorno, s: Pick<Solicitud, 'id' | 'estilo' | 'titulo' | 'origen' | 'opciones'>, desde: 'pendiente' | 'en_espera') {
  const datos = JSON.stringify({ estilo: s.estilo, titulo: s.titulo, origen: s.origen, opciones: JSON.parse(s.opciones) });
  // Las dos cosas o ninguna. Si otra pestaña ya la decidió, no cambia nada ni se crea otra orden.
  const [r] = await env.DB.batch([
    env.DB.prepare("UPDATE solicitudes SET estado = 'enviada', propia = 1, actualizado = ? WHERE id = ? AND estado = ?").bind(ahora(), s.id, desde),
    env.DB.prepare(`INSERT INTO ordenes (solicitud, tipo, datos, creado) SELECT id, 'crear', ?1, ?2 FROM solicitudes WHERE id = ?3 AND estado = 'enviada'
      AND NOT EXISTS (SELECT 1 FROM ordenes WHERE solicitud = ?3 AND tipo = 'crear')`).bind(datos, ahora(), s.id),
  ]);
  if (!r.meta.changes) throw new Fallo(409, 'Ese vídeo ya cambió de estado: actualiza la página');
}
