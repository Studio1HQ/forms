export type Period = "monthly" | "yearly";

export const CURRENCIES = ["INR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

/**
 * Prices are for a month. Everything in Free is in every plan. Paid plans add:
 * - credits: AI credits a month (Free gets them once)
 * - blast: emails a month to the people who answered their forms (lib/blasts.ts)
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

export const PERIODS = ["monthly", "yearly"] as const;

/** What an account keeps about its plan. Free accounts, and paid ones from before plans had an end, have no dates. */
export type PlanState = { plan: string; planUntil: Date | null; creditsResetAt: Date | null };

/** A payment that arrives late doesn't take the plan away at once. */
export const GRACE_DAYS = 2;
const DAY_MS = 86_400_000;

/** The same day some months on. The 31st becomes the last day of a shorter month. */
export function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months, 1);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return next;
}

/** When a plan that starts on a day is paid until, and when its credits are next made new. Credits never outlast the plan. */
export function planDates(period: Period, from: Date) {
  const planUntil = addMonths(from, period === "yearly" ? 12 : 1);
  const next = addMonths(from, 1);
  return { planUntil, creditsResetAt: next < planUntil ? next : null };
}

/**
 * What time has changed about an account, or null if nothing has.
 * - The plan ran out: back to Free, and the paid credits go with it.
 * - A month of a longer plan has passed: the credits are made new, not added to what is left.
 */
export function settled({ plan, planUntil, creditsResetAt }: PlanState, now = new Date()) {
  if (plan === "free" || !planUntil) return null;
  if (planUntil.getTime() + GRACE_DAYS * DAY_MS <= now.getTime()) return { plan: "free", planPeriod: null, planUntil: null, creditsResetAt: null, credits: 0 };
  if (!creditsResetAt || creditsResetAt > now || now >= planUntil) return null;
  let next = creditsResetAt;
  for (let months = 1; next <= now; months++) next = addMonths(creditsResetAt, months);
  return { credits: planOf(plan).credits, creditsResetAt: next < planUntil ? next : null };
}

/** The plan that counts right now, for an account nobody has opened since its plan ran out. */
export const currentPlan = (state: PlanState, now = new Date()): Plan => planOf(settled(state, now)?.plan ?? state.plan);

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
