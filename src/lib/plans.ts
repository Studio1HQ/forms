export type Period = "monthly" | "yearly";

export const CURRENCIES = ["INR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

/**
 * Prices are for a month. Everything in Free is in every plan. Paid plans add:
 * - credits: AI credits a month (Free gets them once)
 * - blast: emails a month they will be able to send to people who registered
 * - setups: times a month Studio1 sets something up for them, through the Requests page
 * - unbranded: their forms don't show One Forms' name
 * - doneLink: a button to their own site after someone submits
 */
export const PLANS = [
  { id: "free", name: "Free", price: { INR: 0, USD: 0 }, credits: 30, blast: 20, setups: 0, unbranded: false, doneLink: false, about: "For trying One Forms, with no card needed." },
  { id: "starter", name: "Starter", price: { INR: 1599, USD: 19 }, credits: 175, blast: 1000, setups: 1, unbranded: true, doneLink: false, about: "For one person making a few forms a month." },
  { id: "growth", name: "Growth", price: { INR: 5799, USD: 69 }, credits: 700, blast: 5000, setups: 3, unbranded: true, doneLink: true, about: "For teams that run events every month." },
  { id: "scale", name: "Scale", price: { INR: 24999, USD: 299 }, credits: 3500, blast: 25000, setups: 10, unbranded: true, doneLink: true, about: "For communities that run many events at once." },
] as const;

export type Plan = (typeof PLANS)[number];

export const planOf = (id: string): Plan => PLANS.find((plan) => plan.id === id) ?? PLANS[0];

/** The first plan with the button to the owner's own site. */
export const DONE_LINK_PLAN = PLANS.find((plan) => plan.doneLink)!.name;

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
