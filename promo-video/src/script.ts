// Single source of truth for timing + voiceover lines (30fps).
export const FPS = 30;
export const SCENES = {
  hook: { from: 0, dur: 120 },
  tiktok: { from: 120, dur: 95 },
  profit: { from: 215, dur: 150 },
  inventory: { from: 365, dur: 100 },
  orders: { from: 465, dur: 150 },
  reports: { from: 615, dur: 100 },
  end: { from: 715, dur: 105 },
};
export const TOTAL = 820;
export const VO = [
  { id: "01-hook", at: 2, text: "TikTok seller? You sold five hundred ringgit. But how much did you keep?" },
  { id: "02-tiktok", at: 142, text: "Bossify syncs your TikTok Shop orders automatically." },
  { id: "03-profit", at: 243, text: "And shows your real profit, after every cost." },
  { id: "04-inventory", at: 371, text: "Track stock, cost and profit for every product." },
  { id: "05-orders", at: 471, text: "Add manual orders too, and send WhatsApp receipts in one tap." },
  { id: "06-reports", at: 621, text: "Export seven PDF reports." },
  { id: "07-end", at: 725, text: "Bossify. On Google Play and the web." },
];
