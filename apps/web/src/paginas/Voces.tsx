import { useEffect, useState } from 'react';
import { CatalogoVoces, cargarVoces } from '../componentes/CatalogoVoces';
import { MisVoces } from '../componentes/ClonarVoz';
import { useCatalogo } from '../componentes/OpcionesEntrega';
import { copia, EN_PC } from '../lugar';
import type { RespuestaVoces } from '../tipos';
import { Fallo } from '../componentes/Fallo';

export function Voces({ mias }: { mias: boolean }) {
  const cat = useCatalogo();
  const [datos, setDatos] = useState<RespuestaVoces | null>(() => copia('/api/voces'));
  const [error, setError] = useState('');
  const cargar = () => { cargarVoces(true).then((d) => { setDatos(d); setError(''); }, (e) => setError(e instanceof Error ? e.message : String(e))); };
  useEffect(cargar, []);
  return (
    <section>
      <h1>{mias ? 'Mis voces' : 'Elige tu voz'}</h1>
      <nav className="pestanas" aria-label="Voces">
        <a href="#/voces" aria-current={mias ? undefined : 'page'}>Catálogo</a>
        <a href="#/voces/mias" aria-current={mias ? 'page' : undefined}>{EN_PC ? 'Clonar mi voz' : 'Mis voces'}</a>
      </nav>
      {error && <Fallo texto={error} />}
      {!cat || !datos ? !error && <p>Cargando…</p>
        : mias && !EN_PC ? <>
          <p className="suave">{datos.clones.length ? 'Tus voces clonadas. Para crear otra, abre Voces en tu ordenador.' : 'Todavía no tienes voces clonadas. Se crean en tu ordenador, en Voces, y después puedes usarlas desde aquí.'}</p>
          {datos.clones.length > 0 && <CatalogoVoces datos={{ ...datos, voces: [] }} idiomas={cat.idiomas} />}
        </>
        : mias ? <MisVoces datos={datos} idiomas={cat.idiomas} recargar={cargar} />
        : <CatalogoVoces datos={datos} idiomas={cat.idiomas} />}
    </section>
  );
}
