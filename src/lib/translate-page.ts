import type { LanguageCode } from "./languages";

/** The translator built into Chrome and Edge. It runs on the reader's own device. */
type Pair = { sourceLanguage: "en"; targetLanguage: string };
type BrowserTranslator = {
  availability(pair: Pair): Promise<"unavailable" | "downloadable" | "downloading" | "available">;
  create(pair: Pair): Promise<{ translate(text: string): Promise<string>; destroy(): void }>;
};
const builtIn = () => (globalThis as { Translator?: BrowserTranslator }).Translator;
const pairFor = (code: LanguageCode): Pair => ({ sourceLanguage: "en", targetLanguage: code });

/** "available" means it can start at once, without a download. */
export const support = async (code: LanguageCode) => (await builtIn()?.availability(pairFor(code)).catch(() => undefined)) ?? "unavailable";

const english = new WeakMap<Text, string>();

function textNodes(root: Element) {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, (node) =>
    node.parentElement?.closest("pre, code") || !/\p{L}/u.test(node.textContent ?? "") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

export function showEnglish(root: HTMLElement) {
  for (const node of textNodes(root)) node.data = english.get(node) ?? node.data;
  root.lang = "en";
  root.dir = "ltr";
}

/** Translates the text in place. Stops when `isCurrent` says another language was picked meanwhile. */
export async function translate(root: HTMLElement, code: LanguageCode, isCurrent: () => boolean) {
  const translator = await builtIn()!.create(pairFor(code));
  try {
    for (const node of textNodes(root)) {
      const source = english.get(node) ?? node.data;
      english.set(node, source);
      const [, before, text, after] = /^(\s*)([^]*?)(\s*)$/.exec(source)!;
      const result = await translator.translate(text);
      if (!isCurrent()) return;
      node.data = before + result + after;
    }
    root.lang = code;
    root.dir = code === "ar" || code === "he" ? "rtl" : "ltr";
  } finally {
    translator.destroy();
  }
}

/** For browsers that can't translate by themselves. Works only for pages Google can open. */
export function googleTranslate(code: LanguageCode) {
  const target = { zh: "zh-CN", "zh-Hant": "zh-TW", he: "iw" }[code as string] ?? code;
  return `https://translate.google.com/translate?${new URLSearchParams({ sl: "en", tl: target, u: window.location.href.split("#")[0] })}`;
}
