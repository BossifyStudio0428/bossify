// Extends every page-load skip in a take until the page has really settled:
// if the picture still changes a lot within 2.5 s after a skip ends (data popping
// into an empty table, skeleton -> numbers), the skip is pushed past that change.
// Reads public/demo2/<take>-frames, rewrites src/demo2/<take>.json (skips).
// Usage: node scripts/demo2-settle.mjs open v3 no
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const ffmpeg = path.join(root, "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe");
const W = 160, H = 90, N = W * H;

for (const take of process.argv.slice(2)) {
  const jsonFile = path.join(root, "src/demo2", `${take}.json`);
  const meta = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
  const dir = path.join(root, "public/demo2", `${take}-frames`);
  const first = meta.frames[0][1];
  const prefix = first.replace(/\d+\.jpg$/, "");
  const digits = first.length - prefix.length - 4;
  const start = Number(first.slice(prefix.length, prefix.length + digits));
  const r = spawnSync(ffmpeg, ["-v", "error", "-start_number", String(start), "-i", path.join(dir, `${prefix}%0${digits}d.jpg`),
    "-vf", `scale=${W}:${H}`, "-pix_fmt", "gray", "-c:v", "rawvideo", "-f", "image2pipe", "-"], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(r.stderr.toString());
  const buf = r.stdout;
  const count = Math.floor(buf.length / N);
  const diff = (i) => { let s = 0; const a = i * N, b = (i - 1) * N; for (let k = 0; k < N; k++) s += Math.abs(buf[a + k] - buf[b + k]); return s / N; };
  const d = new Array(count).fill(0);
  for (let i = 1; i < count; i++) d[i] = diff(i);

  let changed = 0;
  meta.skips = meta.skips.map(([a, b]) => {
    let end = b;
    for (let i = 1; i < count; i++) {
      const t = meta.frames[i][0];
      if (t <= b) continue;
      if (t > b + 2.5) break;
      if (d[i] > 6) end = t + 0.03; // still repainting a lot -> keep cutting
    }
    if (end > b) changed++;
    return [a, +end.toFixed(3)];
  });
  // Cut 1-frame blips in the recording itself: a frame that differs from both
  // neighbours while the neighbours match (e.g. a dim overlay shown for one paint).
  const pair = (a, b) => { let s = 0; const x = a * N, y = b * N; for (let k = 0; k < N; k++) s += Math.abs(buf[x + k] - buf[y + k]); return s / N; };
  // Only frames the edit can actually show count as neighbours (frames inside a
  // page-load skip never appear), so a short but real screen — e.g. WhatsApp's
  // page, which paints just once or twice — is not mistaken for a blip.
  const inSkip = (t) => meta.skips.some(([a, b]) => t > a && t < b);
  const shown = [];
  for (let i = 0; i < count; i++) if (!inSkip(meta.frames[i][0])) shown.push(i);
  let blips = 0;
  const cuts = [];
  for (let j = 1; j < shown.length - 1; j++) {
    for (const k of [1, 2, 3]) { // blip of k shown frames: j .. j+k-1 differ, j-1 ~ j+k
      if (j + k >= shown.length) break;
      const prev = shown[j - 1], a = shown[j], after = shown[j + k];
      const dIn = pair(prev, a), dOut = pair(shown[j + k - 1], after);
      if (dIn > 6 && dOut > 6 && pair(prev, after) < Math.min(dIn, dOut) * 0.35) {
        // cut from the blip's first frame until just AFTER the next good frame starts
        cuts.push([+(meta.frames[a][0] - 0.001).toFixed(3), +(meta.frames[after][0] + 0.001).toFixed(3)]);
        blips++;
        j += k - 1;
        break;
      }
    }
  }
  meta.skips.push(...cuts);
  meta.skips.sort((x, y) => x[0] - y[0]);
  console.log(take, "source blips cut", blips);
  meta.settled = true;
  fs.writeFileSync(jsonFile, JSON.stringify(meta));
  console.log(take, "frames", count, "skips", meta.skips.length, "extended", changed);
}
