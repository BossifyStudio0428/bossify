import { Composition } from "remotion";
import { Promo } from "./Promo";
import { FPS, TOTAL } from "./script";
import { Demo } from "./demo/Demo";
import { DEMO_TOTAL, DFPS } from "./demo/script";
import { Demo2, DEMO2_TOTAL } from "./demo2/Demo2";
import { D2FPS } from "./demo2/script";
export const Root = () => (
  <>
    <Composition id="Promo" component={Promo} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="PromoMusic" component={Promo} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{ music: true }} />
    <Composition id="Demo" component={Demo} durationInFrames={DEMO_TOTAL} fps={DFPS} width={1920} height={1080} />
    <Composition id="Demo2" component={Demo2} durationInFrames={DEMO2_TOTAL} fps={D2FPS} width={1920} height={1080} />
  </>
);
