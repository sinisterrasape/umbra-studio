import { useEffect, useState } from 'react';
import { api } from '../api';
import { BibliotecaSonidos } from '../componentes/BibliotecaSonidos';
import { ElegirMotor } from '../componentes/MotorIA';
import { PanelVersion } from '../componentes/Version';
import { ConexionWeb } from '../componentes/ConexionWeb';

interface Herramienta { id: string; nombre: string; ok: boolean; detalle: string; obligatoria: boolean }

export function Ajustes() {
  const [datos, setDatos] = useState<{ herramientas: Herramienta[]; carpetaProyectos: string } | null>(null);
  const [error, setError] = useState('');
  const cargar = () => {
    setDatos(null);
    api<{ herramientas: Herramienta[]; carpetaProyectos: string }>('/api/herramientas').then(setDatos, (e) => setError(String(e)));
  };
  useEffect(cargar, []);
  return (
    <section>
      <h1>Ajustes</h1>
      <PanelVersion />
      <ElegirMotor onCambio={cargar} />
      <p className="suave">Herramientas que usa la plataforma en este equipo.</p>
      {error && <p className="error">{error}</p>}
      {!datos ? <p>Comprobando…</p> : (
        <>
          <table className="tabla">
            <tbody>
              {datos.herramientas.map((h) => (
                <tr key={h.id}>
                  <td><span className={h.ok ? 'e-hecha' : h.obligatoria ? 'e-error' : 'e-limite'}>{h.ok ? '✔' : h.obligatoria ? '✖' : '!'}</span></td>
                  <td><b>{h.nombre}</b></td>
                  <td>{h.detalle}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="suave">Carpeta de proyectos: <code>{datos.carpetaProyectos}</code></p>
          <button onClick={cargar}>Volver a comprobar</button>
        </>
      )}
      <ConexionWeb />
      <BibliotecaSonidos />
    </section>
  );
}
