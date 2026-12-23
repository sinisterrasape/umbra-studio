import { useEffect, useState } from 'react';
import { CatalogoVoces, cargarVoces } from '../componentes/CatalogoVoces';
import { MisVoces } from '../componentes/ClonarVoz';
import { useCatalogo } from '../componentes/OpcionesEntrega';
import type { RespuestaVoces } from '../tipos';

export function Voces({ mias }: { mias: boolean }) {
  const cat = useCatalogo();
  const [datos, setDatos] = useState<RespuestaVoces | null>(null);
  const [error, setError] = useState('');
  const cargar = () => { cargarVoces(true).then((d) => { setDatos(d); setError(''); }, (e) => setError(e instanceof Error ? e.message : String(e))); };
  useEffect(cargar, []);
  return (
    <section>
      <h1>{mias ? 'Mis voces' : 'Elige tu voz'}</h1>
      <nav className="pestanas" aria-label="Voces">
        <a href="#/voces" aria-current={mias ? undefined : 'page'}>Catálogo</a>
        <a href="#/voces/mias" aria-current={mias ? 'page' : undefined}>Clonar mi voz</a>
      </nav>
      {error && <p className="error" role="alert">{error}</p>}
      {!cat || !datos ? !error && <p>Cargando…</p>
        : mias ? <MisVoces datos={datos} idiomas={cat.idiomas} recargar={cargar} />
        : <CatalogoVoces datos={datos} idiomas={cat.idiomas} />}
    </section>
  );
}
