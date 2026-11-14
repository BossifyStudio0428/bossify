// Frame-by-frame QA of a rendered video: decodes every frame (grayscale 160x90),
// then flags
//   - "blip": a 1-2 frame image that differs from BOTH neighbours while the
//     neighbours match each other (a real flash),
//   - "blank": the app window area is almost uniform (an empty page),
//   - "cut": a big one-way change (normal page switch; listed for reference).
// Usage: node scripts/flash-scan.mjs out/video.mp4 [outDir]
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const video = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3] || path.join(root, "demo-raw/scan"));
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const ffmpeg = path.join(root, "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe");
const W = 160, H = 90, N = W * H, FPS = 30;

const frames = [];
await new Promise((res, rej) => {
  const p = spawn(ffmpeg, ["-v", "error", "-i", video, "-vf", `scale=${W}:${H}`, "-pix_fmt", "gray", "-c:v", "rawvideo", "-f", "image2pipe", "-"]);
  let buf = Buffer.alloc(0);
  p.stdout.on("data", (d) => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= N) { frames.push(buf.subarray(0, N)); buf = buf.subarray(N); }
  });
  p.stderr.on("data", (d) => process.stderr.write(d));
  p.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg " + c))));
});
console.log("frames", frames.length, "duration", (frames.length / FPS).toFixed(2) + "s");

const diff = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += Math.abs(a[i] - b[i]); return s / N; };
// app window region (WIN = x160..1760, y34..934 of 1920x1080)
const x0 = Math.round(160 / 12), x1 = Math.round(1760 / 12), y0 = Math.round(34 / 12), y1 = Math.round(934 / 12);
const winStd = (f) => {
  let s = 0, s2 = 0, n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = f[y * W + x]; s += v; s2 += v * v; n++; }
  const m = s / n; return Math.sqrt(Math.max(0, s2 / n - m * m));
};

const d = frames.map((f, i) => (i ? diff(frames[i - 1], f) : 0));
const issues = [];
for (let i = 1; i < frames.length - 2; i++) {
  // 1-frame blip: i differs from i-1 and i+1, but i-1 ~ i+1
  if (d[i] > 6 && d[i + 1] > 6 && diff(frames[i - 1], frames[i + 1]) < Math.min(d[i], d[i + 1]) * 0.35) issues.push({ i, kind: "blip1", a: d[i].toFixed(1) });
  // 2-frame blip
  else if (i < frames.length - 3 && d[i] > 6 && d[i + 2] > 6 && diff(frames[i - 1], frames[i + 2]) < Math.min(d[i], d[i + 2]) * 0.35) issues.push({ i, kind: "blip2", a: d[i].toFixed(1) });
}
const blanks = [];
for (let i = 0; i < frames.length; i++) if (winStd(frames[i]) < 6) blanks.push(i);
const cuts = [];
for (let i = 1; i < frames.length; i++) if (d[i] > 12) cuts.push(i);

const t = (i) => `${Math.floor(i / FPS / 60)}:${String(((i / FPS) % 60).toFixed(2)).padStart(5, "0")}`;
const group = (arr) => { const g = []; for (const i of arr) { const last = g[g.length - 1]; if (last && i - last[1] <= 2) last[1] = i; else g.push([i, i]); } return g; };
console.log("\nBLIPS (real flashes):", issues.length);
for (const x of issues) console.log("  ", t(x.i), "frame", x.i, x.kind, "change", x.a);
console.log("\nBLANK window frames:", blanks.length);
for (const [a, b] of group(blanks)) console.log("  ", t(a), "-", t(b), `(${b - a + 1} frames)`);
console.log("\nCUTS (page switches):", group(cuts).length);
fs.writeFileSync(path.join(outDir, "scan.json"), JSON.stringify({ issues, blanks, cuts, d: d.map((v) => +v.toFixed(2)) }));
