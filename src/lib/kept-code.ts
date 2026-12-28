import { isReferralCode } from "./form";

/** How long a browser remembers the referral link a form was opened by. */
export const CODE_DAYS = 30;

type Store = Pick<Storage, "getItem" | "setItem">;
const keyOf = (slug: string) => `one-forms:ref:${slug}`;
/** Reading "localStorage" itself fails where a browser blocks storage, so it is read inside each try. */
const browser = (): Store => localStorage;

/**
 * Notes the code of the referral link someone opened a form by, in their own browser. If they leave and come back
 * later by the plain link, their response still counts for it. The newest link they opened wins.
 */
export function keepCode(slug: string, code: string, store = browser, now = Date.now()) {
  try {
    store().setItem(keyOf(slug), JSON.stringify({ code, at: now }));
  } catch {
    // Storage is blocked, as some browsers do inside another site. Only the link counts then.
  }
}

/** The code kept for this form, or "" when there is none or it is older than CODE_DAYS. The server still decides whether it is accepted. */
export function keptCode(slug: string, store = browser, now = Date.now()): string {
  try {
    const { code, at } = JSON.parse(store().getItem(keyOf(slug)) ?? "{}") as { code?: unknown; at?: unknown };
    if (typeof code !== "string" || typeof at !== "number") return "";
    const age = now - at;
    return age >= 0 && age < CODE_DAYS * 86_400_000 && isReferralCode(code) ? code : "";
  } catch {
    return "";
  }
}
