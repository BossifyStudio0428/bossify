// Audio QA: finds clicks/pops in a rendered video's soundtrack.
// A click = a sudden jump between neighbouring samples that is far larger than the
// local signal's normal sample-to-sample movement (abrupt start/stop of a clip).
// Usage: node scripts/audio-scan.mjs out/video.mp4
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const ffmpeg = path.join(root, "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe");
const SR = 48000;
const r = spawnSync(ffmpeg, ["-v", "error", "-i", path.resolve(process.argv[2]), "-vn", "-ac", "1", "-ar", String(SR), "-c:a", "pcm_s16le", "-f", "wav", "-"], { maxBuffer: 1 << 30 });
if (r.status !== 0) throw new Error(r.stderr.toString());
const wav = r.stdout;
const dataAt = wav.indexOf("data") + 8;
const n = Math.floor((wav.length - dataAt) / 2);
const x = new Float32Array(n);
for (let i = 0; i < n; i++) x[i] = wav.readInt16LE(dataAt + i * 2) / 32768;
console.log("audio", (n / SR).toFixed(2) + "s");

// local typical slope over the previous 5 ms
const win = Math.round(SR * 0.005);
let acc = 0;
const slope = new Float32Array(n);
for (let i = 1; i < n; i++) {
  slope[i] = Math.abs(x[i] - x[i - 1]);
  acc += slope[i];
  if (i > win) acc -= slope[i - win];
}
const clicks = [];
let run = 0;
for (let i = win + 1; i < n - 1; i++) {
  run += slope[i - 1];
  if (i - 1 > win) run -= slope[i - 1 - win];
  const typical = run / win;
  const jump = slope[i];
  if (jump > 0.08 && jump > typical * 8) {
    const t = i / SR;
    if (!clicks.length || t - clicks[clicks.length - 1].t > 0.05) clicks.push({ t, jump: +jump.toFixed(3), typical: +typical.toFixed(4) });
  }
}
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;
console.log("CLICKS:", clicks.length);
for (const c of clicks) console.log("  ", fmt(c.t), "jump", c.jump, "vs typical", c.typical);
