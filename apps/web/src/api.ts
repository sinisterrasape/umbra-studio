export async function api<T>(ruta: string, init?: RequestInit): Promise<T> {
  const r = await fetch(ruta, init);
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((datos as { error?: string }).error ?? `Error ${r.status}`);
  return datos as T;
}

export const postJson = <T,>(ruta: string, cuerpo: unknown) =>
  api<T>(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
