// Shared recorder for the demo takes: DevTools screencast frames + cursor, clicks,
// beat markers, and "skips" (page loads the edit cuts out).
import fs from "node:fs";
import path from "node:path";

export async function startRecorder({ ctx, page: firstPage, dir, voSec = {}, dry = false }) {
  let page = firstPage; // the page being filmed (can switch to a popup, see switchTo)
  const framesDir = path.join(dir, "frames");
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });
  const events = { start: 0, frames: [], cursor: [], clicks: [], markers: [], skips: [], blur: [], notes: {}, end: 0 };
  const now = () => Date.now() / 1000;
  let lastFrameAt = Date.now();
  let n = 0;
  let cdp = null;
  async function attach(p) {
    const c = await ctx.newCDPSession(p);
    c.on("Page.screencastFrame", (f) => {
      if (c !== cdp) return; // ignore late frames from a page no longer filmed
      const file = `f${String(n++).padStart(6, "0")}.jpg`;
      fs.writeFileSync(path.join(framesDir, file), Buffer.from(f.data, "base64"));
      events.frames.push({ file, t: f.metadata.timestamp });
      lastFrameAt = Date.now();
      c.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    cdp = c;
    await c.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  }
  /** Film another page (e.g. a popup) from now on; the mouse helpers act on it too. */
  async function switchTo(p) {
    const old = cdp;
    cdp = null;
    if (old) await old.send("Page.stopScreencast").catch(() => {});
    page = p;
    await attach(p);
  }
  events.start = now();
  await attach(page);

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let cur = { x: 1300, y: 600 };
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  async function moveTo(x, y, ms = 550) {
    const from = { ...cur };
    const steps = Math.max(8, Math.round(ms / 16));
    for (let i = 1; i <= steps; i++) {
      const k = ease(i / steps);
      const nx = from.x + (x - from.x) * k;
      const ny = from.y + (y - from.y) * k;
      await page.mouse.move(nx, ny);
      events.cursor.push({ t: now(), x: nx, y: ny });
      await wait(16);
    }
    cur = { x, y };
    events.cursor.push({ t: now(), x, y });
  }
  async function hover(loc, ms = 550, dx = 0.5, dy = 0.5) {
    await loc.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
    const b = await loc.boundingBox({ timeout: 4000 }).catch(() => null);
    if (!b) throw new Error("no box: " + loc.toString());
    await moveTo(b.x + b.width * dx, b.y + b.height * dy, ms);
  }
  async function click(loc, ms = 550, { save = false } = {}) {
    await hover(loc, ms);
    await wait(140);
    events.clicks.push({ t: now(), x: cur.x, y: cur.y });
    if (save && dry) { console.log("   (dry) skip", loc.toString().slice(0, 70)); return; }
    await page.mouse.down();
    await wait(60);
    await page.mouse.up();
  }
  async function typeIn(loc, text, delay = 55) {
    await click(loc);
    await wait(120);
    await page.keyboard.type(text, { delay });
  }
  async function scroll(dy, ms = 800) {
    const steps = Math.round(ms / 16);
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, dy * (ease((i + 1) / steps) - ease(i / steps)));
      await wait(16);
    }
  }
  /** Wait until the page has stopped repainting (no screencast frame for `quiet` ms). */
  async function visualIdle(quiet = 700, max = 7000) {
    const t0 = Date.now();
    while (Date.now() - t0 < max) {
      if (Date.now() - lastFrameAt > quiet) return;
      await wait(60);
    }
  }
  /** Run fn (a navigation), then wait until network AND pixels are quiet; mark it as a skip. */
  async function loading(fn) {
    const s0 = now();
    await fn();
    await page.waitForLoadState("networkidle").catch(() => {});
    await visualIdle();
    events.skips.push([s0 + 0.12, now()]);
  }
  let beatStart = 0, beatId = "";
  async function beat(id) {
    if (beatId) {
      const need = (voSec[beatId] ?? 2) + 0.2;
      const skipped = events.skips.filter(([a]) => a >= beatStart).reduce((t, [a, b]) => t + (b - a), 0);
      const left = need - (now() - beatStart - skipped);
      if (left > 0) await wait(left * 1000);
    }
    beatId = id;
    beatStart = now();
    events.markers.push({ name: id, t: beatStart });
    console.log("beat", id, (beatStart - events.start).toFixed(1));
  }
  async function blurBox(loc, untilFn) {
    const b = await loc.boundingBox({ timeout: 3000 }).catch(() => null);
    if (b) events.blur.push({ t0: now(), t1: null, x: b.x - 6, y: b.y - 6, w: b.width + 12, h: b.height + 12 });
    return () => { const last = events.blur[events.blur.length - 1]; if (last && last.t1 == null) last.t1 = now(); };
  }
  async function finish() {
    if (cdp) await cdp.send("Page.stopScreencast").catch(() => {});
    events.end = now();
    for (const b of events.blur) if (b.t1 == null) b.t1 = events.end;
    fs.writeFileSync(path.join(dir, "events.json"), JSON.stringify(events));
    console.log("frames", events.frames.length, "duration", (events.end - events.start).toFixed(1));
  }
  return { events, now, wait, switchTo, get page() { return page; }, moveTo, hover, click, typeIn, scroll, loading, visualIdle, beat, blurBox, finish, get beatId() { return beatId; } };
}
