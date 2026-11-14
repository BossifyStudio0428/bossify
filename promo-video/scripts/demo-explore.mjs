// Read-only tour of the signed-in web app: clicks sidebar items like a person would
// (direct URL loads bounce back to "/") and screenshots each page. Nothing is saved
// or submitted. Usage: node scripts/demo-explore.mjs "Orders" "Inventory" ...
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "demo-raw/explore");
fs.mkdirSync(out, { recursive: true });
const items = process.argv.slice(2);
const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge",
  headless: true,
  viewport: { width: 1600, height: 900 },
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
await page.waitForTimeout(2000);
const nav = page.locator("aside, nav").first();
for (const label of items) {
  try {
    const link = nav.getByText(label, { exact: true }).first();
    await link.click({ timeout: 5000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1800);
    const name = label.replace(/[^a-z0-9]+/gi, "_").toLowerCase() + ".jpg";
    await page.screenshot({ path: path.join(out, name), type: "jpeg", quality: 70, fullPage: true });
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    console.log(label, "->", new URL(page.url()).pathname, "height", h, name);
  } catch (e) {
    console.log("ERR", label, e.message.split("\n")[0]);
  }
}
await ctx.close();
