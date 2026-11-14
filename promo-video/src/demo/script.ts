// Demo video edit decision list + voiceover (30fps, 1920x1080).
// Each segment plays a slice [from, to] (seconds) of a recorded take at `rate`.
export const DFPS = 30;
export const INTRO = 150; // frames
export const OUTRO = 180;
export const XFADE = 10;

export type Seg = {
  id: string;
  take: "take1" | "take2";
  from: number;
  to: number;
  rate: number;
  zoom: number;
  title: string;
  vo: string;
  whatsappCard?: boolean;
};

export const SEGS: Seg[] = [
  {
    id: "overview", take: "take1", from: 0.4, to: 31.5, rate: 1.3, zoom: 1.3, title: "Real profit, not just sales",
    vo: "This is Bossify on the web. Your shop sold fourteen hundred ringgit this month. But after product costs, fees and expenses, your real profit is two hundred and forty four. That's the number that matters. And Bossify tells you what to fix: one product is losing money, and two are almost out of stock.",
  },
  {
    id: "tiktok", take: "take1", from: 32.4, to: 55.8, rate: 1.45, zoom: 1.25, title: "TikTok Shop auto-sync",
    vo: "Connect your TikTok Shop once. Orders and products sync automatically, so your costs, stock and profit stay up to date without copying anything.",
  },
  {
    id: "products", take: "take1", from: 56.2, to: 75.5, rate: 1.25, zoom: 1.3, title: "Profit & stock per product",
    vo: "Every product shows its price, cost, profit and margin. Filter the ones losing money, or the ones you need to restock, in one click.",
  },
  {
    id: "product-profit", take: "take1", from: 75.7, to: 91.1, rate: 1.35, zoom: 1.2, title: "Best sellers vs money losers",
    vo: "See which products really make you money, and which ones are quietly eating your profit.",
  },
  {
    id: "new-order", take: "take1", from: 91.3, to: 113.9, rate: 1.6, zoom: 1.4, title: "Manual orders in seconds",
    vo: "Selling on WhatsApp or walk-in? Add a manual order in seconds. Pick the product, and Bossify fills in the price and checks your stock.",
  },
  {
    id: "whatsapp", take: "take1", from: 114.0, to: 124.1, rate: 1.1, zoom: 1.2, title: "WhatsApp confirmation, one tap", whatsappCard: true,
    vo: "Then send the order confirmation on WhatsApp in one tap.",
  },
  {
    id: "expenses", take: "take2", from: 3.9, to: 15.5, rate: 1.15, zoom: 1.25, title: "Every expense counted",
    vo: "Add your ads, affiliate commissions and packaging, and they're counted in your real profit.",
  },
  {
    id: "reports", take: "take2", from: 15.6, to: 40.5, rate: 1.45, zoom: 1.25, title: "7 PDF reports",
    vo: "Need numbers for your accountant? Export seven PDF reports: sales, profit, stock, profit and loss, and more. Or open the details right here.",
  },
];

export const segFrames = (s: Seg) => Math.round(((s.to - s.from) / s.rate) * DFPS);

/** Start frame of each segment on the timeline (segments overlap by XFADE). */
export const timeline = () => {
  let t = INTRO - XFADE;
  return SEGS.map((s) => {
    const start = t;
    t += segFrames(s) - XFADE;
    return { seg: s, start, dur: segFrames(s) };
  });
};
export const DEMO_TOTAL = (() => {
  const tl = timeline();
  const last = tl[tl.length - 1];
  return last.start + last.dur - XFADE + OUTRO;
})();

export const INTRO_VO = { id: "d00-intro", text: "Here's a two minute tour of Bossify." };
export const OUTRO_VO = { id: "d99-outro", text: "Bossify. Know your real profit. On Google Play and the web." };
