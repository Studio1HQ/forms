import { webUrl } from "./form";

const unopened = (address: string) => address.split(/[)\]]/).length > address.split(/[([]/).length;

/** Splits text at the web addresses in it. Only http and https addresses become links. */
export function linkParts(text: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = [];
  let end = 0;
  for (const match of text.matchAll(/(?<![\w@])(?:https?:\/\/|www\.)[^\s<>"]+/gi)) {
    let address = match[0];
    // A full stop or bracket after an address belongs to the sentence.
    while (/[.,;:!?*'’”]$/.test(address) || (/[)\]]$/.test(address) && unopened(address))) address = address.slice(0, -1);
    const href = webUrl(address);
    if (!href) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: address, href });
    end = match.index + address.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
