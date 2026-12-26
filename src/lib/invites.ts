import { z } from "zod";

/** How many people one account can invite in a week, to all its forms together. */
export const MOST_INVITES = 50;

export const inviteAddress = z.string().trim().toLowerCase().max(254).pipe(z.email());

/**
 * The email addresses in pasted text: one on each line, a column from a spreadsheet, or "Asha Rao <asha@example.com>, …".
 * "bad" are pieces that look meant as an address but aren't one.
 */
export function addressesIn(text: string): { emails: string[]; bad: string[] } {
  const emails = new Set<string>();
  const bad = new Set<string>();
  for (const piece of text.split(/[\s,;<>()[\]"]+/)) {
    const address = piece.replace(/^(?:mailto:|')+|[.:']+$/gi, "");
    if (!address.includes("@")) continue;
    const { success, data } = inviteAddress.safeParse(address);
    if (success) emails.add(data);
    else bad.add(address);
  }
  return { emails: [...emails], bad: [...bad] };
}
