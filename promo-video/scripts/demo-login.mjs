// Opens a dedicated recording browser (Edge, own profile in .demo-profile) on the
// Bossify site and waits for YOU to pick a language and sign in by hand. Nothing is
// typed by the script. Sign-in is detected by the Supabase session the web app saves
// in localStorage (key sb-<project>-auth-token), not by the URL, because the
// language picker sits in front of /auth.
import path from "node:path";
import { chromium } from "playwright-core";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const profile = path.resolve(import.meta.dirname, "../.demo-profile");
const ctx = await chromium.launchPersistentContext(profile, {
  channel: "msedge",
  headless: false,
  viewport: { width: 1600, height: 900 },
  args: ["--start-maximized"],
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(`${SITE}/auth`);
await page.bringToFront();
console.log("WAITING_FOR_SIGN_IN");

const hasSession = (p) =>
  p.evaluate(() =>
    Object.keys(localStorage).some((k) => {
      if (!/^sb-.*-auth-token$/.test(k)) return false;
      try {
        return !!JSON.parse(localStorage.getItem(k) || "null")?.access_token;
      } catch {
        return false;
      }
    }),
  ).catch(() => false);

let ok = false;
const deadline = Date.now() + 20 * 60 * 1000;
while (Date.now() < deadline) {
  const p = ctx.pages()[0];
  if (!p) break; // window closed by hand
  await p.waitForTimeout(2000).catch(() => {});
  if (p.url().startsWith(SITE) && (await hasSession(p))) {
    await p.waitForTimeout(4000).catch(() => {}); // let the app finish writing state
    console.log("SIGNED_IN", new URL(p.url()).pathname);
    ok = true;
    break;
  }
}
if (!ok) console.log("NOT_SIGNED_IN");
await ctx.close().catch(() => {});
console.log("DONE");
