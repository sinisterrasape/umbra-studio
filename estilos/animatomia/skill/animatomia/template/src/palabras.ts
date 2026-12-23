// Anclas a palabras de la locución. Módulo sin importaciones: los guiones lo importan («import { P } from "../palabras"»)
// sin crear un ciclo con src/guion.ts, que reexporta el guion activo.
/**
 * Momento anclado a una PALABRA de la locución: `en: P("pájaros")` → el segundo del plano en que se dice
 * (la 1.ª vez; `P("ojo", 2)` la 2.ª; `P("ojo", 1, 0.3)` 0,3 s después). Se resuelve con los tiempos por palabra
 * de la voz (public/audio/voz.json) al cargar src/tiempos.ts. Vale en cualquier `en` o `fin` del plano.
 * Así lo que nombra el narrador aparece justo cuando lo nombra, como en la referencia.
 */
const PALABRAS_ANCLADAS: { palabra: string; vez: number; ajuste: number }[] = [];
export const P = (palabra: string, vez = 1, ajuste = 0): number => {
  PALABRAS_ANCLADAS.push({ palabra, vez, ajuste });
  return -1000 - (PALABRAS_ANCLADAS.length - 1);
};
export const anclaPalabra = (n: number) => (n <= -1000 ? PALABRAS_ANCLADAS[-1000 - n] : undefined);
