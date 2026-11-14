// Main take "v3": the signed-in Bossify web app, beat by beat (src/demo2/script.ts, from b02).
// DRY=1 rehearses but skips the clicks that save data (Save Order, product Save,
// expense Save, WhatsApp Remind). WhatsApp never opens: nothing is sent.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { startRecorder } from "./rec-lib.mjs";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const PLAY = "https://play.google.com/store/apps/details?id=com.zhstudio.bossify&hl=en";
const DRY = process.env.DRY === "1";
const TAKE = process.env.TAKE || (DRY ? "v3-dry" : "v3");
const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "demo-raw", TAKE);
fs.mkdirSync(dir, { recursive: true });
const voSec = JSON.parse(fs.readFileSync(path.join(root, "src/demo2/vo.json"), "utf8"));

// Demo data used on camera (fake customer, demo product without a cost yet)
const NEW_CUSTOMER = { name: "Chong Wai Kit", phone: "100000122", product: "Pandan Cake Slice", qty: "2" };
const COST_PRODUCT = { name: "Teh O Ais Limau (Bottle)", cost: "2.60" };
const NEW_EXPENSE = { cat: "Other", amount: "30.00", desc: "Bubble mailers" };
// What each page shows once its data has actually loaded (so no half-empty frames).
const READY = {
  Products: COST_PRODUCT.name, Orders: /ORD-\d/, Overview: "Profit Performance", Expenses: "TikTok Shop ads",
  Profit: "Net Profit", Reports: "Sales Report", Customers: "Grace Lee", Campaigns: "11.11", "WhatsApp Templates": /order confirmation template/i,
};

const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge", headless: true, viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2,
});
await ctx.route(/(wa\.me|whatsapp\.com)/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "" }));
ctx.on("page", (p) => setTimeout(() => p.close().catch(() => {}), 600));
const page = ctx.pages()[0] ?? (await ctx.newPage());
page.setDefaultTimeout(8000);
const vis = (l) => l.filter({ visible: true }).first();
const nav = (label) => vis(page.locator("aside, nav").first().getByText(label, { exact: true }));
const profileBtn = () => vis(page.getByRole("button", { name: "Profile" }).or(page.locator("button").filter({ hasText: /^BO$/ })));

// off camera: Settings > Integrations
await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
await page.waitForTimeout(1500);
await profileBtn().click();
await page.waitForTimeout(400);
await vis(page.getByText("Profile", { exact: true })).click();
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1200);
await vis(page.getByText("Integrations", { exact: true })).click();
await page.waitForTimeout(1500);

// off camera (real run only): clear the demo product's cost so it can be added on camera
if (!DRY) {
  await nav("Products").click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await vis(page.getByText(COST_PRODUCT.name)).waitFor({ timeout: 15000 });
  await vis(page.locator("tr").filter({ hasText: COST_PRODUCT.name })).locator("button").nth(-2).click();
  await page.waitForTimeout(900);
  await page.getByPlaceholder("e.g. 5.00").nth(1).fill("");
  await vis(page.getByRole("button", { name: "Save", exact: true })).click();
  await page.waitForTimeout(2000);
  await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(1200);
  await profileBtn().click();
  await page.waitForTimeout(400);
  await vis(page.getByText("Profile", { exact: true })).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1200);
  await vis(page.getByText("Integrations", { exact: true })).click();
  await page.waitForTimeout(1500);
  console.log("   cost cleared off camera");
}

const R = await startRecorder({ ctx, page, dir, voSec, dry: DRY });
const { hover, click, typeIn, scroll, loading, beat, wait } = R;
async function navTo(label, ms = 600, readyText = READY[label] ?? null) {
  const before = page.url();
  await click(nav(label), ms);
  await loading(async () => {
    await wait(500);
    if (page.url() === before) { console.log("   retry nav", label); await nav(label).click().catch(() => {}); }
    if (readyText) await vis(page.getByText(readyText)).waitFor({ timeout: 15000 }).catch(() => console.log("   not ready:", label));
  });
}

try {
  // TikTok connected -> Sync -> TikTok products in Bossify
  await beat("b02");
  await hover(vis(page.locator("button", { hasText: "TikTok Shop" })), 500);
  await click(vis(page.locator("button", { hasText: "TikTok Shop" })), 250);
  await loading(() => vis(page.getByText("Sync pending orders now", { exact: true })).waitFor({ timeout: 15000 }));
  await hover(vis(page.getByText("Connected", { exact: true })), 450);
  await click(vis(page.getByText("Sync pending orders now", { exact: true })), 500);
  await wait(1200);
  await navTo("Products", 550);
  await click(vis(page.getByRole("button", { name: /^TikTok \(/ })), 500);
  await wait(500);
  await hover(vis(page.getByText("Fresh Lemonade Cold Drinks")), 450);

  // Orders
  await beat("b03");
  await navTo("Orders", 550);
  await hover(vis(page.getByText("Sync TikTok orders", { exact: true })), 450);
  await wait(300);
  const firstRow = vis(page.locator("tr").filter({ hasText: "ORD-" }));
  for (const i of [0, 1, 2]) { await hover(firstRow.locator("td").nth(i), 380); await wait(200); }
  await hover(firstRow.getByText(/^(Paid|Unpaid|Pending)$/), 380);
  await wait(200);
  await hover(firstRow.locator("td").nth(4), 380);

  // Manual order
  await beat("b04");
  await click(vis(page.getByText("New Order", { exact: true })), 550);
  await loading(() => page.waitForURL(/\/new-order/, { timeout: 15000 }));

  await beat("b05");
  await typeIn(page.getByPlaceholder("e.g. Siti Aminah"), NEW_CUSTOMER.name);
  await typeIn(page.getByPlaceholder("123456789"), NEW_CUSTOMER.phone, 45);
  const sel = vis(page.locator("select").filter({ has: page.locator("option", { hasText: NEW_CUSTOMER.product }) }));
  await click(sel, 450);
  await sel.selectOption({ value: NEW_CUSTOMER.product });
  await wait(300);
  await click(page.getByPlaceholder("1", { exact: true }), 400);
  await page.keyboard.press("Control+A");
  await page.keyboard.type(NEW_CUSTOMER.qty, { delay: 60 });
  await wait(250);
  await hover(page.getByPlaceholder("0.00"), 400);
  await wait(200);
  await click(page.getByRole("button", { name: "Paid", exact: true }), 450);

  await beat("b06");
  await click(page.getByRole("button", { name: "Save Order", exact: true }), 500, { save: true });
  await loading(async () => {
    if (!DRY) await page.waitForURL((u) => !u.pathname.startsWith("/new-order"), { timeout: 20000 }).catch(() => {});
    if (!DRY) await vis(page.getByText(NEW_CUSTOMER.name)).waitFor({ timeout: 15000 }).catch(() => {});
  });
  if (!/\/orders/.test(page.url())) await navTo("Orders", 500);
  if (!DRY) await hover(vis(page.getByText(NEW_CUSTOMER.name)), 500);

  // Add product cost
  await beat("b07");
  await navTo("Products", 550);
  const prow = vis(page.locator("tr").filter({ hasText: COST_PRODUCT.name }));
  await hover(prow.getByText(COST_PRODUCT.name), 450);
  await click(prow.locator("button").nth(-2), 450);
  await R.visualIdle(350, 2500);
  const cost = page.getByPlaceholder("e.g. 5.00").nth(1);
  await cost.scrollIntoViewIfNeeded();
  await R.visualIdle(300, 1500);
  await click(cost, 450);
  await page.keyboard.press("Control+A");
  await page.keyboard.type(COST_PRODUCT.cost, { delay: 90 });
  await wait(250);

  await beat("b08");
  await click(vis(page.getByRole("button", { name: "Save", exact: true })), 450, { save: true });
  if (DRY) { await page.keyboard.press("Escape"); await navTo("Products", 300); }
  await R.visualIdle(400, 3000);
  const prow2 = vis(page.locator("tr").filter({ hasText: COST_PRODUCT.name }));
  await hover(prow2.getByText(/^-?\d+%$/), 500);
  await wait(400);

  // Real profit & margin
  await beat("b09");
  await navTo("Overview", 550);
  await hover(vis(page.getByText("Profit Performance", { exact: true })), 450);
  await wait(200);
  await hover(vis(page.getByText("Revenue", { exact: true })), 350);
  await wait(200);
  await hover(vis(page.getByText(/^Profit margin/)), 500);

  // Expenses
  await beat("b10");
  await navTo("Expenses", 550);
  await hover(vis(page.getByText(/this month's total/i)), 450);

  await beat("b11");
  await click(vis(page.getByRole("button", { name: /Add expense/ })), 500);
  await R.visualIdle(300, 2000);
  await click(page.getByRole("button", { name: NEW_EXPENSE.cat, exact: true }), 450);
  await typeIn(page.getByPlaceholder("0.00"), NEW_EXPENSE.amount, 70);
  await typeIn(page.getByPlaceholder("0.00").locator("xpath=following::input[1]"), NEW_EXPENSE.desc, 45);
  await click(vis(page.getByRole("button", { name: "Save", exact: true })), 450, { save: true });
  if (DRY) await page.keyboard.press("Escape");
  await R.visualIdle(400, 3000);
  await hover(vis(page.getByText(/this month's total/i)), 450);

  // Profit page
  await beat("b12");
  await navTo("Profit", 550);
  await hover(vis(page.getByText(/^real profit$/i)), 450);
  await wait(200);
  await hover(vis(page.getByText(/margin$/)), 400);
  R.events.notes.grossSales = await vis(page.getByText("Gross Sales", { exact: true }).locator("xpath=following::*[1]")).innerText().catch(() => null);
  console.log("   gross sales:", R.events.notes.grossSales);

  await beat("b13");
  await scroll(420, 1400);
  for (const t of ["Gross Sales", "Product Cost", "Platform Fee", "Shipping Cost", "Contribution Profit"]) {
    await hover(vis(page.getByText(t, { exact: true })), 330);
  }
  await scroll(380, 1300);
  await hover(vis(page.getByText(/^operating expenses$/i)), 400);

  await beat("b14");
  await hover(vis(page.getByText("Net Profit", { exact: true })), 500);
  await wait(400);

  // Reports
  await beat("b15");
  await navTo("Reports", 550);
  for (const r of ["Sales Report", "Profit Report", "Stock Report", "Financial Report (P&L)", "Customer Statement", "Supplier Report", "Order Status & Reconciliation"]) {
    await hover(vis(page.getByText(new RegExp("^" + r.replace(/[()&]/g, ".")))), 360);
    await wait(360);
  }

  // Orders & WhatsApp
  await beat("b16");
  await navTo("Orders", 550);
  await click(vis(page.getByRole("button", { name: /^Unpaid/ })), 500);
  await R.visualIdle(350, 2000);

  await beat("b17");
  const remind = vis(page.locator("tr").filter({ hasText: "Zulkifli Omar" })).getByRole("button", { name: "Remind" });
  await hover(remind, 500);
  await wait(300);
  await click(remind, 200, { save: true });
  await wait(900);
  // the real WhatsApp message templates (English) used for confirmations and reminders
  await navTo("WhatsApp Templates", 550);
  await hover(vis(page.locator("textarea")), 500, 0.3, 0.4);
  await wait(500);
  await hover(page.locator("textarea").filter({ visible: true }).nth(1), 500, 0.3, 0.4);
  await wait(500);

  // Customers
  await beat("b18");
  await navTo("Customers", 550);
  await hover(vis(page.getByText("Grace Lee", { exact: true })), 450);
  await click(vis(page.getByText("Grace Lee", { exact: true })), 250);
  await loading(() => vis(page.getByText(/order history|orders/i)).waitFor({ timeout: 10000 }).catch(() => {}));
  await scroll(300, 1100);

  // Alerts
  await beat("b19");
  await navTo("Alerts", 550);
  await scroll(200, 900);

  // Campaigns
  await beat("b20");
  await navTo("Campaigns", 550);
  await hover(vis(page.getByText("11.11", { exact: true })), 450);
  await click(vis(page.getByText("11.11", { exact: true })), 250);
  await loading(() => wait(400));

  // 3 languages (hover only, nothing selected)
  await beat("b21");
  await click(profileBtn(), 500);
  await wait(300);
  await click(vis(page.getByText("Profile", { exact: true })), 300);
  await loading(() => wait(400));
  await click(vis(page.getByText("Account", { exact: true })), 450);
  await R.visualIdle(300, 1500);
  await click(vis(page.locator("button", { hasText: "Language" })), 450);
  await R.visualIdle(300, 1500);
  for (const l of ["English", "Bahasa Melayu", "简体中文"]) { await hover(vis(page.getByText(l, { exact: true })), 330); await wait(220); }

  // Plans
  await beat("b22");
  await R.moveTo(1000, 250, 400);
  R.events.clicks.push({ t: R.now(), x: 1000, y: 250 });
  await page.mouse.click(1000, 250); // tap the dimmed backdrop to close the sheet
  await R.visualIdle(300, 1500);
  await click(profileBtn(), 450);
  await wait(300);
  await click(vis(page.getByText("Subscription", { exact: true })), 300);
  await loading(() => vis(page.getByText("Business Plan", { exact: true })).waitFor({ timeout: 10000 }).catch(() => {}));
  // slow pass over each plan, matching the voiceover
  await hover(vis(page.getByText("Free Plan", { exact: true })), 450);
  await wait(900);
  await hover(vis(page.getByText("Pro Plan", { exact: true }).last()), 450);
  await wait(300);
  for (const t of ["Unlimited orders", "Unlimited products", "Full sales reports", "WhatsApp Templates"]) {
    await hover(vis(page.getByText(t, { exact: true })), 380);
    await wait(380);
  }
  await scroll(380, 1400);
  await hover(vis(page.getByText("Business Plan", { exact: true })), 450);
  await wait(300);
  for (const t of [/^5 devices/, /^All 7 PDF reports/, /^Unlimited report history/]) {
    await hover(vis(page.getByText(t)), 380);
    await wait(420);
  }

  // Google Play
  await beat("b23");
  await loading(async () => {
    await page.goto(PLAY, { waitUntil: "domcontentloaded" }).catch(() => {});
    await vis(page.getByText(/Bossify : Manage Like a Boss/)).waitFor({ timeout: 15000 }).catch(() => {});
    await wait(800);
  });
  await hover(vis(page.getByText(/Bossify : Manage Like a Boss/)), 600).catch(() => {});
  await wait(600);
  await hover(vis(page.getByText("Install", { exact: true })), 500).catch(() => {});
  await wait(800);
  await beat("end");
  await wait(200);
} catch (e) {
  console.log("FAIL at", R.beatId, e.message.split("\n")[0]);
  await page.screenshot({ path: path.join(dir, "fail.jpg"), type: "jpeg", quality: 70 }).catch(() => {});
}
await R.finish();
await ctx.close();
