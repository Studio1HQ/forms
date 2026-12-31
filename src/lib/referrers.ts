/** One referral code of one form. "opens" is null for people who may not see the form's views. */
export type CodeCount = { id: string; formId: string; form: string; name: string; code: string; active: boolean; registrations: number; /** Registrations with a confirmed GitHub star. */ stars: number; opens: number | null };
export type Referrer = { name: string; registrations: number; stars: number; opens: number | null; codes: CodeCount[] };

/**
 * Adds up the codes of all forms by the person or community they were made for, most registrations first.
 * Codes are made for each form, so the name is what they have in common. Capitals and extra spaces don't matter.
 */
export function groupReferrers(codes: CodeCount[]): Referrer[] {
  const groups = new Map<string, Referrer>();
  for (const code of codes) {
    const name = code.name.trim().replace(/\s+/g, " ");
    const key = name.toLowerCase();
    const group = groups.get(key) ?? { name, registrations: 0, stars: 0, opens: null, codes: [] };
    group.registrations += code.registrations;
    group.stars += code.stars;
    if (code.opens !== null) group.opens = (group.opens ?? 0) + code.opens;
    group.codes.push(code);
    groups.set(key, group);
  }
  const most = (a: { registrations: number; opens: number | null }, b: typeof a) => b.registrations - a.registrations || (b.opens ?? 0) - (a.opens ?? 0);
  for (const group of groups.values()) group.codes.sort((a, b) => most(a, b) || a.form.localeCompare(b.form));
  return [...groups.values()].sort((a, b) => most(a, b) || a.name.localeCompare(b.name));
}

const number = new Intl.NumberFormat("en");
/** What a code brought. Nothing is said in words. */
export const registered = (n: number) => (n ? `${number.format(n)} registration${n === 1 ? "" : "s"}` : "No registrations");
export const opened = (n: number) => (n ? `Link opened ${number.format(n)} time${n === 1 ? "" : "s"}` : "Not opened yet");

/** A whole percentage of the link's opens, or "" when the link wasn't opened. */
export const rate = (registrations: number, opens: number) => (!opens ? "" : registrations > 0 && registrations * 200 < opens ? "<1%" : `${Math.round((registrations / opens) * 100)}%`);

/** One line of the Referrals table on the Insights page. "id" is null for everyone who came without a code. */
export type LinkRow = { id: string | null; name: string; code: string; opens: number; registrations: number };
type Count = { id: string | null; count: number };

/**
 * Every code of a form with what it brought in one period, and a line for people who came without a code.
 * Most registrations first, then most opens. A code that brought nothing is listed too: that is worth knowing.
 */
export function linkRows(codes: { id: string; name: string; code: string }[], opens: Count[], registrations: Count[]): LinkRow[] {
  const of = (counts: Count[], id: string | null) => counts.find((row) => row.id === id)?.count ?? 0;
  const opened = new Map(opens.map((row) => [row.id, row.count]));
  const sent = new Map(registrations.map((row) => [row.id, row.count]));
  const rows: LinkRow[] = codes.map(({ id, name, code }) => ({ id, name, code, opens: opened.get(id) ?? 0, registrations: sent.get(id) ?? 0 }));
  rows.push({ id: null, name: "No code", code: "", opens: of(opens, null), registrations: of(registrations, null) });
  return rows.sort((a, b) => b.registrations - a.registrations || b.opens - a.opens || Number(a.id === null) - Number(b.id === null) || a.name.localeCompare(b.name));
}
