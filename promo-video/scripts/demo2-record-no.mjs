// Reshoot take "no" (new order) for beats b04-b06: New Order form -> the app's own
// WhatsApp "Live preview" (English since fix 97291ed) -> Save & Send WhatsApp Confirmation.
// WhatsApp is blocked: the order is saved, but no message is sent.
// DRY=1 skips the save click.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { startRecorder } from "./rec-lib.mjs";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const DRY = process.env.DRY === "1";
const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "demo-raw", DRY ? "no-dry" : "no");
fs.mkdirSync(dir, { recursive: true });
const voSec = JSON.parse(fs.readFileSync(path.join(root, "src/demo2/vo.json"), "utf8"));
const CUSTOMER = { name: "Nur Iman", phone: "100000124", product: "Pandan Cake Slice", qty: "2" };

const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge", headless: true, viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2,
});
// WhatsApp's public "Chat on WhatsApp with …" page may open (it cannot send anything);
// WhatsApp Web itself, where a message could be sent, is blocked outright.
let waUrl = null;
await ctx.route(/web\.whatsapp\.com/, (r) => r.abort());
ctx.on("request", (r) => { if (/wa\.me|api\.whatsapp\.com/.test(r.url()) && !waUrl) waUrl = r.url(); });
const page = ctx.pages()[0] ?? (await ctx.newPage());
page.setDefaultTimeout(8000);
const vis = (l) => l.filter({ visible: true }).first();
const nav = (label) => vis(page.locator("aside, nav").first().getByText(label, { exact: true }));

// off camera: start on Orders, like the end of beat b03
await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
await page.waitForTimeout(1500);
await nav("Orders").click();
await vis(page.getByText(/ORD-\d/)).waitFor({ timeout: 15000 });
await page.waitForTimeout(1500);

const R = await startRecorder({ ctx, page, dir, voSec, dry: DRY });
const { hover, click, typeIn, scroll, loading, beat, wait } = R;
try {
  await beat("b04");
  await click(vis(page.getByText("New Order", { exact: true })), 550);
  await loading(() => page.waitForURL(/\/new-order/, { timeout: 15000 }));

  await beat("b05");
  await typeIn(page.getByPlaceholder("e.g. Siti Aminah"), CUSTOMER.name);
  await typeIn(page.getByPlaceholder("123456789"), CUSTOMER.phone, 45);
  const sel = vis(page.locator("select").filter({ has: page.locator("option", { hasText: CUSTOMER.product }) }));
  await click(sel, 450);
  await sel.selectOption({ value: CUSTOMER.product });
  await wait(300);
  await click(page.getByPlaceholder("1", { exact: true }), 400);
  await page.keyboard.press("Control+A");
  await page.keyboard.type(CUSTOMER.qty, { delay: 60 });
  await wait(250);
  await hover(page.getByPlaceholder("0.00"), 400);
  await wait(200);
  await click(page.getByRole("button", { name: "Paid", exact: true }), 450);

  await beat("b06");
  // the app's own WhatsApp preview, then save & send
  await scroll(520, 1300);
  const preview = vis(page.locator("pre"));
  await preview.scrollIntoViewIfNeeded();
  await R.visualIdle(400, 2000);
  await hover(preview, 600, 0.35, 0.25);
  await wait(900);
  await hover(preview, 500, 0.35, 0.7);
  await wait(700);
  const popupP = ctx.waitForEvent("page", { timeout: 20000 }).catch(() => null);
  await click(page.getByRole("button", { name: /Save & Send WhatsApp/ }), 600, { save: true });
  if (!DRY) {
    // film WhatsApp's own page with the prefilled message; hover only, never click
    const s0 = R.now();
    const popup = await popupP;
    if (popup) {
      await popup.getByText(/Chat on WhatsApp with/).waitFor({ timeout: 20000 }).catch(() => {});
      await popup.waitForLoadState("networkidle").catch(() => {});
      await R.switchTo(popup);
      await R.visualIdle(500, 3000);
      R.events.skips.push([s0 + 0.12, R.now()]);
      await hover(vis(popup.getByText(/Chat on WhatsApp with/)), 500);
      await wait(500);
      await hover(vis(popup.getByText(/Thank you for your order/)), 600);
      await wait(1400);
      await hover(vis(popup.getByText("Continue to WhatsApp Web")), 500); // hover only
      await wait(700);
      const s1 = R.now();
      await R.switchTo(page);
      await popup.close().catch(() => {});
      await page.bringToFront().catch(() => {});
      await loading(async () => {
        await page.waitForURL((u) => !u.pathname.startsWith("/new-order"), { timeout: 20000 }).catch(() => {});
        if (!/\/orders/.test(page.url())) { await nav("Orders").click().catch(() => {}); }
        await vis(page.getByText(CUSTOMER.name)).waitFor({ timeout: 15000 }).catch(() => {});
      });
      R.events.skips.push([s1 + 0.05, R.now()]);
    } else console.log("   no WhatsApp popup opened");
  }
  if (!DRY) await hover(vis(page.getByText(CUSTOMER.name)), 500);
  await wait(500);
  await beat("end");
  await wait(200);
} catch (e) {
  console.log("FAIL at", R.beatId, e.message.split("\n")[0]);
  await page.screenshot({ path: path.join(dir, "fail.jpg"), type: "jpeg", quality: 70 }).catch(() => {});
}
await R.finish();
console.log("whatsapp page:", waUrl ? decodeURIComponent(waUrl.split("text=")[1] || "").slice(0, 80) : "none");
await ctx.close();
