import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadSans } from "@remotion/google-fonts/DMSans";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

export const sans = loadSans("normal", { weights: ["500", "700", "800"], subsets: ["latin"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["700", "800"], subsets: ["latin"] }).fontFamily;
export const C = { purple: "#7C3AED", ink: "#1A1225", bg: "#F8F7FC", lilac: "#A78BFA" };

const ease = Easing.bezier(0.65, 0, 0.35, 1);

/** Soft drifting brand-colour light behind everything. */
export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const blob = (x: number, y: number, s: number, c: string, ph: number) => (
    <div style={{ position: "absolute", left: x + Math.sin(f / 70 + ph) * 60, top: y + Math.cos(f / 90 + ph) * 80, width: s, height: s, borderRadius: "50%", background: c, filter: "blur(140px)" }} />
  );
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {blob(-200, 100, 700, "rgba(124,58,237,0.22)", 0)}
      {blob(600, 900, 760, "rgba(167,139,250,0.28)", 2)}
      {blob(100, 1500, 600, "rgba(59,91,255,0.14)", 4)}
    </AbsoluteFill>
  );
};

/** Scene wrapper: springs in from below, exits with a quick push + fade. */
export const Scene: React.FC<{ dur: number; children: React.ReactNode; enter?: boolean }> = ({ dur, children, enter = true }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inn = enter ? spring({ frame: f, fps, config: { damping: 18, stiffness: 120, mass: 0.9 } }) : 1;
  const out = interpolate(f, [dur - 8, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  return (
    <AbsoluteFill style={{ opacity: Math.min(1, inn * 1.6) * (1 - out), transform: `translateY(${(1 - inn) * 260 - out * 120}px) scale(${0.9 + inn * 0.1 + out * 0.05})` }}>
      {children}
    </AbsoluteFill>
  );
};

type Key = { f: number; cx: number; cy: number; vw: number };
type Mark = { type: "box"; x: number; y: number; w: number; h: number; at: number } | { type: "tap"; x: number; y: number; at: number };

/**
 * A real app screenshot (optionally cropped to rows y0..y1) with a keyframed
 * camera. cx/cy = screenshot pixel that sits at the focus point; vw = how many
 * screenshot pixels span the 1080 canvas (smaller = closer).
 */
export const Shot: React.FC<{ src: string; w: number; h: number; y0?: number; y1?: number; keys: Key[]; marks?: Mark[]; anchorY?: number }> = ({ src, w, h, y0 = 0, y1, keys, marks = [], anchorY = 700 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const yEnd = y1 ?? h;
  const fs = keys.map((k) => k.f);
  const lerp = (p: "cx" | "cy" | "vw") => (keys.length === 1 ? keys[0][p] : interpolate(f, fs, keys.map((k) => k[p]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }));
  const s = 1080 / lerp("vw");
  const left = 540 - lerp("cx") * s;
  const top = anchorY - (lerp("cy") - y0) * s;
  const bezel = 10 * s;
  return (
    <AbsoluteFill style={{ perspective: 2600 }}>
      <AbsoluteFill style={{ transform: `rotateY(${Math.sin(f / 45) * 2.2}deg) rotateX(${1.5 + Math.cos(f / 60) * 1.2}deg)`, transformOrigin: `540px ${anchorY}px` }}>
        <div style={{ position: "absolute", left: left - bezel, top: top - bezel, width: w * s + bezel * 2, height: (yEnd - y0) * s + bezel * 2, borderRadius: 44 * s, background: "#fff", boxShadow: "0 60px 120px rgba(60,20,120,0.28), 0 12px 30px rgba(26,18,37,0.12)", border: "1px solid rgba(124,58,237,0.12)" }} />
        <div style={{ position: "absolute", left, top, width: w * s, height: (yEnd - y0) * s, borderRadius: 36 * s, overflow: "hidden" }}>
          <Img src={staticFile(src)} style={{ position: "absolute", left: 0, top: -y0 * s, width: w * s, height: h * s }} />
          {marks.map((m, i) => {
            const t = f - m.at;
            if (t < 0) return null;
            if (m.type === "box") {
              const p = spring({ frame: t, fps, config: { damping: 14, stiffness: 160 } });
              return <div key={i} style={{ position: "absolute", left: m.x * s, top: (m.y - y0) * s, width: m.w * s, height: m.h * s, borderRadius: 14 * s, border: `5px solid ${C.purple}`, boxShadow: "0 0 0 8px rgba(124,58,237,0.16)", opacity: Math.min(1, p * 2), transform: `scale(${1.25 - 0.25 * p})` }} />;
            }
            const r = interpolate(t, [0, 16], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
            const press = interpolate(t, [0, 4, 22, 30], [0, 1, 1, 0], { extrapolateRight: "clamp" });
            return (
              <React.Fragment key={i}>
                <div style={{ position: "absolute", left: m.x * s - 90, top: (m.y - y0) * s - 90, width: 180, height: 180, borderRadius: "50%", border: "5px solid rgba(26,18,37,0.45)", opacity: 1 - r, transform: `scale(${0.3 + r})` }} />
                <div style={{ position: "absolute", left: m.x * s - 38, top: (m.y - y0) * s - 38, width: 76, height: 76, borderRadius: "50%", background: "rgba(26,18,37,0.32)", border: "4px solid rgba(255,255,255,0.9)", opacity: press, transform: `scale(${1.3 - 0.3 * press})` }} />
              </React.Fragment>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Bottom caption, word-by-word pop. Prefix a word with * to colour it. */
export const Caption: React.FC<{ text: string; at?: number; sub?: string }> = ({ text, at = 6, sub }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(" ");
  const subAt = at + words.length * 3 + 4;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1130, bottom: 0, background: `linear-gradient(180deg, rgba(248,247,252,0) 0%, ${C.bg} 22%)` }} />
      <div style={{ position: "absolute", left: 90, right: 90, top: 1330, textAlign: "center", fontFamily: sans }}>
        <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.08, letterSpacing: -2.5, color: C.ink }}>
          {words.map((wd, i) => {
            const hi = wd.startsWith("*");
            const p = spring({ frame: f - at - i * 3, fps, config: { damping: 13, stiffness: 190, mass: 0.6 } });
            return (
              <span key={i} style={{ display: "inline-block", marginRight: 20, color: hi ? C.purple : undefined, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 46}px) scale(${0.8 + 0.2 * p})` }}>
                {wd.replace(/\*/g, "")}
              </span>
            );
          })}
        </div>
        {sub && (
          <div style={{ marginTop: 26, fontSize: 40, fontWeight: 500, color: "rgba(26,18,37,0.62)", opacity: interpolate(f, [subAt, subAt + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>{sub}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};
