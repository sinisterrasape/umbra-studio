import { useEffect, useState } from 'react';

const IMAGEN = /\.(jpe?g|png|webp)$/i;
const CLIP = /\.(mp4|mov|webm|mkv|m4v)$/i;
/** Igual que MAX_CLIP + margen en el servidor (ingest/entrada.ts). */
const MAX_SEG = 10.55;

export const esMedio = (f: File) => IMAGEN.test(f.name) || CLIP.test(f.name);

/** Imagen, o clip reproduciéndose en bucle, tal y como lo va a usar el vídeo. */
export function VistaMedio({ src, nombre, onDatos }: { src: string; nombre: string; onDatos?: (d: { ancho: number; alto: number; seg?: number }) => void }) {
  const [fallo, setFallo] = useState(false);
  useEffect(() => setFallo(false), [src]);
  if (fallo) return <p className="aviso">El navegador no puede mostrar este archivo, pero Umbra sí puede usarlo.</p>;
  return (
    <div className="vista-medio">
      {IMAGEN.test(nombre)
        ? <img src={src} alt="Imagen del vídeo" onError={() => setFallo(true)} onLoad={(e) => onDatos?.({ ancho: e.currentTarget.naturalWidth, alto: e.currentTarget.naturalHeight })} />
        : <video src={src} autoPlay loop muted playsInline onError={() => setFallo(true)} onLoadedMetadata={(e) => onDatos?.({ ancho: e.currentTarget.videoWidth, alto: e.currentTarget.videoHeight, seg: e.currentTarget.duration })} />}
    </div>
  );
}

/** Vista previa del archivo elegido, antes de subirlo. Avisa si el clip es demasiado largo. */
export function VistaArchivo({ archivo, onValido }: { archivo: File; onValido: (ok: boolean) => void }) {
  const [src, setSrc] = useState('');
  const [datos, setDatos] = useState<{ ancho: number; alto: number; seg?: number } | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(archivo);
    setSrc(u);
    setDatos(null);
    return () => URL.revokeObjectURL(u);
  }, [archivo]);
  if (!src) return null;
  const largo = Number.isFinite(datos?.seg) && datos!.seg! > MAX_SEG;
  return (
    <>
      <VistaMedio src={src} nombre={archivo.name} onDatos={(d) => { setDatos(d); onValido(!(Number.isFinite(d.seg) && d.seg! > MAX_SEG)); }} />
      <p className={largo ? 'error' : 'suave'}>
        {largo ? `El clip dura ${datos!.seg!.toFixed(1)} s: el máximo es 10 s (es el bucle que se repite).`
          : <>Esto es lo que se verá en el vídeo: <b>{archivo.name}</b>{datos ? ` · ${datos.ancho}×${datos.alto}${Number.isFinite(datos.seg) ? ` · clip de ${datos.seg!.toFixed(1)} s` : ' · imagen'}` : ''}</>}
      </p>
    </>
  );
}
