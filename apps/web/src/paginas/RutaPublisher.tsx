import { Audios } from './Audios';
import { Publicar } from './Publicar';
import { Publisher } from './Publisher';

/** Qué pantalla de Publisher toca. partes: lo que sigue a «#/publisher/». */
export function RutaPublisher({ partes: [que, a, b, dia, canal] }: { partes: string[] }) {
  if (que === 'audios' && a) return <Audios key={a} id={a} />;
  if (que === 'publicar' && b) return <Publicar key={`${a}/${b}/${dia}/${canal}`} proyecto={decodeURIComponent(a)} formato={b} dia={dia} canal={canal} />;
  return <Publisher pestana={que} />;
}
