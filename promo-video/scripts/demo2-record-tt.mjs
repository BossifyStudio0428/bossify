// Short take "tt": Bossify's page in the TikTok Shop Seller Centre App Store.
// Read-only: only hovers; the Renew/authorize buttons are never clicked.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const URL_APP = "https://seller-my.tiktok.com/services/market/service-detail/7663033656273733394";
const root = path.resolve(import.meta.dirname, "..");
const raw = path.join(root, "demo-raw", "tt");
const framesDir = path.join(raw, "frames");
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge", headless: true, viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2,
});
await ctx.route(/\/api\/public\/oauth\/tiktok\/callback/, (r) => r.abort());
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(URL_APP, { waitUntil: "domcontentloaded" }).catch(() => {});
await page.waitForTimeout(7000);
// dismiss tip popovers only ("Got it"), never the app actions
await page.getByRole("button", { name: "Got it" }).click({ timeout: 1500 }).catch(() => {});
await page.waitForTimeout(500);

const events = { start: 0, frames: [], cursor: [], clicks: [], markers: [], skips: [], end: 0 };
const cdp = await ctx.newCDPSession(page);
let n = 0;
cdp.on("Page.screencastFrame", (f) => {
  const file = `t${String(n++).padStart(5, "0")}.jpg`;
  fs.writeFileSync(path.join(framesDir, file), Buffer.from(f.data, "base64"));
  events.frames.push({ file, t: f.metadata.timestamp });
  cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
const now = () => Date.now() / 1000;
events.start = now();
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
// a static page sends few frames: nudge a repaint so the take has a first frame
await page.mouse.move(900, 500);

let cur = { x: 900, y: 500 };
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
async function moveTo(x, y, ms = 600) {
  const from = { ...cur };
  const steps = Math.round(ms / 16);
  for (let i = 1; i <= steps; i++) {
    const k = ease(i / steps);
    const nx = from.x + (x - from.x) * k, ny = from.y + (y - from.y) * k;
    await page.mouse.move(nx, ny);
    events.cursor.push({ t: now(), x: nx, y: ny });
    await page.waitForTimeout(16);
  }
  cur = { x, y };
}
async function hover(loc, ms) {
  const b = await loc.boundingBox({ timeout: 4000 }).catch(() => null);
  if (b) await moveTo(b.x + b.width / 2, b.y + b.height / 2, ms);
}
events.markers.push({ name: "tt", t: now() });
await page.waitForTimeout(300);
await hover(page.getByText("App store", { exact: true }).first(), 600);
await page.waitForTimeout(500);
await hover(page.getByText("Bossify", { exact: true }).first(), 700);
await page.waitForTimeout(700);
await hover(page.getByText("E-commerce Management").first(), 500);
await page.waitForTimeout(500);
await hover(page.getByText("Partner information").first(), 450);
await page.waitForTimeout(600);
events.markers.push({ name: "end", t: now() });
await page.waitForTimeout(200);
await cdp.send("Page.stopScreencast").catch(() => {});
events.end = now();
fs.writeFileSync(path.join(raw, "events.json"), JSON.stringify(events));
console.log("frames", events.frames.length, "duration", (events.end - events.start).toFixed(1));
await ctx.close();
