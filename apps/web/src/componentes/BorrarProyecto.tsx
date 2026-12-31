import { useEffect, useState } from 'react';
import { api } from '../api';
import { Dialogo } from './Dialogo';
import { Fallo } from './Fallo';

export const legible = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);

/** Diálogo de confirmación del borrado completo de un proyecto. */
export function DialogoBorrar({ proyecto, onCerrar, onBorrado }: {
  proyecto: { id: string; titulo: string };
  onCerrar: () => void;
  onBorrado: (id: string) => void;
}) {
  const [info, setInfo] = useState<{ bytes: number; archivos: number; trabajando: boolean } | null>(null);
  const [borrandoAhora, setBorrandoAhora] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    api<{ bytes: number; archivos: number; trabajando: boolean }>(`/api/proyectos/${encodeURIComponent(proyecto.id)}/tamano`).then(setInfo, (e) => setError(String(e.message ?? e)));
  }, [proyecto.id]);
  const borrar = async () => {
    setBorrandoAhora(true);
    setError('');
    try {
      await api(`/api/proyectos/${encodeURIComponent(proyecto.id)}`, { method: 'DELETE' });
      onBorrado(proyecto.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBorrandoAhora(false);
    }
  };
  return (
    <Dialogo titulo="¿Borrar este proyecto?" peligro ocupado={borrandoAhora} onCerrar={onCerrar}>
      <p><b>{proyecto.titulo}</b></p>
      <p>Se eliminarán <b>para siempre</b> todos sus archivos: el vídeo descargado, audios, imágenes, guiones, renders,
        pruebas, la entrega final, los temporales y el historial de la IA en este proyecto (el de Google Antigravity se borra desde su programa). <b>No se puede deshacer.</b></p>
      <p className="suave">{info ? `${info.archivos.toLocaleString('es')} archivos · ${legible(info.bytes)}` : 'Calculando tamaño…'}</p>
      {info?.trabajando && <p className="aviso">! El proyecto está trabajando ahora mismo: se detendrá antes de borrarlo.</p>}
      {error && <Fallo texto={error} />}
      <div className="acciones">
        <button className="secundario" disabled={borrandoAhora} onClick={onCerrar} autoFocus>Cancelar</button>
        <button className="peligro" disabled={borrandoAhora} onClick={borrar}>{borrandoAhora ? 'Borrando…' : 'Borrar definitivamente'}</button>
      </div>
    </Dialogo>
  );
}
