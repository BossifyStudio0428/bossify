import { Composition } from "remotion";
import { Promo } from "./Promo";
import { FPS, TOTAL } from "./script";
export const Root = () => (
  <>
    <Composition id="Promo" component={Promo} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="PromoMusic" component={Promo} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{ music: true }} />
  </>
);
