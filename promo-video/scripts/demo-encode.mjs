// Turns each recorded take (timestamped screencast JPEGs) into a constant-30fps mp4
// plus a small JSON of cursor/clicks/markers in video seconds, for the Remotion edit.
// Usage: node scripts/demo-encode.mjs take1 take2
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const OUT = process.env.OUT || "demo"; // demo | demo2
const outDir = path.join(root, "public", OUT);
fs.mkdirSync(outDir, { recursive: true });

for (const take of process.argv.slice(2)) {
  const dir = path.join(root, "demo-raw", take);
  const ev = JSON.parse(fs.readFileSync(path.join(dir, "events.json"), "utf8"));
  const frames = ev.frames;
  const t0 = frames[0].t;
  const end = ev.end;
  // ffconcat with real durations -> exact timing, then resample to 30fps CFR.
  let list = "ffconcat version 1.0\n";
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].t : end;
    list += `file 'frames/${f.file}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}\n`;
  });
  list += `file 'frames/${frames[frames.length - 1].file}'\n`;
  fs.writeFileSync(path.join(dir, "list.txt"), list);
  const out = path.join(outDir, `${take}.mp4`);
  // Remotion's bundled ffmpeg, called directly (no shell: cmd.exe mangles "=" and ",").
  const ffmpeg = path.join(root, "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe");
  execFileSync(
    ffmpeg,
    ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"),
      "-vf", "scale=1920:1080:flags=lanczos,format=yuv420p", "-r", "30", "-fps_mode", "cfr", "-c:v", "libx264", "-crf", "14", "-preset", "slow", out],
    { stdio: "inherit", cwd: dir },
  );
  const rel = (t) => +(t - t0).toFixed(3);
  const meta = {
    duration: +(end - t0).toFixed(3),
    cursor: ev.cursor.map((c) => [rel(c.t), +c.x.toFixed(1), +c.y.toFixed(1)]),
    clicks: ev.clicks.map((c) => [rel(c.t), +c.x.toFixed(1), +c.y.toFixed(1)]),
    markers: Object.fromEntries(ev.markers.map((m) => [m.name, rel(m.t)])),
    skips: (ev.skips || []).map(([a, b]) => [rel(a), rel(b)]),
    whatsapp: ev.whatsapp ? decodeURIComponent(ev.whatsapp.split("text=")[1] || "") : null,
  };
  fs.writeFileSync(path.join(root, `src/${OUT}/${take}.json`), JSON.stringify(meta));
  console.log(take, "->", out, "duration", meta.duration, "markers", JSON.stringify(meta.markers));
}
