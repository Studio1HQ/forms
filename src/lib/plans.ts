export type Period = "monthly" | "yearly";

export const CURRENCIES = ["INR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Prices are for a month. Every plan has every feature: plans differ in AI credits
 * and in "blast", the emails a month they will be able to send to people who registered. */
export const PLANS = [
  { id: "free", name: "Free", price: { INR: 0, USD: 0 }, credits: 30, blast: 20, about: "For trying One Forms, with no card needed." },
  { id: "starter", name: "Starter", price: { INR: 1599, USD: 19 }, credits: 175, blast: 1000, about: "For one person making a few forms a month." },
  { id: "growth", name: "Growth", price: { INR: 5799, USD: 69 }, credits: 700, blast: 5000, about: "For teams that run events every month." },
  { id: "scale", name: "Scale", price: { INR: 24999, USD: 299 }, credits: 3500, blast: 25000, about: "For communities that run many events at once." },
] as const;

export type Plan = (typeof PLANS)[number];

/** Paying for a year costs eleven months. */
export const yearly = (price: number) => price * 11;

/** ₹24,999 or $299. Pass 2 decimals for the price of one credit. */
export const money = (amount: number, currency: Currency, decimals = 0) =>
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);

export const FREE_FEATURES = [
  { icon: "sections", text: "Forms with sections and conditions" },
  { icon: "design", text: "Banners, themes and website embeds" },
  { icon: "charts", text: "Response charts and CSV export" },
  { icon: "star", text: "GitHub star checks" },
  { icon: "referrals", text: "Referral codes and tracked links" },
  { icon: "agent", text: "Forms from your coding agent over MCP" },
] as const;
