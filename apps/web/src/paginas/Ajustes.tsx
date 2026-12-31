import { useEffect, useState } from 'react';
import { api } from '../api';
import { BibliotecaSonidos } from '../componentes/BibliotecaSonidos';
import { ElegirMotor } from '../componentes/MotorIA';
import { FuentesTendencias } from '../componentes/FuentesTendencias';
import { PanelVersion } from '../componentes/Version';
import { ConexionWeb } from '../componentes/ConexionWeb';
import { ElegirModo } from '../componentes/ElegirModo';
import { AjustesOficina } from '../oficina/encendida';
import { useSonidoActivo } from '../sonido';
import { Fallo } from '../componentes/Fallo';

interface Herramienta { id: string; nombre: string; ok: boolean; detalle: string; obligatoria: boolean }

export function Ajustes() {
  const [datos, setDatos] = useState<{ herramientas: Herramienta[]; carpetaProyectos: string } | null>(null);
  const [error, setError] = useState('');
  const [sonido, alternarSonido] = useSonidoActivo();
  const cargar = () => {
    setDatos(null);
    api<{ herramientas: Herramienta[]; carpetaProyectos: string }>('/api/herramientas').then(setDatos, (e) => setError(String(e)));
  };
  useEffect(cargar, []);
  return (
    <section>
      <h1>Ajustes</h1>
      <div className="panel">
        <h2>Apariencia y sonido</h2>
        <div className="fila-ajuste"><span>Modo</span><ElegirModo /></div>
        <label className="fila-ajuste">Sonidos<input type="checkbox" checked={sonido} onChange={alternarSonido} /></label>
        <AjustesOficina />
        <div className="fila-ajuste"><span>Limpieza de Umbra</span><a className="boton secundario" href="#/dora">Abrir</a></div>
      </div>
      <PanelVersion />
      <ElegirMotor onCambio={cargar} />
      <FuentesTendencias />
      <div className="panel">
      <h2>Herramientas</h2>
      <p className="suave">Herramientas que usa la plataforma en este equipo.</p>
      {error && <Fallo texto={error} />}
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
      </div>
      <ConexionWeb />
      <BibliotecaSonidos />
    </section>
  );
}
