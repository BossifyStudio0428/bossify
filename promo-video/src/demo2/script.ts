// Demo v2: one voiceover line per "beat". The recording drops a marker at the start
// of every beat; the edit plays each beat's slice of the recording at whatever
// speed makes it end when the line ends, so the screen follows the narration.
export const D2FPS = 30;

export type Beat = { id: string; vo: string; chip: string };

/** Problem intro, before any Bossify screen (typographic, no fake UI). */
export const INTRO_LINES = [
  { id: "i01", vo: "Selling on TikTok Shop? Your Seller Center shows how much you sold." },
  { id: "i02", vo: "But after product costs, platform fees, shipping, packaging and ads, how much do you actually keep?" },
  { id: "i03", vo: "That's why we built Bossify." },
];

export const BEATS: Beat[] = [
  // Opening take "open": Bossify sign-in -> TikTok authorize -> Seller Centre products
  { id: "o1", chip: "TikTok Shop", vo: "Start in Bossify, and log in with your TikTok Shop account." },
  { id: "o2", chip: "TikTok Shop", vo: "Authorize Bossify for your shop, right in TikTok Shop Seller Centre." },
  { id: "o3", chip: "TikTok Shop", vo: "These are the products in your TikTok Shop." },
  // Main take: Bossify connected -> Sync -> TikTok products in Bossify
  { id: "b02", chip: "TikTok Shop", vo: "Once connected, they sync straight into Bossify, and your TikTok Shop orders can sync too." },
  { id: "b03", chip: "Orders", vo: "Your orders and sales data are brought into one place: customer, product, amount, payment status, and profit." },
  { id: "b04", chip: "Manual orders", vo: "And not every order comes from TikTok." },
  { id: "b05", chip: "Manual orders", vo: "For orders from WhatsApp, Instagram, or walk-in customers, you can add them manually too." },
  { id: "b06", chip: "Manual orders", vo: "Bossify even prepares the WhatsApp confirmation for you. Save the order, send it in one tap, and everything stays together." },
  { id: "b07", chip: "Product cost", vo: "Next, add your actual product cost." },
  { id: "b08", chip: "Product cost", vo: "Now Bossify can show you what you actually keep." },
  { id: "b09", chip: "Real profit", vo: "Instead of looking at sales alone, you see your real profit and margin." },
  { id: "b10", chip: "Expenses", vo: "Because real profit isn't just sales minus product cost." },
  { id: "b11", chip: "Expenses", vo: "Bossify helps you account for the costs that are easy to miss, from platform fees and shipping, to packaging and other business expenses." },
  { id: "b12", chip: "Profit", vo: "So you get a clearer picture of what your business actually makes." },
  { id: "b13", chip: "Profit", vo: "See where your money goes, how much you're making, and which costs are eating into your profit." },
  { id: "b14", chip: "Profit", vo: "That's the difference between knowing your sales, and knowing your real profit." },
  { id: "b15", chip: "Reports", vo: "Need a deeper look? Bossify gives you detailed reports for sales, profit, stock, financial performance, customers, suppliers, and order reconciliation." },
  { id: "b16", chip: "Orders", vo: "Manage your orders and payment status in one place." },
  { id: "b17", chip: "WhatsApp", vo: "And send payment reminders and order confirmations through WhatsApp in just a few taps, using your own message templates." },
  { id: "b18", chip: "Customers", vo: "Keep your customer records organized, and see each customer's order history in one place." },
  { id: "b19", chip: "Alerts", vo: "Bossify also keeps an eye on the things that matter, with alerts for low stock and products that are losing money." },
  { id: "b20", chip: "Campaigns", vo: "Set up campaigns like eleven eleven, and see how much each one earns." },
  { id: "b21", chip: "3 languages", vo: "Built for Malaysian sellers, Bossify works in English, Bahasa Malaysia, and Chinese." },
  { id: "b22", chip: "Plans", vo: "Start with the Free Plan. Upgrade to Pro for unlimited orders and products, full reports, and WhatsApp templates. Or choose Business for five devices, all seven PDF reports, and unlimited report history." },
  { id: "b23", chip: "Google Play", vo: "Bossify is available for Android on Google Play." },
];
export const OUTRO_LINE = { id: "b99", vo: "Bossify. Know what you actually keep. Start free on the web, or get the Android app on Google Play." };
