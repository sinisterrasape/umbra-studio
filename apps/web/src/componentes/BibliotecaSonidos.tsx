// Ajustes → Biblioteca de sonidos: clave de la API de Freesound, descarga CC0 por categorías y resumen.
import { useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { sonar } from '../sonido';
import { Fallo } from './Fallo';

interface Resumen {
  hayClave: boolean; carpeta: string; total: number; bytes: number;
  categorias: { id: string; nombre: string; tipo: 'naturaleza' | 'musica'; cantidad: number; minutos: number }[];
  descarga: { activa: boolean; hechos: number; total: number; categoria: string | null; mensaje: string; errores: string[]; fin: string | null };
}

const POR_CATEGORIA = 8;

export function BibliotecaSonidos() {
  const [r, setR] = useState<Resumen | null>(null);
  const [clave, setClave] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const cargar = () => api<Resumen>('/api/sonidos').then(setR, (e) => setError(String(e instanceof Error ? e.message : e)));
  useEffect(() => { cargar(); }, []);
  // Mientras descarga, se refresca cada 1,5 s.
  useEffect(() => {
    if (!r?.descarga.activa) return;
    const t = setTimeout(cargar, 1500);
    return () => clearTimeout(t);
  }, [r]);

  async function hacer(texto: string, f: () => Promise<unknown>) {
    setOcupado(texto); setError('');
    try { await f(); sonar('ok'); } catch (e) { setError(e instanceof Error ? e.message : String(e)); sonar('error'); }
    setOcupado('');
    await cargar();
  }

  if (!r) return <p className="suave">{error || 'Cargando la biblioteca…'}</p>;
  const d = r.descarga;
  const vacia = r.total === 0;
  return (
    <div className="panel">
      <h2>Biblioteca de sonidos</h2>
      <p className="suave">
        Grabaciones reales de la naturaleza, libres de derechos (Freesound, solo licencia CC0) para los estilos sin narrador.
        Puedes dejar más archivos a mano en <code>{r.carpeta}\&lt;categoría&gt;</code>: se catalogan solos.
      </p>

      <h3>Clave de la API de Freesound</h3>
      {r.hayClave ? (
        <p>✔ Clave guardada en este equipo. <button className="secundario" disabled={!!ocupado || d.activa} onClick={() => hacer('Quitando…', () => api('/api/sonidos/clave', { method: 'DELETE' }))}>Quitar clave</button></p>
      ) : (
        <>
          <p className="suave">
            Créala gratis en <a href="https://freesound.org/apiv2/apply" target="_blank" rel="noreferrer">freesound.org/apiv2/apply</a> (necesitas una cuenta de Freesound)
            y pega aquí el «Client secret/Api key». Se guarda solo en este equipo, en <code>datos/</code>.
          </p>
          <p>
            <input type="password" autoComplete="off" className="clave" value={clave} placeholder="Pega tu clave" onChange={(e) => setClave(e.target.value)} />{' '}
            <button disabled={!clave.trim() || !!ocupado} onClick={() => hacer('Comprobando la clave…', async () => { await api('/api/sonidos/clave', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clave }) }); setClave(''); })}>
              {ocupado === 'Comprobando la clave…' ? ocupado : 'Guardar clave'}
            </button>
          </p>
        </>
      )}

      <h3>Sonidos ({r.total} · {(r.bytes / 1e6).toFixed(0)} MB)</h3>
      <div className="tabla-scroll">
        <table className="tabla">
          <thead><tr><th>Categoría</th><th>Tipo</th><th>Sonidos</th><th>Minutos</th></tr></thead>
          <tbody>
            {r.categorias.map((c) => (
              <tr key={c.id}><td>{c.nombre}</td><td>{c.tipo === 'musica' ? 'música' : 'naturaleza'}</td><td>{c.cantidad}</td><td>{c.minutos}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {d.activa ? (
        <>
          <p>Descargando {d.hechos}/{d.total}{d.categoria ? ` · ${d.categoria}` : ''}…</p>
          <progress max={Math.max(d.total, 1)} value={d.hechos} />
          <p className="suave">{d.mensaje}</p>
          <button className="secundario" onClick={() => hacer('Cancelando…', () => postJson('/api/sonidos/cancelar', {}))}>Cancelar</button>
        </>
      ) : (
        <>
          {d.fin && <p className={d.errores.length ? 'aviso' : 'suave'}>{d.mensaje}{d.errores.length ? ` (${d.errores.length} avisos)` : ''}</p>}
          {d.errores.length > 0 && <details><summary>Ver avisos</summary><ul>{d.errores.slice(-20).map((x, i) => <li key={i}>{x}</li>)}</ul></details>}
          <button disabled={!r.hayClave || !!ocupado} title={r.hayClave ? '' : 'Primero guarda tu clave'} onClick={() => hacer('Empezando…', () => postJson('/api/sonidos/descargar', { porCategoria: POR_CATEGORIA }))}>
            {vacia ? `⬇ Descargar biblioteca (${POR_CATEGORIA} por categoría)` : `⬇ Ampliar (+${POR_CATEGORIA} por categoría)`}
          </button>
          <p className="suave">Solo CC0, estéreo, de 60 s a 10 min y bien valorados (4 estrellas o más y al menos 10 votos), en MP3 de alta calidad. Unos 300 MB la primera vez; ampliar no repite sonidos.</p>
        </>
      )}
      {error && <Fallo texto={error} />}
    </div>
  );
}
