// Synthesises a royalty-free background bed for the promo (no samples, no downloads).
// 120 BPM so one beat = 15 frames at 30fps; the beat drops at 4.0s where the hook ends.
// Usage: node scripts/music.mjs  ->  public/music.wav
import fs from "node:fs";
import path from "node:path";

const SR = 44100;
const DUR = 27.6;
const N = Math.floor(SR * DUR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const BEAT = 0.5;
const DROP = 4.0; // seconds
const END = 23.83; // end card starts: drums drop out, chord rings

const midi = (m) => 440 * 2 ** ((m - 69) / 12);
// F - G - Em - Am, one bar (2s) each, voiced around middle C.
const CHORDS = [
  { root: 41, notes: [65, 69, 72, 76] },
  { root: 43, notes: [67, 71, 74, 79] },
  { root: 40, notes: [64, 67, 71, 74] },
  { root: 45, notes: [64, 69, 72, 76] },
];
const chordAt = (t) => CHORDS[Math.floor(t / 2) % 4];

let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;

const add = (t0, len, fn, pan = 0) => {
  const s0 = Math.floor(t0 * SR);
  const n = Math.floor(len * SR);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const k = s0 + i;
    if (k < 0 || k >= N) continue;
    const v = fn(i / SR, i);
    L[k] += v * gl;
    R[k] += v * gr;
  }
};

const kick = (t0, g = 1) => add(t0, 0.32, (t) => {
  const ph = 2 * Math.PI * (48 * t + (110 / 28) * (1 - Math.exp(-28 * t)));
  return Math.sin(ph) * Math.exp(-9 * t) * 0.9 * g;
});
const clap = (t0) => {
  let lp = 0;
  add(t0, 0.22, (t) => {
    const n = rnd();
    lp += 0.35 * (n - lp);
    const env = Math.exp(-22 * t) + 0.6 * Math.exp(-22 * Math.abs(t - 0.012)) * (t > 0.012 ? 1 : 0);
    return (n - lp) * env * 0.26;
  }, 0.1);
};
const hat = (t0, g, pan) => {
  let prev = 0;
  add(t0, 0.06, (t) => {
    const n = rnd();
    const hp = n - prev;
    prev = n;
    return hp * Math.exp(-70 * t) * 0.09 * g;
  }, pan);
};
const bass = (t0, len, m) => {
  const f = midi(m);
  add(t0, len, (t) => {
    const env = Math.min(1, t * 200) * Math.exp(-2.2 * t) * Math.min(1, (len - t) * 60);
    return (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * env * 0.34;
  });
};
const pluck = (t0, m, g, pan) => {
  const f = midi(m);
  add(t0, 0.5, (t) => {
    const env = Math.min(1, t * 400) * Math.exp(-9 * t);
    const x = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-14 * t) + 0.15 * Math.sin(6 * Math.PI * f * t) * Math.exp(-20 * t);
    return x * env * 0.11 * g;
  }, pan);
};
const pad = (t0, len, notes, g) => {
  notes.forEach((m, j) => {
    const f = midi(m - 12);
    add(t0, len, (t) => {
      const env = Math.min(1, t / 0.5) * Math.min(1, (len - t) / 0.6);
      const x = Math.sin(2 * Math.PI * f * 1.003 * t) + Math.sin(2 * Math.PI * f * 0.997 * t) + 0.25 * Math.sin(4 * Math.PI * f * t);
      return x * env * 0.03 * g;
    }, j % 2 ? 0.5 : -0.5);
  });
};

// Pads through the whole piece; last chord rings under the end card.
for (let bar = 0; bar * 2 < DUR; bar++) {
  const t = bar * 2;
  const c = t >= END - 0.1 ? CHORDS[0] : CHORDS[bar % 4];
  pad(t, 2.3, c.notes, t < DROP ? 1.5 : 1);
}
// Intro: soft plucks only, building into the drop.
for (let t = 0; t < DROP; t += BEAT) pluck(t, chordAt(t).notes[(t / BEAT) % 4 | 0], 0.5 + (t / DROP) * 0.5, 0);
for (let i = 0; i < 4; i++) hat(DROP - 0.5 + i * 0.125, 0.6 + i * 0.3, 0);
// Main groove.
for (let t = DROP; t < END; t += BEAT) {
  const b = Math.round((t - DROP) / BEAT) % 4;
  const c = chordAt(t);
  if (b === 0 || b === 2) kick(t);
  if (b === 3) kick(t + 0.25, 0.7);
  if (b === 1 || b === 3) clap(t);
  hat(t, 0.7, 0.3);
  hat(t + 0.25, 1, -0.3);
  bass(t, 0.24, c.root);
  bass(t + 0.25, 0.22, c.root + (b === 3 ? 12 : 0));
  const arp = [0, 2, 1, 3, 2, 1, 3, 2];
  pluck(t, c.notes[arp[(b * 2) % 8]] + 12, 1, -0.4);
  pluck(t + 0.25, c.notes[arp[(b * 2 + 1) % 8]] + 12, 0.8, 0.4);
}
// End card: one hit, then let the chord ring.
kick(END, 1);
[65, 69, 72, 77, 81].forEach((m, i) => pluck(END + i * 0.07, m + 12, 1.2, (i - 2) / 3));
bass(END, 1.6, 41);

// Master: soft clip, fade in/out, write 16-bit stereo WAV.
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 0.05) * Math.min(1, Math.max(0, (DUR - 0.2 - t) / 2.2));
  buf.writeInt16LE(Math.round(Math.tanh(L[i] * 1.5) * fade * 30000), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.tanh(R[i] * 1.5) * fade * 30000), 46 + i * 4);
}
const out = path.resolve(import.meta.dirname, "../public/music.wav");
fs.writeFileSync(out, buf);
console.log("wrote", out);
