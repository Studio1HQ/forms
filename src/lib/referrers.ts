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
