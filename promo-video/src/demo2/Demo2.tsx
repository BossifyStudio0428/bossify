import React from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, sans } from "../ui";
import { BEATS, D2FPS, INTRO_LINES, OUTRO_LINE } from "./script";
import takeMain from "./v3.json";
import takeOpen from "./open.json";
import takeNo from "./no.json";
import vo from "./vo.json";

type Blur = { t0: number; t1: number; x: number; y: number; w: number; h: number };
type Take = { duration: number; cursor: number[][]; clicks: number[][]; markers: Record<string, number>; skips: number[][]; blur: Blur[]; frames: [number, string][] };
const TAKES: Record<string, Take> = { v3: takeMain as unknown as Take, open: takeOpen as unknown as Take, no: takeNo as unknown as Take };
const FRAME_DIR: Record<string, string> = { v3: "demo2/v3-frames", open: "demo2/open-frames", no: "demo2/no-frames" };
// Where each beat comes from (default: v2 from its own marker to the next beat's).
const SRC: Record<string, { take: string; from: string; to: string }> = {
  o1: { take: "open", from: "o1", to: "o2" }, // Bossify sign-in > Log in with TikTok Shop
  o2: { take: "open", from: "o2", to: "o3" }, // TikTok Shop Seller Centre authorize dialog (not authorized)
  o3: { take: "open", from: "o3", to: "end" }, // Seller Centre > Manage products
  // Reshoot: New Order with the English WhatsApp Live preview, Save & Send WhatsApp (blocked)
  b04: { take: "no", from: "b04", to: "b05" },
  b05: { take: "no", from: "b05", to: "b06" },
  b06: { take: "no", from: "b06", to: "end" },
};
const VO = vo as Record<string, number>;

const PX = 1.2; // recording CSS px -> video px
const WIN = { x: 160, y: 34, w: 1600, h: 900 };
const W = WIN.w / 1920;
const GAP = 0.22; // seconds of air after each line
// End card lasts as long as its voiceover (+ air).
const OUTRO = Math.max(150, Math.round(((vo as Record<string, number>).b99 ?? 4) * 30) + 50);
// The screen runs this many frames AHEAD of the voice, so what is said is already on screen.
const LEAD = 18;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Zoom per beat: closer on the key numbers.
// The camera stays still; it only pushes in on the key numbers.
const ZOOM: Record<string, number> = { b06: 1.35, b08: 1.4, b09: 1.35, b12: 1.3, b14: 1.35 };

type Piece = { take: string; src0: number; src1: number; from: number; frames: number; rate: number };
type BeatPlan = { id: string; chip: string; text: string; start: number; frames: number; rate: number; pieces: Piece[]; zoom: number };

/** Each beat: its slice of the recording minus page-load skips, sped to end with its line. */
function plan(): { beats: BeatPlan[]; total: number } {
  const ids = BEATS.map((b) => b.id);
  let t = 0;
  const beats: BeatPlan[] = BEATS.map((b, i) => {
    const src = SRC[b.id] ?? { take: "v3", from: b.id, to: ids[i + 1] ?? "end" };
    const TK = TAKES[src.take];
    const s = TK.markers[src.from];
    const e = TK.markers[src.to];
    // cut out the skips
    const ranges: [number, number][] = [];
    let cur = s;
    for (const [a, z] of TK.skips) {
      if (z <= cur || a >= e) continue;
      if (a > cur) ranges.push([cur, a]);
      cur = Math.max(cur, z);
    }
    if (cur < e) ranges.push([cur, e]);
    const visible = ranges.reduce((acc, [a, z]) => acc + (z - a), 0);
    const target = (VO[b.id] ?? 2) + GAP;
    // Never slow the screen down (slow motion looks laggy): speed up to fit the line,
    // and if the footage is shorter than the line, hold its last frame instead.
    const rate = clamp(visible / target, 1, 4);
    const moving = Math.round((visible / rate) * D2FPS);
    const frames = Math.max(moving, Math.ceil(target * D2FPS));
    const start = t;
    let f = start;
    // Piece lengths must add up to exactly the moving part: allot by cumulative
    // rounding so there is never a gap frame (a gap used to show the video's LAST
    // frame — the Google Play page — for one frame).
    let acc = 0;
    const pieces: Piece[] = ranges.map(([a, z], k) => {
      const prevEnd = Math.round((acc / visible) * moving);
      acc += z - a;
      const end = k === ranges.length - 1 ? moving : Math.round((acc / visible) * moving);
      const fr = Math.max(0, end - prevEnd);
      const p = { take: src.take, src0: a, src1: z, from: f, frames: fr, rate: fr > 0 ? ((z - a) * D2FPS) / fr : rate };
      f += fr;
      return p;
    }).filter((p) => p.frames > 0);
    if (frames > moving) {
      const last = pieces[pieces.length - 1];
      pieces.push({ take: src.take, src0: last.src1 - 0.001, src1: last.src1 - 0.001, from: f, frames: frames - moving, rate: 0 });
    }
    t += frames;
    return { id: b.id, chip: b.chip, text: b.vo, start, frames, rate, pieces, zoom: ZOOM[b.id] ?? 1 };
  });
  return { beats, total: t + OUTRO };
}
export const PLAN = plan();
// Intro length is defined below; keep this a function of it (intro overlaps main by 10 frames).
export const DEMO2_TOTAL_FN = (introFrames: number) => introFrames - 10 + PLAN.total;

function cursorAt(take: string, t: number): [number, number] {
  const c = TAKES[take].cursor;
  if (!c.length || t < c[0][0]) return [1300 * PX, 600 * PX];
  let lo = 0, hi = c.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m][0] <= t) lo = m; else hi = m - 1; }
  return [c[lo][1] * PX, c[lo][2] * PX];
}
/** Recorded screencast frame shown at source time t (exact, no video decoder). */
function frameAt(take: string, t: number): string {
  const fr = TAKES[take].frames;
  let lo = 0, hi = fr.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (fr[m][0] <= t) lo = m; else hi = m - 1; }
  return fr[lo][1];
}
/** Global frame -> source time of the recording. */
function srcAt(frame: number): { take: string; t: number } {
  let prev: Piece | null = null;
  for (const b of PLAN.beats) for (const p of b.pieces) {
    if (frame >= p.from && frame < p.from + p.frames) return { take: p.take, t: p.src0 + ((frame - p.from) / D2FPS) * p.rate };
    if (p.from + p.frames <= frame) prev = p;
  }
  // Only reachable after the last piece (under the end card): hold the nearest earlier frame.
  const hold = prev ?? PLAN.beats[0].pieces[0];
  return { take: hold.take, t: hold.src1 - 0.001 };
}
const cursorAtFrame = (f: number) => { const s = srcAt(f); return cursorAt(s.take, s.t); };
function zoomAt(frame: number): number {
  let prev = 1;
  for (const b of PLAN.beats) {
    if (frame < b.start) break;
    const k = interpolate(frame - b.start, [0, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
    prev = prev + (b.zoom - prev) * k;
    if (frame < b.start + b.frames) return prev;
    prev = b.zoom;
  }
  return prev;
}

const Cursor: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size * 1.4} viewBox="0 0 20 28" style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.35))" }}>
    <path d="M2 1 L2 22 L7.5 17 L11 26 L14.5 24.5 L11 15.8 L18 15.8 Z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

/**
 * Camera for every output frame, computed once in order: the target is the cursor,
 * followed by a critically-damped spring in OUTPUT time, so pans are smooth whatever
 * the playback speed and never jump at cuts. Deterministic, so parallel rendering is safe.
 */
const CAM: { x: number; y: number; z: number }[] = (() => {
  // Fixed focus per zoomed beat: where the cursor rests in the second half of that beat.
  const focus: Record<string, [number, number]> = {};
  for (const b of PLAN.beats) {
    if (b.zoom <= 1) continue;
    let sx = 0, sy = 0, n = 0;
    for (let f = b.start + Math.floor(b.frames * 0.5); f < b.start + b.frames; f++) { const [x, y] = cursorAtFrame(f); sx += x; sy += y; n++; }
    focus[b.id] = [sx / n, sy / n];
  }
  const out: { x: number; y: number; z: number }[] = [];
  let fx = 960, fy = 540;
  for (let f = 0; f < PLAN.total - OUTRO; f++) {
    const b = PLAN.beats.find((x) => f >= x.start && f < x.start + x.frames);
    const target = b && focus[b.id];
    if (target) { fx += (target[0] - fx) * 0.12; fy += (target[1] - fy) * 0.12; }
    out.push({ x: fx, y: fy, z: zoomAt(f) });
  }
  return out;
})();

const Screen: React.FC = () => {
  const f = Math.min(useCurrentFrame() + LEAD, PLAN.total - OUTRO - 1);
  const { take: tk, t } = srcAt(f);
  const cam = CAM[Math.min(f, CAM.length - 1)];
  const z = cam.z;
  const tx = clamp(960 - cam.x * z, 1920 - 1920 * z, 0);
  const ty = clamp(540 - cam.y * z, 1080 - 1080 * z, 0);
  const [cx, cy] = cursorAt(tk, t);
  const clicks = TAKES[tk].clicks.filter((c) => t - c[0] >= 0 && t - c[0] < 0.5);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `scale(${W})` }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${z})` }}>
        <Img src={staticFile(`${FRAME_DIR[tk]}/${frameAt(tk, t)}`)} style={{ width: 1920, height: 1080, display: "block" }} />
        {TAKES[tk].blur.filter((b) => t >= b.t0 && t <= b.t1).map((b, i) => (
          <div key={i} style={{ position: "absolute", left: b.x * PX, top: b.y * PX, width: b.w * PX, height: b.h * PX, borderRadius: 8, backdropFilter: "blur(14px)", background: "rgba(235,235,240,0.55)" }} />
        ))}
      </div>
      {clicks.map((c, i) => {
        const k = (t - c[0]) / 0.5;
        return <div key={i} style={{ position: "absolute", left: c[1] * PX * z + tx - 40, top: c[2] * PX * z + ty - 40, width: 80, height: 80, borderRadius: "50%", border: `5px solid ${C.purple}`, opacity: 1 - k, transform: `scale(${0.3 + k})` }} />;
      })}
      <div style={{ position: "absolute", left: cx * z + tx - 3, top: cy * z + ty - 2, transform: `scale(${clicks.length ? 0.88 : 1})`, transformOrigin: "0 0" }}>
        <Cursor size={30 * Math.max(1, z * 0.9)} />
      </div>
    </div>
  );
};

/** 3-frame fade-in on every voice clip, so no clip starts with a click. */
const VO_FADE = (af: number) => interpolate(af, [0, 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const Caption: React.FC<{ b: BeatPlan }> = ({ b }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 5, b.frames - 3, b.frames], [0, 1, 1, 0.6], { extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: WIN.y + WIN.h + 12, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 20, fontFamily: sans, opacity: o }}>
      <div style={{ flexShrink: 0, background: C.purple, color: "#fff", fontWeight: 800, fontSize: 24, padding: "9px 20px", borderRadius: 999 }}>{b.chip}</div>
      <div style={{ maxWidth: 1350, fontSize: 28, fontWeight: 600, color: C.ink, lineHeight: 1.25 }}>{b.text}</div>
    </div>
  );
};

const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (d: number) => spring({ frame: f - d, fps, config: { damping: 14, stiffness: 150 } });
  const a = sp(2), b = sp(10), c = sp(18), d = sp(28);
  const rise = (p: number): React.CSSProperties => ({ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 34}px)` });
  return (
    <AbsoluteFill style={{ background: C.bg, alignItems: "center", justifyContent: "center", fontFamily: sans, opacity: interpolate(f, [0, 8], [0, 1], { extrapolateRight: "clamp" }) }}>
      <Img src={staticFile("logo.png")} style={{ width: 180, height: 179, transform: `scale(${a})` }} />
      <div style={{ ...rise(b), fontSize: 120, fontWeight: 800, color: C.ink, letterSpacing: -5, marginTop: 4 }}>Bossify</div>
      <div style={{ ...rise(c), fontSize: 54, fontWeight: 700, color: C.purple }}>Know what you actually keep.</div>
      <div style={{ ...rise(c), fontSize: 32, fontWeight: 500, color: "rgba(26,18,37,0.6)", marginTop: 10 }}>Manage your shop like a boss.</div>
      <div style={{ ...rise(d), display: "flex", gap: 22, marginTop: 52 }}>
        <div style={{ fontSize: 34, fontWeight: 700, color: "#fff", background: C.purple, padding: "20px 46px", borderRadius: 999 }}>Start free on the web</div>
        <div style={{ fontSize: 34, fontWeight: 700, color: "#fff", background: C.ink, padding: "20px 46px", borderRadius: 999 }}>Android app on Google Play</div>
      </div>
      <div style={{ ...rise(d), position: "absolute", bottom: 56, fontSize: 28, fontWeight: 700, letterSpacing: 3, color: "rgba(26,18,37,0.45)" }}>by ZH Studio</div>
    </AbsoluteFill>
  );
};

// ---------- Problem intro (before any Bossify screen) ----------
const INTRO_PLAN = (() => {
  let t = 8;
  const lines = INTRO_LINES.map((l) => {
    const start = t;
    t += Math.round(((VO[l.id] ?? 3) + 0.3) * D2FPS);
    return { ...l, start };
  });
  return { lines, frames: t + 10 };
})();
export const INTRO_FRAMES = INTRO_PLAN.frames;
export const DEMO2_TOTAL = DEMO2_TOTAL_FN(INTRO_FRAMES);

const COSTS = ["Product cost", "Platform fees", "Shipping", "Packaging", "Ads"];

const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [l1, l2, l3] = INTRO_PLAN.lines;
  // smooth ease-out fades (no spring overshoot, nothing pops in)
  const sp = (d: number, len = 16) => interpolate(f - d, [0, len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  void fps;
  const head = sp(l1.start);
  const sales = sp(l1.start + 22, 20);
  const q = sp(l2.start + 120);
  const brand = sp(l3.start, 18);
  const part1Out = interpolate(f, [l3.start - 6, l3.start + 6], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exit = interpolate(f, [INTRO_FRAMES - 10, INTRO_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // once costs start, the sales figure gets "eaten": dims and strikes through
  const eaten = interpolate(f, [l2.start + 10, l2.start + 110], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1300px 900px at 50% 40%, #33176b 0%, ${C.ink} 72%)`, fontFamily: sans, opacity: exit }}>
      <AbsoluteFill style={{ opacity: part1Out, alignItems: "center" }}>
        <div style={{ marginTop: 150, fontSize: 64, fontWeight: 800, color: "#fff", letterSpacing: -1.5, opacity: head, transform: `translateY(${(1 - head) * 30}px)` }}>Selling on TikTok Shop?</div>
        <div style={{ marginTop: 50, opacity: sales, transform: `translateY(${(1 - sales) * 18}px)`, textAlign: "center" }}>
          <div style={{ fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.6)", letterSpacing: 3 }}>SALES</div>
          <div style={{ position: "relative", fontSize: 150, fontWeight: 800, color: `rgba(255,255,255,${1 - 0.55 * eaten})`, letterSpacing: -5 }}>
            RM 1,422.00
            {eaten > 0.02 && <div style={{ position: "absolute", left: 0, top: "52%", height: 10, borderRadius: 6, background: "#F87171", width: `${eaten * 100}%` }} />}
          </div>
        </div>
        <div style={{ display: "flex", gap: 18, marginTop: 46 }}>
          {COSTS.map((c, i) => {
            const p = sp(l2.start + 14 + i * 16, 14);
            return <div key={c} style={{ opacity: p, transform: `translateY(${(1 - p) * 16}px)`, fontSize: 32, fontWeight: 700, color: "#FCA5A5", background: "rgba(248,113,113,0.12)", border: "2px solid rgba(248,113,113,0.45)", padding: "14px 26px", borderRadius: 999 }}>− {c}</div>;
          })}
        </div>
        <div style={{ marginTop: 64, fontSize: 70, fontWeight: 800, color: "#C4B5FD", letterSpacing: -1.5, opacity: q, transform: `translateY(${(1 - q) * 30}px)` }}>How much do you actually keep?</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: Math.min(1, brand * 1.4) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 34, transform: `scale(${0.8 + 0.2 * brand})` }}>
          <div style={{ width: 170, height: 170, borderRadius: 40, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Img src={staticFile("logo.png")} style={{ width: 128, height: 127 }} />
          </div>
          <div style={{ fontSize: 150, fontWeight: 800, color: "#fff", letterSpacing: -6 }}>Bossify</div>
        </div>
      </AbsoluteFill>
      {INTRO_PLAN.lines.map((l) => (
        <Sequence key={l.id} from={l.start}><Audio src={staticFile(`demo2/vo/${l.id}.mp3`)} volume={VO_FADE} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const Demo2: React.FC = () => (
  <AbsoluteFill>
    <Sequence from={INTRO_FRAMES - 10}><Main /></Sequence>
    <Sequence durationInFrames={INTRO_FRAMES}><Intro /></Sequence>
    <Audio src={staticFile("demo2/music.wav")} volume={(f) => interpolate(f, [0, 20, DEMO2_TOTAL - OUTRO, DEMO2_TOTAL - OUTRO + 30], [0, 0.12, 0.12, 0.22], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
  </AbsoluteFill>
);

const Main: React.FC = () => {
  const outroAt = PLAN.total - OUTRO;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(135deg, #EFEAFB 0%, ${C.bg} 45%, #E9E3FA 100%)` }}>
      <div style={{ position: "absolute", left: WIN.x - 2, top: WIN.y - 2, width: WIN.w + 4, height: WIN.h + 4, borderRadius: 22, background: "#fff", boxShadow: "0 40px 100px rgba(40,15,90,0.25), 0 8px 24px rgba(26,18,37,0.1)" }} />
      <div style={{ position: "absolute", left: WIN.x, top: WIN.y, width: WIN.w, height: WIN.h, borderRadius: 20, overflow: "hidden" }}>
        <Sequence durationInFrames={outroAt + 14}><Screen /></Sequence>
      </div>
      {PLAN.beats.map((b) => (
        <React.Fragment key={b.id}>
          <Sequence from={b.start} durationInFrames={b.frames}><Caption b={b} /></Sequence>
          <Sequence from={b.start}><Audio src={staticFile(`demo2/vo/${b.id}.mp3`)} volume={VO_FADE} /></Sequence>
        </React.Fragment>
      ))}
      <Sequence from={outroAt} durationInFrames={OUTRO}>
        <Outro />
        <Sequence from={14}><Audio src={staticFile(`demo2/vo/${OUTRO_LINE.id}.mp3`)} volume={VO_FADE} /></Sequence>
      </Sequence>
    </AbsoluteFill>
  );
};
