import { Composition } from "remotion";
import { Prueba, Short } from "./Prueba";
import { FPS, MEDIDAS, TOTAL_LARGO, TOTAL_SHORT } from "./tiempos";

// «Prueba» = vídeo largo 16:9 (GUION) · «Short» = vertical 9:16 (SHORT). `sinVoz`: solo música y efectos
// (la base de los doblajes, out/bed.wav y out/bed_short.wav).
export const RemotionRoot = () => (
  <>
    <Composition id="Prueba" component={Prueba} durationInFrames={TOTAL_LARGO} fps={FPS} width={MEDIDAS.largo.ancho} height={MEDIDAS.largo.alto} defaultProps={{ sinVoz: false }} />
    <Composition id="Short" component={Short} durationInFrames={Math.max(TOTAL_SHORT, 1)} fps={FPS} width={MEDIDAS.short.ancho} height={MEDIDAS.short.alto} defaultProps={{ sinVoz: false }} />
  </>
);
