// Seeds demo data into the signed-in Bossify account THROUGH THE WEB UI (approved by
// the owner for the demo video): products with cost prices, operating expenses and
// manual orders with fake customer names/phones. Progress is logged to
// demo-raw/seed-progress.json so a re-run skips what is already done (no duplicates).
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const SITE = "https://tanstack-start-app.bossifystudio.workers.dev";
const root = path.resolve(import.meta.dirname, "..");
const progFile = path.join(root, "demo-raw/seed-progress.json");
fs.mkdirSync(path.dirname(progFile), { recursive: true });
const done = new Set(fs.existsSync(progFile) ? JSON.parse(fs.readFileSync(progFile, "utf8")) : []);
const mark = (id) => {
  done.add(id);
  fs.writeFileSync(progFile, JSON.stringify([...done], null, 1));
  console.log("ok", id);
};

const PRODUCTS = [
  { name: "Iced Milo Dinosaur", price: "8.00", cost: "4.50", stock: "80", unit: "pieces" },
  { name: "Teh Tarik Premix (10 sachets)", price: "18.00", cost: "9.50", stock: "60", unit: "packs" },
  { name: "Pandan Cake Slice", price: "6.00", cost: "2.80", stock: "30", unit: "pieces" },
  { name: "Kuih Lapis Box", price: "12.00", cost: "13.50", stock: "25", unit: "boxes" },
  { name: "Bandung Rose Syrup 1L", price: "15.00", cost: "8.00", stock: "4", unit: "bottles" },
  { name: "Coconut Shake", price: "9.00", cost: "4.00", stock: "3", unit: "pieces" },
  // No cost yet: the demo video adds it on camera.
  { name: "Kopi Peng (Bottle)", price: "7.00", cost: "", stock: "40", unit: "bottles" },
  { name: "Teh O Ais Limau (Bottle)", price: "6.00", cost: "", stock: "40", unit: "bottles" },
];
const EXPENSES = [
  { cat: "Advertising", amount: "120.00", desc: "TikTok Shop ads" },
  { cat: "Affiliate / Influencer", amount: "80.00", desc: "Affiliate commission" },
  { cat: "Other", amount: "45.00", desc: "Packaging & bubble wrap" },
];
const ORDERS = [
  ["Aisyah Rahman", "100000101", "Teh Tarik Premix (10 sachets)", 5, "Paid"],
  ["Tan Wei Ling", "100000102", "Iced Milo Dinosaur", 10, "Paid"],
  ["Kumar Raj", "100000103", "Pandan Cake Slice", 12, "Paid"],
  ["Farah Nadia", "100000104", "Teh Tarik Premix (10 sachets)", 8, "Paid"],
  ["Jason Tan", "100000105", "Kuih Lapis Box", 4, "Paid"],
  ["Nurul Izzah", "100000106", "Iced Milo Dinosaur", 15, "Paid"],
  ["Lim Mei Ying", "100000107", "Fresh Lemonade Cold Drinks", 10, "Paid"],
  ["Hafiz Azman", "100000108", "Teh Tarik Premix (10 sachets)", 10, "Paid"],
  ["Siti Aminah", "100000109", "Pandan Cake Slice", 10, "Unpaid"],
  ["Daniel Wong", "100000110", "Iced Milo Dinosaur", 12, "Paid"],
  ["Priya Devi", "100000111", "Teh Tarik Premix (10 sachets)", 6, "Pending"],
  ["Amir Hakim", "100000112", "Kuih Lapis Box", 5, "Paid"],
  ["Grace Lee", "100000113", "Teh Tarik Premix (10 sachets)", 12, "Paid"],
  ["Zulkifli Omar", "100000114", "Iced Milo Dinosaur", 8, "Unpaid"],
  ["Wong Kar Mun", "100000116", "Kopi Peng (Bottle)", 6, "Paid"],
  ["Nadia Yusof", "100000117", "Kopi Peng (Bottle)", 5, "Paid"],
  ["Hana Lim", "100000119", "Teh O Ais Limau (Bottle)", 6, "Paid"],
  ["Ravi Kumar", "100000120", "Teh O Ais Limau (Bottle)", 4, "Paid"],
];

const ctx = await chromium.launchPersistentContext(path.join(root, ".demo-profile"), {
  channel: "msedge",
  headless: true,
  viewport: { width: 1600, height: 900 },
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
const nav = () => page.locator("aside, nav").first();
const home = async () => {
  await page.goto(SITE + "/", { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(1500);
};
const go = async (label) => {
  await home();
  await nav().getByText(label, { exact: true }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
};
const fail = async (id, e) => {
  await page.screenshot({ path: path.join(root, `demo-raw/seed-fail-${id.replace(/\W+/g, "_")}.jpg`), type: "jpeg", quality: 70 }).catch(() => {});
  console.log("FAIL", id, e.message.split("\n")[0]);
  await ctx.close();
  process.exit(1);
};

// ---- products ----
for (const p of PRODUCTS) {
  const id = "product:" + p.name;
  if (done.has(id)) continue;
  try {
    await go("Products");
    if (await page.getByText(p.name, { exact: true }).count()) { mark(id); continue; }
    await page.getByRole("button", { name: /Add Product/ }).click();
    await page.waitForTimeout(1200);
    await page.getByPlaceholder("e.g. Kuih Lapis, Baju Kurung...").fill(p.name);
    await page.locator('xpath=//*[normalize-space(text())="CATEGORY" or normalize-space(text())="Category"]/following::button[normalize-space()="Food"][1]').click();
    const money = page.getByPlaceholder("e.g. 5.00");
    await money.nth(0).fill(p.price);
    if (p.cost) await money.nth(1).fill(p.cost);
    await page.getByPlaceholder("e.g. 24").fill(p.stock);
    await page.getByRole("button", { name: new RegExp("^" + p.unit) }).first().click();
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.getByPlaceholder("e.g. Kuih Lapis, Baju Kurung...").waitFor({ state: "detached", timeout: 15000 });
    await page.waitForTimeout(1500);
    mark(id);
  } catch (e) { await fail(id, e); }
}

// ---- expenses ----
for (const x of EXPENSES) {
  const id = "expense:" + x.desc;
  if (done.has(id)) continue;
  try {
    await go("Expenses");
    if (await page.getByText(x.desc, { exact: true }).count()) { mark(id); continue; }
    await page.getByRole("button", { name: /Add expense/ }).click();
    await page.waitForTimeout(1000);
    const dlg = page.getByRole("dialog").or(page.locator("div").filter({ hasText: /^New expense/ }).last());
    await page.getByRole("button", { name: x.cat, exact: true }).click();
    await page.getByPlaceholder("0.00").fill(x.amount);
    // Description is the text input right after the amount field.
    const desc = page.locator("input:not([type=date]):not([type=number])").filter({ hasNot: page.locator("[placeholder]") }).last();
    await page.locator('xpath=//*[normalize-space(text())="DESCRIPTION" or normalize-space(text())="Description"]/following::input[1]').fill(x.desc).catch(async () => desc.fill(x.desc));
    await page.getByRole("button", { name: "Save", exact: true }).last().click();
    await page.getByText("New expense").waitFor({ state: "detached", timeout: 15000 });
    await page.waitForTimeout(1200);
    void dlg;
    mark(id);
  } catch (e) { await fail(id, e); }
}

// ---- orders ----
for (const [name, phone, product, qty, status] of ORDERS) {
  const id = "order:" + name;
  if (done.has(id)) continue;
  try {
    await home();
    await page.getByText("New Order", { exact: true }).first().click();
    await page.waitForURL(/\/new-order/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1200);
    await page.getByPlaceholder("e.g. Siti Aminah").fill(name);
    await page.getByPlaceholder("123456789").fill(phone);
    await page.locator("select").filter({ has: page.locator("option", { hasText: "Iced Milo Dinosaur" }) }).first().selectOption({ value: product });
    await page.waitForTimeout(400);
    const qtyBox = page.getByPlaceholder("1", { exact: true });
    await qtyBox.fill(String(qty));
    await page.waitForTimeout(400);
    const amount = await page.getByPlaceholder("0.00").inputValue();
    if (!amount || Number(amount) <= 0) throw new Error("amount did not auto-fill: " + amount);
    await page.getByRole("button", { name: status, exact: true }).click();
    await page.getByRole("button", { name: "Save Order", exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/new-order"), { timeout: 20000 });
    await page.waitForTimeout(1200);
    console.log("   ", name, product, "x" + qty, "RM", amount, status);
    mark(id);
  } catch (e) { await fail(id, e); }
}

await ctx.close();
console.log("SEED_DONE");
