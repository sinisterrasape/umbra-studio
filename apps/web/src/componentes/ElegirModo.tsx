import { useModo, type Modo } from '../tema';

const MODOS: [Modo, string][] = [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']];
export function ElegirModo() {
  const [modo, poner] = useModo();
  return (
    <div className="segmentos" role="group" aria-label="Modo">
      {MODOS.map(([m, texto]) => <button key={m} type="button" aria-pressed={modo === m} onClick={() => poner(m)}>{texto}</button>)}
    </div>
  );
}
