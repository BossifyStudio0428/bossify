// Subtle, royalty-free background bed for the demo (synthesised, no samples).
// Soft pads, a gentle plucked arpeggio, light hats and a soft kick at 100 BPM.
// Usage: node scripts/demo2-music.mjs <seconds>  ->  public/demo2/music.wav
import fs from "node:fs";
import path from "node:path";

const SR = 44100;
const DUR = Number(process.argv[2] || 140);
const N = Math.floor(SR * DUR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const BEAT = 0.6; // 100 BPM
const BAR = BEAT * 4;
const midi = (m) => 440 * 2 ** ((m - 69) / 12);
// Cmaj7 - Am7 - Fmaj7 - G6 (bright, calm)
const CH = [
  { root: 36, notes: [60, 64, 67, 71] },
  { root: 45, notes: [57, 60, 64, 67] },
  { root: 41, notes: [57, 60, 65, 69] },
  { root: 43, notes: [59, 62, 67, 64] },
];
let seed = 3;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
const add = (t0, len, fn, pan = 0) => {
  const s0 = Math.floor(t0 * SR), n = Math.floor(len * SR);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const k = s0 + i;
    if (k < 0 || k >= N) continue;
    const v = fn(i / SR);
    L[k] += v * gl; R[k] += v * gr;
  }
};
const pad = (t0, len, notes) => notes.forEach((m, j) => {
  const f = midi(m - 12);
  add(t0, len, (t) => {
    const env = Math.min(1, t / 0.8) * Math.min(1, (len - t) / 0.8);
    return (Math.sin(2 * Math.PI * f * 1.002 * t) + Math.sin(2 * Math.PI * f * 0.998 * t) + 0.2 * Math.sin(4 * Math.PI * f * t)) * env * 0.022;
  }, j % 2 ? 0.45 : -0.45);
});
const pluck = (t0, m, g, pan) => {
  const f = midi(m);
  add(t0, 0.7, (t) => Math.min(1, t / 0.014) * Math.exp(-5 * t) * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t) * Math.exp(-10 * t)) * 0.06 * g, pan);
};
const bass = (t0, len, m) => {
  const f = midi(m);
  add(t0, len, (t) => Math.min(1, t / 0.02) * Math.exp(-1.6 * t) * Math.min(1, (len - t) / 0.03) * Math.sin(2 * Math.PI * f * t) * 0.16);
};
const kick = (t0) => add(t0, 0.28, (t) => Math.min(1, t / 0.006) * Math.min(1, (0.28 - t) / 0.03) * Math.sin(2 * Math.PI * (45 * t + (80 / 30) * (1 - Math.exp(-30 * t)))) * Math.exp(-10 * t) * 0.24);
const hat = (t0, g) => { let p = 0; add(t0, 0.05, (t) => { const n = rnd(); const h = n - p; p = n; return h * Math.min(1, t / 0.003) * Math.exp(-80 * t) * 0.018 * g; }, 0.25); };

const bars = Math.ceil(DUR / BAR);
for (let b = 0; b < bars; b++) {
  const t = b * BAR;
  const c = CH[b % 4];
  pad(t, BAR + 0.6, c.notes);
  bass(t, BEAT * 1.8, c.root);
  bass(t + BEAT * 2, BEAT * 1.8, c.root + (b % 2 ? 7 : 0));
  const arp = [0, 1, 2, 3, 2, 1, 3, 2];
  for (let i = 0; i < 8; i++) pluck(t + i * BEAT / 2, c.notes[arp[i]] + 12, i % 2 ? 0.7 : 1, i % 2 ? 0.35 : -0.35);
  if (t > 1.5) {
    kick(t); kick(t + BEAT * 2);
    for (let i = 0; i < 8; i++) hat(t + i * BEAT / 2, i % 2 ? 1 : 0.5);
  }
}

const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 1.5) * Math.min(1, Math.max(0, (DUR - t) / 3));
  buf.writeInt16LE(Math.round(Math.tanh(L[i] * 1.4) * fade * 30000), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.tanh(R[i] * 1.4) * fade * 30000), 46 + i * 4);
}
const out = path.resolve(import.meta.dirname, "../public/demo2/music.wav");
fs.writeFileSync(out, buf);
console.log("wrote", out, DUR + "s");
