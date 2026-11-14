// Opening take "open": Bossify sign-in page -> "Log in with TikTok Shop" ->
// TikTok Shop Seller Centre authorize dialog (nothing is authorized) -> Seller Centre products.
// Uses a signed-OUT copy of the recording profile (TikTok seller session kept).
// Safety: Bossify's OAuth callback is blocked, and Authorize/Confirm is never clicked.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { startRecorder } from "./rec-lib.mjs";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "demo-raw", "open");
fs.mkdirSync(dir, { recursive: true });
const voSec = JSON.parse(fs.readFileSync(path.join(root, "src/demo2/vo.json"), "utf8"));

const copy = path.join(root, "demo-raw/profile-signed-out");
fs.rmSync(copy, { recursive: true, force: true });
fs.cpSync(path.join(root, ".demo-profile"), copy, { recursive: true, filter: (s) => !/Singleton|lockfile|\\Cache\\|Code Cache|GPUCache/.test(s) });
const ctx = await chromium.launchPersistentContext(copy, { channel: "msedge", headless: true, viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2 });
await ctx.route(/\/api\/public\/oauth\/tiktok\/callback/, (r) => r.abort());
const page = ctx.pages()[0] ?? (await ctx.newPage());
page.setDefaultTimeout(10000);

// signed-out Bossify, English, empty login fields (no autofilled email/password on camera)
await page.goto(SITE + "/welcome", { waitUntil: "domcontentloaded" }).catch(() => {});
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^sb-/.test(k)) localStorage.removeItem(k); localStorage.setItem("bossify_lang", "en"); });
await page.goto(SITE + "/auth", { waitUntil: "networkidle" }).catch(() => {});
await page.waitForTimeout(1500);
for (const sel of ['input[type="email"]', 'input[type="password"]']) await page.locator(sel).first().fill("").catch(() => {});
await page.locator("body").click({ position: { x: 1500, y: 860 } }).catch(() => {});
await page.waitForTimeout(500);

const R = await startRecorder({ ctx, page, dir, voSec });
try {
  await R.beat("o1");
  await R.hover(page.getByText(/Know what you/).first(), 600);
  await R.wait(300);
  await R.click(page.getByRole("button", { name: /Log in with TikTok Shop/ }), 700);
  await R.loading(async () => {
    await page.waitForURL(/tiktok/, { timeout: 20000 });
    await page.getByText("Authorised shop").first().waitFor({ timeout: 20000 }).catch(() => {});
  });

  await R.beat("o2");
  // hide the contact email field for as long as the dialog is up
  const unblur = await R.blurBox(page.locator("input").filter({ hasText: "" }).and(page.locator('[value*="@"], input[placeholder*="mail" i]')).first().or(page.getByText(/@gmail\.com/).first()));
  await page.getByRole("button", { name: "Got it" }).click({ timeout: 1500 }).catch(() => {});
  await R.hover(page.getByText("Bossify", { exact: true }).first(), 600);
  await R.wait(300);
  await R.hover(page.getByText("Authorised shop").first(), 500);
  await R.wait(200);
  await R.hover(page.getByText("Bossify Test Shop").last(), 450);
  await R.wait(400);
  await R.hover(page.getByRole("button", { name: /Confirm to install|Authori[sz]e/ }).first(), 600); // hover only
  await R.wait(500);
  unblur();

  await R.beat("o3");
  await R.loading(async () => {
    await page.goto("https://seller-my.tiktok.com/product/manage?shop_region=MY", { waitUntil: "domcontentloaded" });
    await page.getByText("Fresh Lemonade Cold").first().waitFor({ timeout: 20000 }).catch(() => {});
  });
  await R.hover(page.getByText("Manage products").first(), 500);
  await R.wait(200);
  await R.hover(page.getByText("Fresh Lemonade Cold").first(), 600);
  await R.wait(300);
  await R.hover(page.getByText("RM5.00").first(), 450);
  await R.beat("end");
  await R.wait(200);
} catch (e) {
  console.log("FAIL at", R.beatId, e.message.split("\n")[0]);
  await page.screenshot({ path: path.join(dir, "fail.jpg"), type: "jpeg", quality: 70 }).catch(() => {});
}
await R.finish();
await ctx.close();
fs.rmSync(copy, { recursive: true, force: true });
