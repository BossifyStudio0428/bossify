// Opens the recording browser on TikTok Shop's real "authorize Bossify" page and
// waits for YOU to sign in to your TikTok seller account. Nothing is typed or
// clicked by this script, and it closes the window as soon as the authorize
// page is showing, before anything can be authorized.
import path from "node:path";
import { chromium } from "playwright-core";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const root = path.resolve(import.meta.dirname, "..");
const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge",
  headless: false,
  viewport: { width: 1600, height: 900 },
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
// Never let the browser reach Bossify's OAuth callback (that would complete a connect/login).
await ctx.route(/\/api\/public\/oauth\/tiktok\/callback/, (r) => r.abort());

await page.goto(SITE + "/", { waitUntil: "domcontentloaded" }).catch(() => {});
const { authUrl } = await page.evaluate(async (u) => (await fetch(u, { method: "POST" })).json(), SITE + "/api/public/oauth/tiktok/login-start");
console.log("AUTH_HOST", new URL(authUrl).host);
await page.goto(authUrl).catch(() => {});
await page.bringToFront();
console.log("WAITING_FOR_TIKTOK_SIGN_IN");

const deadline = Date.now() + 20 * 60 * 1000;
let ok = false;
while (Date.now() < deadline) {
  const p = ctx.pages()[0];
  if (!p) break;
  await p.waitForTimeout(2000).catch(() => {});
  const state = await p.evaluate(() => ({
    url: location.href,
    text: document.body ? document.body.innerText.slice(0, 4000) : "",
    pw: !!document.querySelector("input[type=password]"),
  })).catch(() => null);
  if (!state) continue;
  const onAuth = /tiktokshop\.com\/open\/authorize/.test(state.url) || /authori[sz]e|授权/i.test(state.text);
  if (onAuth && !state.pw && /bossify/i.test(state.text)) {
    await p.waitForTimeout(3000).catch(() => {});
    await p.screenshot({ path: path.join(root, "demo-raw/tiktok-authorize.jpg"), type: "jpeg", quality: 75 }).catch(() => {});
    console.log("AUTHORIZE_PAGE_REACHED", new URL(state.url).host + new URL(state.url).pathname);
    ok = true;
    break;
  }
}
if (!ok) console.log("NOT_REACHED");
await ctx.close().catch(() => {});
console.log("DONE");
