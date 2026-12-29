/** A web address, with https:// added if it's missing. Returns "" for anything else, such as "javascript:". */
export function webUrl(input: string): string {
  const text = input.trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}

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

/** Some text in one style. "named" is for a link whose words the form's owner chose: its address as they typed it. */
export type Run = { text: string; href?: string; named?: string; bold?: true; italic?: true; underline?: true; code?: true };
type Style = Omit<Run, "text">;

/**
 * An address first, so a star or bracket inside it is left alone. Then [words](address), *italic*, **bold**, __underline__ and `code`.
 * Italic comes before bold because it can have bold words at its ends, as in *read **this***.
 */
const STYLES = new RegExp(
  [
    /((?<![\w@])(?:https?:\/\/|www\.)[^\s<>"]+)/,
    /\[([^[\]\n]+)\]\(([^\s()]*(?:\([^\s()]*\)[^\s()]*)*)\)/,
    /(?<![a-z\d*])\*(?=\S)((?:\*\*(?=[^\s*])[^*\n]+(?<=[^\s*])\*\*|[^*\n]|(?<=\s)\*(?=\s)|(?<=\w)\*(?=\w))+?)(?<=\S)\*(?![a-z\d*])/,
    /\*\*(?=\S)(.+?)(?<=\S)\*\*(?!\*)/,
    /(?<!\w)__(?=[^\s_])(.+?)(?<=[^\s_])__(?!\w|\.\w)/,
    /`(?=\S)([^`\n]+)(?<=\S)`/,
  ]
    .map((style) => style.source)
    .join("|"),
  "gi",
);

/** Sites that words seem to name, such as "google.com", in any alphabet. Characters that can't be seen and other kinds of dots count too. */
const NAMED_SITE = /(?:[\p{L}\p{N}\p{M}\p{Cf}-]+[.。．｡․])+[\p{L}\p{M}\p{Cf}][\p{L}\p{N}\p{M}\p{Cf}-]+/gu;
/** "Node.js" and "rules.pdf" look like sites, but no site can end like this. */
const NOT_A_SITE = /\.(?:jsx?|tsx?|pdf|docx?|xlsx?|pptx?|csv|json|html?|txt|png|jpe?g)$/i;

const hostOf = (address: string) => new URL(address).hostname.replace(/^www\./, "");

/** Whether a link opens the site its words name, or a part of it. Reads the name as a browser would, so look-alike letters don't match. */
function opens(href: string, site: string) {
  const address = webUrl(site);
  return Boolean(address) && `.${hostOf(href)}`.endsWith(`.${hostOf(address)}`);
}

/**
 * Words that name one site must not open another. Such a link shows the site it does open.
 * Looks at the text as people will read it, so a name in pieces, such as one half in bold or outside the link, counts too.
 */
function honest(runs: Run[]): Run[] {
  const sites = [...runs.map((run) => run.text).join("").matchAll(NAMED_SITE)].filter(([site]) => !NOT_A_SITE.test(site));
  const shown: Run[] = [];
  let start = 0;
  for (let i = 0; i < runs.length; ) {
    const { href, named } = runs[i];
    // A link with styles inside it is several runs.
    let next = i + 1;
    while (named && runs[next]?.named && runs[next].href === href) next++;
    const link = runs.slice(i, next);
    const end = link.reduce((at, run) => at + run.text.length, start);
    const lies = href && named && sites.some((site) => site.index < end && site.index + site[0].length > start && !opens(href, site[0]));
    shown.push(...(lies ? [{ ...runs[i], text: hostOf(href) }] : link));
    start = end;
    i = next;
  }
  return shown;
}

/** Goes through a text as it was typed, and gives each piece of its words with their style and their place. */
export function eachPiece(text: string, give: (words: string, style: Style, at: number) => void, style: Style = {}, from = 0) {
  let end = 0;
  const upTo = (to: number) => {
    if (to > end) give(text.slice(end, to), style, from + end);
  };
  for (const match of text.matchAll(STYLES)) {
    const [whole, address, words, url, italic, bold, underline, code] = match;
    const href = words && webUrl(url);
    if (address || (words && !href)) continue;
    upTo(match.index);
    const at = from + match.index;
    if (code) give(code, { ...style, code: true }, at + 1);
    else if (href) eachPiece(words, give, { ...style, href, named: url }, at + 1);
    else if (italic) eachPiece(italic, give, { ...style, italic: true }, at + 1);
    else if (bold) eachPiece(bold, give, { ...style, bold: true }, at + 2);
    else eachPiece(underline, give, { ...style, underline: true }, at + 2);
    end = match.index + whole.length;
  }
  upTo(text.length);
}

/**
 * What the owner of a form wrote, in its styles: **bold**, *italic*, __underline__, `code`, [words](address), and addresses as they are.
 * Anything half written stays as typed. Answers are never read this way: people get back exactly what they wrote.
 */
export function styledRuns(text: string): Run[] {
  const runs: Run[] = [];
  eachPiece(text, (words, style) => runs.push(...(style.code ? [{ text: words }] : linkParts(words)).map((part) => ({ ...part, ...style }))));
  return honest(runs);
}

/** The words alone, for places that can't show styles: column names, emails' subjects, and names read aloud. */
export const plainText = (text: string) => styledRuns(text).map((run) => run.text).join("");

/** A piece of a longer text. Its words can still have styles: read them with styledRuns. */
export type Block = { kind: "text"; text: string } | { kind: "heading"; text: string } | { kind: "list"; start?: number; items: string[] };

/**
 * The structure of a longer text: paragraphs with an empty line between them, "- " or "1. " lists, and "## " headings.
 * "start" is the first number of a numbered list. A line that only looks like one of these is a paragraph.
 */
export function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let joined = false;
  for (const line of text.split(/\r?\n/)) {
    const last = blocks.at(-1);
    const [, dash, number, item] = line.match(/^ {0,3}(?:([-*•])|(\d{1,2})[.)]) +(\S.*)$/) ?? [];
    const heading = line.match(/^#{1,3} +(\S.*)$/)?.[1];
    if (item) {
      // Items with empty lines between them are still one list.
      if (last?.kind === "list" && (last.start === undefined) === Boolean(dash)) last.items.push(item);
      else blocks.push({ kind: "list", ...(number && { start: Number(number) }), items: [item] });
    } else if (heading) blocks.push({ kind: "heading", text: heading });
    else if (line.trim()) {
      if (joined && last?.kind === "text") last.text += `\n${line}`;
      else blocks.push({ kind: "text", text: line });
    }
    joined = Boolean(line.trim()) && !item && !heading;
  }
  return blocks;
}

/** A longer text without its styles, for emails' plain version and link previews. "words" says how to write a piece of it. */
export const plainBlocks = (text: string, words = plainText) =>
  blocksOf(text)
    .map((block) => (block.kind === "list" ? block.items.map((item, i) => `${block.start === undefined ? "-" : `${block.start + i}.`} ${words(item)}`).join("\n") : words(block.text)))
    .join("\n\n");
