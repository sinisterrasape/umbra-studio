import { Composition } from "remotion";
import { Prueba } from "./Prueba";
import { FPS, TOTAL } from "./tiempos";

export const RemotionRoot = () => (
  <Composition id="Prueba" component={Prueba} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
);
