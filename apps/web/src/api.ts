/** Mensaje claro cuando el servidor local está apagado (en vez de «Failed to fetch»). */
export const SIN_SERVIDOR = 'La plataforma no responde: está cerrada. Ábrela con iniciar.cmd en Windows o «Umbra Studio» en Mac (los proyectos no se pierden) y vuelve a intentarlo.';

export async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(ruta, init);
  } catch {
    throw new Error(SIN_SERVIDOR);
  }
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((datos as { error?: string }).error ?? `Error ${r.status}`);
  return datos as T;
}

export const postJson = <T,>(ruta: string, cuerpo: unknown) =>
  api<T>(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
