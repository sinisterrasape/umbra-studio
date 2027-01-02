// Casting: los personajes de este equipo, para usarlos en cualquier estilo.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { EN_PC } from '../lugar';
import { Retrato, type Personaje } from '../casting/Retrato';
import { Icono } from '../componentes/Barra';
import { Fallo } from '../componentes/Fallo';
import '../casting/casting.css';

export function Casting() {
  const [xs, setXs] = useState<Personaje[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const pedir = () => api<Personaje[]>('/api/casting').then((x) => { setXs(x); setError(''); }, (e: Error) => setError(e.message));
    void pedir();
    window.addEventListener('plataforma-reconectada', pedir);
    return () => window.removeEventListener('plataforma-reconectada', pedir);
  }, []);
  return (
    <section>
      <div className="c-cab">
        <div><h1>Casting</h1><p className="suave">Crea personajes y guárdalos para tus vídeos.</p></div>
        <a className="boton" href="#/casting/nuevo">+ Crear personaje</a>
      </div>
      {error ? <Fallo texto={error} /> : !xs ? <p>Cargando…</p> : <div className="c-galeria">
        {xs.map((p) => (
          <a className="c-tarjeta" key={p.id} href={`#/casting/p/${p.id}`} style={{ '--c': p.colores.acento } as React.CSSProperties}>
            <span className="c-foto"><Retrato f={p} p={p} gesto={p.caracter === 'alegre' ? 'alegre' : 'normal'} mueve="saluda" /></span>
            <span className="c-pie"><b>{p.nombre}</b>{p.oficio && <span>{p.oficio}</span>}<small className="suave">{p.tarea?.estado === 'en_curso' ? 'Tu IA está trabajando…' : p.dibujo ? 'Dibujado' : p.poses.length || p.imagenes.length ? 'Con tus imágenes' : 'Listo para tus vídeos'}</small></span>
          </a>
        ))}
        <a className="c-tarjeta" href="#/casting/azar"><span className="c-foto c-claqueta"><Icono de="casting" /></span><span className="c-pie"><b>Uno al azar</b><span>Umbra lo inventa al momento</span><small className="suave">No gasta IA y puedes cambiarlo todo</small></span></a>
      </div>}
      <p className="suave c-nota">Usa personajes tuyos o con permiso. YouTube puede retirar vídeos con personajes famosos o con la imagen de otra persona. Todo se guarda en {EN_PC ? 'este' : 'tu'} ordenador.</p>
    </section>
  );
}
