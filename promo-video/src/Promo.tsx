import React from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, C, Caption, Scene, Shot, mono, sans } from "./ui";
import { SCENES as S, VO } from "./script";
import voReady from "./vo.json";

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const roll = interpolate(f, [48, 82], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const value = 505 - (505 - 102.1) * roll;
  const pop = spring({ frame: f - 2, fps, config: { damping: 12, stiffness: 150 } });
  const land = spring({ frame: f - 82, fps, config: { damping: 9, stiffness: 220, mass: 0.7 } });
  const shake = f > 48 && f < 82 ? Math.sin(f * 2.3) * 5 : 0;
  const label = (txt: string, o: number) => (
    <div style={{ position: "absolute", left: 0, right: 0, top: 600, textAlign: "center", fontFamily: sans, fontWeight: 700, fontSize: 66, color: "rgba(255,255,255,0.78)", opacity: o, letterSpacing: -1 }}>{txt}</div>
  );
  const tag = spring({ frame: f - 92, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(900px 900px at 50% 42%, #3b1d7a 0%, ${C.ink} 70%)` }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 400, textAlign: "center", opacity: Math.min(1, pop * 2), transform: `scale(${0.7 + 0.3 * pop})` }}>
        <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 58, color: C.ink, background: "#fff", padding: "20px 44px", borderRadius: 999 }}>TikTok Shop sellers</span>
      </div>
      {label("Your shop sold this month",interpolate(f, [0, 8, 46, 54], [0, 1, 1, 0], { extrapolateRight: "clamp" }))}
      {label("…but you only kept", interpolate(f, [52, 62], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))}
      <div style={{ position: "absolute", left: 0, right: 0, top: 720, textAlign: "center", fontFamily: mono, fontWeight: 800, fontSize: 178, letterSpacing: -6, color: `rgb(${255 - 88 * roll},${255 - 116 * roll},${255 - 5 * roll})`, transform: `translateX(${shake}px) scale(${(0.6 + 0.4 * pop) * (0.9 + 0.1 * (f > 82 ? land : 1))})`, opacity: Math.min(1, pop * 2) }}>
        RM {value.toFixed(2)}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1010, textAlign: "center", opacity: Math.min(1, tag * 1.5), transform: `translateY(${(1 - tag) * 40}px)` }}>
        <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 60, color: "#fff", background: C.purple, padding: "18px 40px", borderRadius: 999 }}>Sales ≠ profit.</span>
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (d: number) => spring({ frame: f - d, fps, config: { damping: 12, stiffness: 150 } });
  const a = sp(2), b = sp(12), c = sp(22), d = sp(36);
  const rise = (p: number): React.CSSProperties => ({ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 50}px)` });
  return (
    <AbsoluteFill style={{ alignItems: "center", fontFamily: sans }}>
      <Img src={staticFile("logo.png")} style={{ marginTop: 470, width: 320, height: 318, transform: `scale(${a}) rotate(${(1 - a) * -20}deg)` }} />
      <div style={{ ...rise(b), fontSize: 150, fontWeight: 800, color: C.ink, letterSpacing: -6, marginTop: 10 }}>Bossify</div>
      <div style={{ ...rise(c), fontSize: 62, fontWeight: 700, color: C.purple, letterSpacing: -1.5, marginTop: 6 }}>Know your real profit.</div>
      <div style={{ opacity: Math.min(1, d * 1.5), marginTop: 90, fontSize: 46, fontWeight: 700, color: "#fff", background: C.ink, padding: "26px 56px", borderRadius: 999, transform: `scale(${0.8 + 0.2 * d + Math.sin(f / 8) * 0.012})` }}>Google Play  ·  Web</div>
      <div style={{ ...rise(d), marginTop: 30, fontSize: 38, fontWeight: 500, color: "rgba(26,18,37,0.6)" }}>One account on your phone and computer</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1500, textAlign: "center", fontSize: 36, fontWeight: 700, letterSpacing: 3, color: "rgba(26,18,37,0.5)", opacity: Math.min(1, sp(46) * 1.5) }}>by ZH Studio</div>
    </AbsoluteFill>
  );
};

export const Promo: React.FC<{ music?: boolean }> = ({ music = false }) => {
  // Music version carries no voiceover; voiceover version carries no music.
  const ready = music ? [] : (voReady as string[]);
  return (
    <AbsoluteFill>
      <Backdrop />

      <Sequence from={S.tiktok.from} durationInFrames={S.tiktok.dur}>
        <Scene dur={S.tiktok.dur}>
          {/* tiktok.jpg 1080x2264 */}
          <Shot src="tiktok.jpg" w={1080} h={2264} y0={150} y1={1690} anchorY={640}
            keys={[{ f: 0, cx: 540, cy: 760, vw: 1560 }, { f: 22, cx: 540, cy: 760, vw: 1520 }, { f: 52, cx: 540, cy: 640, vw: 1240 }, { f: 95, cx: 540, cy: 650, vw: 1200 }]}
            marks={[{ type: "box", x: 412, y: 702, w: 256, h: 78, at: 50 }]} />
          <Caption text="*TikTok *Shop orders sync automatically" sub="Connect once. Orders, costs and stock flow in." />
        </Scene>
      </Sequence>
      <Sequence from={S.profit.from} durationInFrames={S.profit.dur}>
        <Scene dur={S.profit.dur}>
          {/* dashboard.jpg 663x1460: header + Real Profit card, then the cost breakdown */}
          <Sequence durationInFrames={92}>
            <Shot src="dashboard.jpg" w={663} h={1460} y1={706} anchorY={640}
              keys={[{ f: 0, cx: 331, cy: 360, vw: 800 }, { f: 30, cx: 331, cy: 380, vw: 780 }, { f: 62, cx: 300, cy: 470, vw: 640 }, { f: 92, cx: 300, cy: 480, vw: 620 }]}
              marks={[{ type: "box", x: 44, y: 466, w: 296, h: 76, at: 58 }]} />
          </Sequence>
          <Sequence from={92}>
            <Scene dur={999}>
              <Shot src="dashboard.jpg" w={663} h={1460} y0={1166} y1={1456} anchorY={700}
                keys={[{ f: 0, cx: 331, cy: 1311, vw: 760 }, { f: 58, cx: 331, cy: 1311, vw: 720 }]} />
            </Scene>
          </Sequence>
          <Sequence durationInFrames={92}><Caption text="See your *real *profit" sub="Not just sales. What you actually keep." /></Sequence>
          <Sequence from={92}><Caption text="Every *cost counted" sub="Product, fees, shipping, expenses" at={4} /></Sequence>
        </Scene>
      </Sequence>

      <Sequence from={S.inventory.from} durationInFrames={S.inventory.dur}>
        <Scene dur={S.inventory.dur}>
          {/* inventory.jpg 1080x2171 */}
          <Shot src="inventory.jpg" w={1080} h={2171} y1={2010} anchorY={640}
            keys={[{ f: 0, cx: 540, cy: 900, vw: 1500 }, { f: 22, cx: 540, cy: 960, vw: 1460 }, { f: 56, cx: 540, cy: 1640, vw: 1180 }, { f: 105, cx: 540, cy: 1680, vw: 1130 }]}
            marks={[{ type: "box", x: 668, y: 1606, w: 180, h: 108, at: 54 }, { type: "tap", x: 764, y: 1880, at: 78 }]} />
          <Caption text="Stock, cost & *profit per product" sub="Low-stock and losing-money alerts" />
        </Scene>
      </Sequence>

      <Sequence from={S.orders.from} durationInFrames={S.orders.dur}>
        <Scene dur={S.orders.dur}>
          {/* orders.jpg 918x1900: full list first, then close on Send Receipt */}
          <Sequence durationInFrames={72}>
            <Shot src="orders.jpg" w={918} h={1900} anchorY={640}
              keys={[{ f: 0, cx: 459, cy: 620, vw: 1320 }, { f: 20, cx: 459, cy: 660, vw: 1280 }, { f: 72, cx: 459, cy: 1180, vw: 1120 }]} />
          </Sequence>
          <Sequence from={72}>
            <Scene dur={999}>
              <Shot src="orders.jpg" w={918} h={1900} y0={1300} anchorY={640}
                keys={[{ f: 0, cx: 459, cy: 1600, vw: 1160 }, { f: 16, cx: 459, cy: 1600, vw: 1140 }, { f: 44, cx: 540, cy: 1690, vw: 980 }, { f: 78, cx: 540, cy: 1700, vw: 950 }]}
                marks={[{ type: "tap", x: 694, y: 1834, at: 40 }]} />
            </Scene>
          </Sequence>
          <Sequence durationInFrames={72}><Caption text="TikTok or *manual orders" sub="Key in walk-in and chat orders yourself" /></Sequence>
          <Sequence from={72}><Caption text="*WhatsApp message in one tap" sub="Send the order receipt instantly" at={4} /></Sequence>
        </Scene>
      </Sequence>

      <Sequence from={S.reports.from} durationInFrames={S.reports.dur}>
        <Scene dur={S.reports.dur}>
          {/* reports.jpg 744x1460 */}
          <Shot src="reports.jpg" w={744} h={1460} anchorY={640}
            keys={[{ f: 0, cx: 372, cy: 420, vw: 900 }, { f: 20, cx: 372, cy: 440, vw: 880 }, { f: 80, cx: 372, cy: 1130, vw: 800 }, { f: 110, cx: 372, cy: 1150, vw: 790 }]}
            marks={[{ type: "tap", x: 372, y: 1146, at: 80 }]} />
          <Caption text="*7 PDF reports, one tap" sub="Sales · Profit · Stock · P&L and more" />
        </Scene>
      </Sequence>

      <Sequence from={S.end.from} durationInFrames={S.end.dur}><Scene dur={9999}><End /></Scene></Sequence>

      <Sequence durationInFrames={S.hook.dur + 6}><Scene dur={S.hook.dur + 6} enter={false}><Hook /></Scene></Sequence>

      {music && <Audio src={staticFile("music.wav")} volume={0.9} />}
      {VO.filter((v) => ready.includes(v.id)).map((v) => (
        <Sequence key={v.id} from={v.at}><Audio src={staticFile(`vo/${v.id}.mp3`)} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
