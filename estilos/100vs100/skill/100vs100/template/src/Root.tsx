import { Composition } from "remotion";
import { FPS, MAIN_TIMELINE, SHORT_TIMELINE } from "./story/timeline";
import { Video } from "./Video";

export const RemotionRoot = () => {
  return (
    <>
      <Composition id="VideoCompleto" component={Video} durationInFrames={MAIN_TIMELINE.total} fps={FPS} width={1920} height={1080} defaultProps={{ variant: "main" as const }} />
      <Composition id="Short" component={Video} durationInFrames={SHORT_TIMELINE.total} fps={FPS} width={1080} height={1920} defaultProps={{ variant: "short" as const }} />
    </>
  );
};
