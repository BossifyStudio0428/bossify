// Export recorded takes for the Remotion edit (no video encode needed):
// frames -> public/demo2/<take>-frames, timing data -> src/demo2/<take>.json
// Usage: node scripts/demo2-export.mjs open v3
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
for (const take of process.argv.slice(2)) {
  const dir = path.join(root, "demo-raw", take);
  const ev = JSON.parse(fs.readFileSync(path.join(dir, "events.json"), "utf8"));
  const t0 = ev.frames[0].t;
  const r = (t) => +(t - t0).toFixed(3);
  const meta = {
    duration: r(ev.end),
    cursor: ev.cursor.map((c) => [r(c.t), +c.x.toFixed(1), +c.y.toFixed(1)]),
    clicks: ev.clicks.map((c) => [r(c.t), +c.x.toFixed(1), +c.y.toFixed(1)]),
    markers: Object.fromEntries(ev.markers.map((m) => [m.name, r(m.t)])),
    skips: (ev.skips || []).map(([a, b]) => [r(a), r(b)]),
    blur: (ev.blur || []).map((b) => ({ t0: r(b.t0), t1: r(b.t1), x: b.x, y: b.y, w: b.w, h: b.h })),
    notes: ev.notes || {},
    frames: ev.frames.map((f) => [r(f.t), f.file]),
  };
  fs.writeFileSync(path.join(root, `src/demo2/${take}.json`), JSON.stringify(meta));
  const out = path.join(root, "public/demo2", `${take}-frames`);
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(dir, "frames"), out, { recursive: true });
  console.log(take, "frames", meta.frames.length, "markers", JSON.stringify(meta.markers), "notes", JSON.stringify(meta.notes));
}
