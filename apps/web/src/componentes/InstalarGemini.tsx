// Instalar gemini-api, el programa oficial de Google. En Windows cada persona lo baja de su página y lo guarda en la carpeta que
// abre Umbra: la orden que lo bajaba y ejecutaba de golpe la bloquea el antivirus. En Mac lo hace el instalador de Google.
import { useEffect, useState } from 'react';
import { postJson } from '../api';
import { Fallo } from './Fallo';

interface Pasos { pagina: string; archivo: string; carpeta: string }

/** «onMirar»: vuelve a comprobar si ya está; se llama cada 3 s mientras se instala. */
export function InstalarGemini({ onMirar }: { onMirar: () => Promise<unknown> | void }) {
  const [abierto, setAbierto] = useState(false);
  const [pasos, setPasos] = useState<Pasos | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!abierto) return;
    const t = setInterval(() => void Promise.resolve(onMirar()).catch(() => {}), 3000);
    return () => clearInterval(t);
  }, [abierto]);
  async function instalar() {
    setError('');
    try {
      const r = await postJson<{ pasos: Pasos | null }>('/api/tendencias/gemini/instalar', {});
      setPasos(r.pasos);
      setAbierto(true);
      if (r.pasos) window.open(r.pasos.pagina, '_blank', 'noopener');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  return (
    <div className="preparar">
      <p>Falta <b>gemini-api</b>, el programa oficial y gratuito de Google (7 MB), para que Gemini vea el vídeo por su enlace.</p>
      <button type="button" className="secundario" onClick={() => void instalar()}>{abierto ? 'Abrir otra vez' : 'Instalar gemini-api'}</button>
      {pasos && <ol className="pasos-instalar">
        <li>En la <a href={pasos.pagina} target="_blank" rel="noreferrer">página de Google en GitHub</a>, baja hasta «Assets» y descarga <code>{pasos.archivo}</code>. Si no lo ves, pulsa «Show all assets».</li>
        <li>Abre el ZIP y copia <code>gemini-api.exe</code>.</li>
        <li>Pégalo en la carpeta que ha abierto Umbra: <code>{pasos.carpeta}</code></li>
      </ol>}
      {pasos && <p className="suave">Si el antivirus avisa de ese archivo, no lo abras ni desactives la protección.</p>}
      {abierto && <p className="aviso">Esperando a que esté instalado… Se detecta solo.</p>}
      {error && <Fallo texto={error} />}
    </div>
  );
}
