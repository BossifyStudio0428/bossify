import React from "react";
import { AbsoluteFill, Audio, Easing, Html5Video, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, sans } from "../ui";
import { DFPS, INTRO, INTRO_VO, OUTRO, OUTRO_VO, SEGS, XFADE, timeline, type Seg } from "./script";
import take1 from "./take1.json";
import take2 from "./take2.json";
import voReady from "./vo.json";

type Take = { duration: number; cursor: number[][]; clicks: number[][]; markers: Record<string, number>; whatsapp: string | null };
const TAKES: Record<string, Take> = { take1: take1 as Take, take2: take2 as Take };
const ready = voReady as Record<string, number>; // id -> seconds

// Recording: CSS px of a 1600x900 viewport, video is 1920x1080 (x1.2).
const PX = 1.2;
// The app window on screen.
const WIN = { x: 160, y: 36, w: 1600, h: 900 };
const W = WIN.w / 1920;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = Easing.bezier(0.65, 0, 0.35, 1);

function cursorAt(tk: Take, t: number): [number, number] {
  const c = tk.cursor;
  if (!c.length || t < c[0][0]) return [1400 * PX, 500 * PX];
  let lo = 0, hi = c.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (c[mid][0] <= t) lo = mid; else hi = mid - 1;
  }
  return [c[lo][1] * PX, c[lo][2] * PX];
}
/** Lazy camera target: average of where the cursor was over the last ~0.9s. */
function focusAt(tk: Take, t: number): [number, number] {
  let x = 0, y = 0;
  const n = 10;
  for (let i = 0; i < n; i++) {
    const [cx, cy] = cursorAt(tk, t - 0.9 + (0.9 * i) / (n - 1));
    x += cx; y += cy;
  }
  return [x / n, y / n];
}

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `linear-gradient(135deg, #EFEAFB 0%, ${C.bg} 45%, #E9E3FA 100%)` }}>
      <div style={{ position: "absolute", left: -300 + Math.sin(f / 90) * 60, top: -300, width: 1100, height: 1100, borderRadius: "50%", background: "rgba(124,58,237,0.16)", filter: "blur(160px)" }} />
      <div style={{ position: "absolute", right: -300, bottom: -400 + Math.cos(f / 80) * 60, width: 1100, height: 1100, borderRadius: "50%", background: "rgba(59,91,255,0.12)", filter: "blur(160px)" }} />
    </AbsoluteFill>
  );
};

const Cursor: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size * 1.4} viewBox="0 0 20 28" style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.35))" }}>
    <path d="M2 1 L2 22 L7.5 17 L11 26 L14.5 24.5 L11 15.8 L18 15.8 Z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

const SegView: React.FC<{ seg: Seg; dur: number }> = ({ seg, dur }) => {
  const f = useCurrentFrame();
  const tk = TAKES[seg.take];
  const t = seg.from + (f / DFPS) * seg.rate; // source seconds
  const zin = interpolate(f, [8, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: smooth });
  const zout = interpolate(f, [dur - 30, dur - 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: smooth });
  const z = 1 + (seg.zoom - 1) * zin * (1 - zout);
  const [fx, fy] = focusAt(tk, t);
  const tx = clamp(960 - fx * z, 1920 - 1920 * z, 0);
  const ty = clamp(540 - fy * z, 1080 - 1080 * z, 0);
  const [cx, cy] = cursorAt(tk, t);
  const clicks = tk.clicks.filter((c) => t - c[0] >= 0 && t - c[0] < 0.6);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `scale(${W})` }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${z})` }}>
          <Html5Video src={staticFile(`demo/${seg.take}.mp4`)} startFrom={Math.round(seg.from * DFPS)} playbackRate={seg.rate} muted style={{ width: 1920, height: 1080 }} />
        </div>
        {clicks.map((c, i) => {
          const k = (t - c[0]) / 0.6;
          const x = c[1] * PX * z + tx, y = c[2] * PX * z + ty;
          return <div key={i} style={{ position: "absolute", left: x - 40, top: y - 40, width: 80, height: 80, borderRadius: "50%", border: `5px solid ${C.purple}`, opacity: 1 - k, transform: `scale(${0.3 + k * 1.1})` }} />;
        })}
        <div style={{ position: "absolute", left: cx * z + tx - 3, top: cy * z + ty - 2, transform: `scale(${clicks.length ? 0.88 : 1})`, transformOrigin: "0 0" }}>
          <Cursor size={30 * Math.max(1, z * 0.9)} />
        </div>
      </div>
    </div>
  );
};

const WhatsAppCard: React.FC<{ text: string; dur: number }> = ({ text, dur }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - 6, fps, config: { damping: 15, stiffness: 140 } });
  const out = interpolate(f, [dur - 70, dur - 50], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", right: 70, top: 120, width: 520, opacity: Math.min(1, p * 1.5) * (1 - out), transform: `translateX(${(1 - p) * 120 + out * 60}px)`, fontFamily: sans }}>
      <div style={{ borderRadius: 28, overflow: "hidden", boxShadow: "0 40px 90px rgba(20,10,40,0.35)", background: "#ECE5DD" }}>
        <div style={{ background: "#075E54", color: "#fff", padding: "22px 26px", display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", background: "#25D366", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 800 }}>M</div>
          <div>
            <div style={{ fontSize: 26, fontWeight: 700 }}>Melissa Chong</div>
            <div style={{ fontSize: 19, opacity: 0.8 }}>WhatsApp · message ready to send</div>
          </div>
        </div>
        <div style={{ padding: 26 }}>
          <div style={{ background: "#DCF8C6", borderRadius: 18, padding: "18px 22px", fontSize: 22, lineHeight: 1.45, color: "#111", whiteSpace: "pre-wrap", boxShadow: "0 1px 1px rgba(0,0,0,0.12)" }}>{text.trim()}</div>
        </div>
      </div>
    </div>
  );
};

/** Bottom caption: scene title chip + subtitle split into sentences timed across the VO. */
const Caption: React.FC<{ title: string; vo: string; voSec: number; dur: number }> = ({ title, vo, voSec, dur }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chip = spring({ frame: f - 4, fps, config: { damping: 16 } });
  const parts = vo.match(/[^.?!:]+[.?!:]?/g)?.map((s) => s.trim()).filter(Boolean) ?? [vo];
  const words = parts.map((p) => p.split(/\s+/).length);
  const total = words.reduce((a, b) => a + b, 0);
  const tSec = (f - 8) / fps;
  let acc = 0, idx = -1;
  for (let i = 0; i < parts.length; i++) {
    const s = (acc / total) * voSec;
    acc += words[i];
    if (tSec >= s) idx = i;
  }
  const show = idx >= 0 && tSec < voSec + 0.6 && f < dur - 6;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: WIN.y + WIN.h + 14, height: 1080 - (WIN.y + WIN.h + 14), display: "flex", alignItems: "center", justifyContent: "center", gap: 22, fontFamily: sans }}>
      <div style={{ flexShrink: 0, opacity: chip, transform: `translateY(${(1 - chip) * 20}px)`, background: C.purple, color: "#fff", fontWeight: 800, fontSize: 26, padding: "10px 22px", borderRadius: 999 }}>{title}</div>
      <div style={{ maxWidth: 1180, fontSize: 30, fontWeight: 600, color: C.ink, lineHeight: 1.25, opacity: show ? 1 : 0 }}>{show ? parts[idx] : ""}</div>
    </div>
  );
};

const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = spring({ frame: f - 4, fps, config: { damping: 12, stiffness: 140 } });
  const b = spring({ frame: f - 16, fps, config: { damping: 14 } });
  const c = spring({ frame: f - 28, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at 50% 45%, #3b1d7a 0%, ${C.ink} 75%)`, alignItems: "center", justifyContent: "center", fontFamily: sans }}>
      <div style={{ display: "flex", alignItems: "center", gap: 36, transform: `scale(${0.85 + 0.15 * a})`, opacity: Math.min(1, a * 1.5) }}>
        <div style={{ width: 170, height: 170, borderRadius: 40, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Img src={staticFile("logo.png")} style={{ width: 130, height: 129 }} />
        </div>
        <div style={{ fontSize: 150, fontWeight: 800, color: "#fff", letterSpacing: -6 }}>Bossify</div>
      </div>
      <div style={{ marginTop: 36, fontSize: 48, fontWeight: 700, color: "#C4B5FD", opacity: b, transform: `translateY(${(1 - b) * 30}px)` }}>Real profit tracking for TikTok Shop sellers</div>
      <div style={{ marginTop: 26, fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.6)", letterSpacing: 4, opacity: c }}>PRODUCT DEMO</div>
    </AbsoluteFill>
  );
};

const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (d: number) => spring({ frame: f - d, fps, config: { damping: 13, stiffness: 140 } });
  const a = sp(4), b = sp(14), c = sp(26), d = sp(38);
  const rise = (p: number): React.CSSProperties => ({ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 40}px)` });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", fontFamily: sans }}>
      <Img src={staticFile("logo.png")} style={{ width: 200, height: 199, transform: `scale(${a})` }} />
      <div style={{ ...rise(b), fontSize: 120, fontWeight: 800, color: C.ink, letterSpacing: -5 }}>Bossify</div>
      <div style={{ ...rise(c), fontSize: 52, fontWeight: 700, color: C.purple }}>Know your real profit.</div>
      <div style={{ ...rise(d), marginTop: 50, fontSize: 38, fontWeight: 700, color: "#fff", background: C.ink, padding: "22px 52px", borderRadius: 999 }}>Google Play  ·  Web</div>
      <div style={{ ...rise(d), marginTop: 24, fontSize: 30, fontWeight: 500, color: "rgba(26,18,37,0.6)" }}>One account on your phone and computer</div>
      <div style={{ position: "absolute", bottom: 60, fontSize: 28, fontWeight: 700, letterSpacing: 3, color: "rgba(26,18,37,0.45)", opacity: d }}>by ZH Studio</div>
    </AbsoluteFill>
  );
};

const Fade: React.FC<{ dur: number; children: React.ReactNode; fadeOut?: boolean }> = ({ dur, children, fadeOut = true }) => {
  const f = useCurrentFrame();
  const o = Math.min(
    interpolate(f, [0, XFADE], [0, 1], { extrapolateRight: "clamp" }),
    fadeOut ? interpolate(f, [dur - XFADE, dur], [1, 0], { extrapolateLeft: "clamp" }) : 1,
  );
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

export const Demo: React.FC = () => {
  const tl = timeline();
  const last = tl[tl.length - 1];
  const outroAt = last.start + last.dur - XFADE;
  const voSec = (id: string, text: string) => ready[id] ?? text.split(/\s+/).length / 2.6;
  return (
    <AbsoluteFill>
      <Backdrop />
      {/* app window */}
      <Sequence from={INTRO - XFADE} durationInFrames={outroAt - INTRO + 2 * XFADE}>
        <Fade dur={outroAt - INTRO + 2 * XFADE}>
          <div style={{ position: "absolute", left: WIN.x - 2, top: WIN.y - 2, width: WIN.w + 4, height: WIN.h + 4, borderRadius: 22, background: "#fff", boxShadow: "0 50px 120px rgba(40,15,90,0.28), 0 10px 30px rgba(26,18,37,0.12)" }} />
        </Fade>
      </Sequence>
      {tl.map(({ seg, start, dur }) => (
        <Sequence key={seg.id} from={start} durationInFrames={dur}>
          <Fade dur={dur}>
            <div style={{ position: "absolute", left: WIN.x, top: WIN.y, width: WIN.w, height: WIN.h, borderRadius: 20, overflow: "hidden" }}>
              <SegView seg={seg} dur={dur} />
            </div>
            {seg.whatsappCard && TAKES.take1.whatsapp && <WhatsAppCard text={TAKES.take1.whatsapp} dur={dur} />}
            <Caption title={seg.title} vo={seg.vo} voSec={voSec("d-" + seg.id, seg.vo)} dur={dur} />
          </Fade>
        </Sequence>
      ))}
      <Sequence durationInFrames={INTRO}><Fade dur={INTRO}><Intro /></Fade></Sequence>
      <Sequence from={outroAt} durationInFrames={OUTRO}><Fade dur={OUTRO} fadeOut={false}><Outro /></Fade></Sequence>

      {/* voiceover */}
      {ready[INTRO_VO.id] && <Sequence from={20}><Audio src={staticFile(`demo/vo/${INTRO_VO.id}.mp3`)} /></Sequence>}
      {tl.map(({ seg, start }) => ready["d-" + seg.id] ? (
        <Sequence key={"vo" + seg.id} from={start + 8}><Audio src={staticFile(`demo/vo/d-${seg.id}.mp3`)} /></Sequence>
      ) : null)}
      {ready[OUTRO_VO.id] && <Sequence from={outroAt + 20}><Audio src={staticFile(`demo/vo/${OUTRO_VO.id}.mp3`)} /></Sequence>}
    </AbsoluteFill>
  );
};
