// Read-only: opens the Add Product and New Order forms and screenshots them (no submit).
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "demo-raw/explore");
fs.mkdirSync(out, { recursive: true });
const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge",
  headless: true,
  viewport: { width: 1600, height: 900 },
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
const shot = async (name) => {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, name), type: "jpeg", quality: 70, fullPage: true });
  const fields = await page.evaluate(() =>
    [...document.querySelectorAll("input, select, textarea, button")]
      .filter((e) => e.offsetParent)
      .map((e) => `${e.tagName.toLowerCase()}[${e.type || ""}] ${e.getAttribute("placeholder") || e.getAttribute("aria-label") || e.textContent.trim().slice(0, 40)}`)
      .slice(0, 80),
  );
  console.log("==", name, new URL(page.url()).pathname, "\n" + fields.join("\n"));
};
await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
await page.waitForTimeout(2000);
await page.locator("aside, nav").first().getByText("Products", { exact: true }).click();
await page.waitForLoadState("networkidle").catch(() => {});
await page.getByRole("button", { name: /Add Product/ }).click();
await shot("form_add_product.jpg");
await page.keyboard.press("Escape");
await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /New Order/ }).first().click().catch(async () => page.getByText("New Order").first().click());
await shot("form_new_order.jpg");
await ctx.close();
