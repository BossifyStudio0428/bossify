// Records the real web app being driven like a person would use it.
// - Frames: Chrome DevTools screencast (1920x1080 JPEG, timestamped) -> demo-raw/frames
// - Cursor/clicks + scene markers: demo-raw/events.json (CSS px of a 1600x900 viewport)
// - WhatsApp: the popup is blocked (nothing is sent); its prefilled text is saved to events.json
// Then: node scripts/demo-encode.mjs  -> public/demo/take.mp4
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const root = path.resolve(import.meta.dirname, "..");
// TAKE = output folder under demo-raw; FROM=expenses skips scenes 1-5 (so no new order is created again).
const TAKE = process.env.TAKE || "take1";
const FROM = process.env.FROM || "overview";
const raw = path.join(root, "demo-raw", TAKE);
const framesDir = path.join(raw, "frames");
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge",
  headless: true,
  viewport: { width: 1600, height: 900 },
  deviceScaleFactor: 1.2,
});
const events = { start: 0, frames: [], cursor: [], clicks: [], markers: [], whatsapp: null };

// Block WhatsApp completely; keep the prefilled message for an on-screen card.
await ctx.route(/(wa\.me|whatsapp\.com)/, async (route) => {
  if (!events.whatsapp) events.whatsapp = route.request().url();
  await route.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" });
});
ctx.on("page", (p) => {
  setTimeout(() => {
    const u = p.url();
    if (/wa\.me|whatsapp/.test(u) && !events.whatsapp) events.whatsapp = u;
    console.log("popup", u.slice(0, 80));
    p.close().catch(() => {});
  }, 800);
});

const page = ctx.pages()[0] ?? (await ctx.newPage());
page.setDefaultTimeout(6000);
await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
await page.waitForTimeout(2500);

// ---- screencast ----
const cdp = await ctx.newCDPSession(page);
let n = 0;
cdp.on("Page.screencastFrame", async (f) => {
  const file = `f${String(n++).padStart(6, "0")}.jpg`;
  fs.writeFileSync(path.join(framesDir, file), Buffer.from(f.data, "base64"));
  events.frames.push({ file, t: f.metadata.timestamp });
  cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
const now = () => Date.now() / 1000;
events.start = now();
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });

// ---- human-ish helpers ----
let cur = { x: 1400, y: 500 };
const wait = (ms) => page.waitForTimeout(ms);
const marker = (name) => { events.markers.push({ name, t: now() }); console.log("scene", name, (now() - events.start).toFixed(1)); };
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
async function moveTo(x, y, ms = 700) {
  const from = { ...cur };
  const steps = Math.max(8, Math.round(ms / 16));
  for (let i = 1; i <= steps; i++) {
    const k = ease(i / steps);
    const nx = from.x + (x - from.x) * k + Math.sin(k * Math.PI) * 18;
    const ny = from.y + (y - from.y) * k;
    await page.mouse.move(nx, ny);
    events.cursor.push({ t: now(), x: nx, y: ny });
    await wait(16);
  }
  cur = { x, y };
  events.cursor.push({ t: now(), x, y });
}
async function hover(loc, ms = 700, dx = 0.5, dy = 0.5) {
  const t0 = Date.now();
  await loc.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
  const b = await loc.boundingBox({ timeout: 4000 }).catch(() => null);
  if (!b) throw new Error("no box for hover: " + loc.toString());
  if (Date.now() - t0 > 1500) console.log("  slow", Date.now() - t0, "ms", loc.toString());
  await moveTo(b.x + b.width * dx, b.y + b.height * dy, ms);
}
async function click(loc, ms = 700) {
  await hover(loc, ms);
  await wait(180);
  events.clicks.push({ t: now(), x: cur.x, y: cur.y });
  await page.mouse.down();
  await wait(70);
  await page.mouse.up();
}
async function typeIn(loc, text, delay = 85) {
  await click(loc);
  await wait(200);
  await page.keyboard.type(text, { delay });
}
async function scroll(dy, ms = 900) {
  const steps = Math.round(ms / 16);
  for (let i = 0; i < steps; i++) {
    const k = ease((i + 1) / steps) - ease(i / steps);
    await page.mouse.wheel(0, dy * k);
    await wait(16);
  }
}
const nav = (label) => page.locator("aside, nav").filter({ visible: true }).first().getByText(label, { exact: true });
const settle = async (ms = 1200) => { await page.waitForLoadState("networkidle").catch(() => {}); await wait(ms); };

try {
  if (FROM === "expenses") {
    await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
    await wait(1500);
  }
  if (FROM === "overview") {
  // 1. Overview
  marker("overview");
  await wait(1500);
  await hover(page.getByText("Total Sales (GMV)").filter({ visible: true }).first(), 900);
  await wait(1400);
  await hover(page.getByText("Real Profit", { exact: true }).filter({ visible: true }).first(), 800);
  await wait(1800);
  await hover(page.getByText("Profit Performance"), 800);
  await wait(600);
  await hover(page.getByText("Operating expenses").filter({ visible: true }).first(), 700);
  await wait(900);
  await hover(page.getByText("Real Profit", { exact: true }).filter({ visible: true }).nth(1), 600);
  await wait(1600);
  await hover(page.getByText(/Kuih Lapis Box is losing money/), 900);
  await wait(1800);
  await hover(page.getByText(/Bandung Rose Syrup 1L is almost out/), 600);
  await wait(1500);

  // 2. TikTok Shop
  marker("tiktok");
  await hover(page.getByText("TikTok Shop connected").filter({ visible: true }).first(), 900);
  await wait(1300);
  await click(page.getByRole("button", { name: "Profile" }));
  await wait(700);
  await click(page.getByText("Profile", { exact: true }).filter({ visible: true }).last(), 500);
  await settle(1200);
  await click(page.getByText("Integrations", { exact: true }).filter({ visible: true }).first(), 800);
  await wait(1200);
  await click(page.locator("button", { hasText: "TikTok Shop" }).filter({ visible: true }).first(), 800);
  await settle(1800);
  await hover(page.getByText("Connected", { exact: true }).filter({ visible: true }).first(), 800);
  await wait(1500);
  await scroll(320, 1100);
  await wait(1800);

  // 3. Products: margins, loss-making, low stock
  marker("products");
  await click(nav("Products"), 900);
  await settle(1500);
  await hover(page.getByText(/^margin$/i).filter({ visible: true }).first(), 900);
  await wait(1500);
  await click(page.getByRole("button", { name: "Loss-Making", exact: true }), 800);
  await wait(2200);
  await click(page.getByRole("button", { name: "Low Stock", exact: true }), 700);
  await wait(2200);
  await click(page.getByRole("button", { name: "All", exact: true }).filter({ visible: true }).last(), 700);
  await wait(1000);

  // 4. Product Profit
  marker("product-profit");
  await click(nav("Product Profit"), 900);
  await settle(1800);
  await hover(page.getByText(/^most profitable products$/i), 800);
  await wait(1500);
  await hover(page.getByText(/^loss-making products$/i), 800);
  await wait(1500);
  await scroll(380, 1000);
  await wait(1800);

  // 5. New manual order -> Save & Send WhatsApp (blocked, nothing sent)
  marker("new-order");
  await click(page.getByText("New Order", { exact: true }).filter({ visible: true }).first(), 900);
  await page.waitForURL(/\/new-order/, { timeout: 15000 });
  await settle(1200);
  await typeIn(page.getByPlaceholder("e.g. Siti Aminah"), "Melissa Chong");
  await wait(300);
  await typeIn(page.getByPlaceholder("123456789"), "100000115", 70);
  await wait(300);
  const sel = page.locator("select").filter({ has: page.locator("option", { hasText: "Iced Milo Dinosaur" }) }).filter({ visible: true }).first();
  await click(sel, 700);
  await wait(400);
  await sel.selectOption({ value: "Teh Tarik Premix (10 sachets)" });
  await wait(1200);
  const qty = page.getByPlaceholder("1", { exact: true });
  await click(qty, 600);
  await page.keyboard.press("Control+A");
  await page.keyboard.type("4", { delay: 90 });
  await wait(900);
  await hover(page.getByPlaceholder("0.00"), 600);
  await wait(1000);
  await click(page.getByRole("button", { name: "Paid", exact: true }), 700);
  await wait(800);
  marker("whatsapp-click");
  await click(page.getByRole("button", { name: /Save & Send WhatsApp/ }), 900);
  await wait(3000);
  marker("orders-after");
  if (!/\/orders/.test(page.url())) {
    await click(nav("Orders"), 900);
  }
  await settle(1800);
  await hover(page.getByText("Melissa Chong").filter({ visible: true }).first(), 900);
  await wait(2000);
  } // end scenes 1-5

  // 6. Expenses
  marker("expenses");
  await click(nav("Expenses"), 900);
  await settle(1800);
  await hover(page.getByText(/expenses by category/i).filter({ visible: true }).first(), 900);
  await wait(1500);
  await hover(page.getByText("TikTok Shop ads").filter({ visible: true }).first(), 800);
  await wait(1800);

  // 7. Reports
  marker("reports");
  await click(nav("Reports"), 900);
  await settle(1800);
  await hover(page.getByText("Sales Report", { exact: true }), 800);
  await wait(900);
  await hover(page.getByText("Profit Report", { exact: true }), 600);
  await wait(900);
  await hover(page.getByText("Stock Report", { exact: true }), 600);
  await wait(900);
  await hover(page.getByText("Financial Report (P&L)"), 600);
  await wait(1200);
  await click(page.getByText("View details").filter({ visible: true }).first(), 800);
  await settle(2200);
  await scroll(400, 1100);
  await wait(2200);
  marker("end");
  await wait(500);
} catch (e) {
  console.log("FAIL", e.message.split("\n")[0]);
  await page.screenshot({ path: path.join(raw, "record-fail.jpg"), type: "jpeg", quality: 70 }).catch(() => {});
}

await cdp.send("Page.stopScreencast").catch(() => {});
events.end = now();
fs.writeFileSync(path.join(raw, "events.json"), JSON.stringify(events));
console.log("frames", events.frames.length, "duration", (events.end - events.start).toFixed(1), "whatsapp", events.whatsapp ? "captured" : "none");
await ctx.close();
