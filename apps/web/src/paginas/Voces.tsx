import { useEffect, useState } from 'react';
import { api } from '../api';
import { CatalogoVoces, cargarVoces, recordarVoces } from '../componentes/CatalogoVoces';
import { MisVoces } from '../componentes/ClonarVoz';
import { useCatalogo } from '../componentes/OpcionesEntrega';
import { copia, EN_PC } from '../lugar';
import type { RespuestaVoces } from '../tipos';
import { Fallo } from '../componentes/Fallo';

export function Voces({ mias }: { mias: boolean }) {
  const cat = useCatalogo();
  const [datos, setDatos] = useState<RespuestaVoces | null>(() => copia('/api/voces'));
  const [error, setError] = useState('');
  // En el celular, las voces clonadas y si se puede clonar los cuenta el ordenador en el momento.
  const [vivo, setVivo] = useState(EN_PC);
  const cargar = async () => {
    try {
      let d = await cargarVoces(true);
      if (!EN_PC && mias) { setDatos(d); d = { ...d, ...(await api<Pick<RespuestaVoces, 'clones' | 'clonacion'>>('/api/clones')) }; recordarVoces(d); setVivo(true); }
      setDatos(d); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  useEffect(() => { void cargar(); }, [mias]);
  return (
    <section>
      <h1>{mias ? 'Mis voces' : 'Elige tu voz'}</h1>
      <nav className="pestanas" aria-label="Voces">
        <a href="#/voces" aria-current={mias ? undefined : 'page'}>Catálogo</a>
        <a href="#/voces/mias" aria-current={mias ? 'page' : undefined}>Clonar mi voz</a>
      </nav>
      {error && <Fallo texto={error} />}
      {error && !EN_PC && mias && <p><button type="button" onClick={() => void cargar()}>Volver a intentarlo</button></p>}
      {!cat || !datos ? !error && <p>Cargando…</p>
        : mias && !vivo ? <>
          {!error && <p className="suave" role="status">Preguntando a tu ordenador…</p>}
          {error && datos.clones.length > 0 && <CatalogoVoces datos={{ ...datos, voces: [] }} idiomas={cat.idiomas} />}
        </>
        : mias ? <MisVoces datos={datos} idiomas={cat.idiomas} recargar={cargar} />
        : <CatalogoVoces datos={datos} idiomas={cat.idiomas} />}
    </section>
  );
}
