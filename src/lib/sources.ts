/** Reads where a visitor came from, and names it for the Insights page. No server or browser APIs, so it can be tested. */

export type Device = "desktop" | "mobile" | "tablet";

/** Hosts and Android apps that are the same place under several names. The first match wins. */
const NAMES: [RegExp, string][] = [
  [/^(mail\.google\.com|com\.google\.android\.gm)$/, "Gmail"],
  [/(^|\.)google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/, "Google"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$|^com\.twitter\.android$/, "X (Twitter)"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|^com\.linkedin\.android$/, "LinkedIn"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^com\.facebook\.katana$/, "Facebook"],
  [/(^|\.)instagram\.com$|^com\.instagram\.android$/, "Instagram"],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp$/, "WhatsApp"],
  [/(^|\.)(t\.me|telegram\.org)$|^org\.telegram\.messenger$/, "Telegram"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)github\.com$/, "GitHub"],
  [/(^|\.)reddit\.com$|^com\.reddit\.frontpage$/, "Reddit"],
  [/(^|\.)(discord\.com|discordapp\.com)$/, "Discord"],
  [/(^|\.)slack\.com$/, "Slack"],
  [/(^|\.)(lu\.ma|luma\.com)$/, "Luma"],
  [/(^|\.)(notion\.so|notion\.site)$/, "Notion"],
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, "ChatGPT"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
];

/**
 * The host of the page someone came from, or "" when there is none worth keeping:
 * no referrer, a page of this site, or something that isn't a web address.
 */
export function referrerHost(referrer: string, ownHost: string): string {
  let url: URL;
  try {
    url = new URL(referrer.slice(0, 2000));
  } catch {
    return "";
  }
  if (!["http:", "https:", "android-app:"].includes(url.protocol)) return "";
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!/^[a-z0-9.-]{1,100}$/.test(host) || host === ownHost.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "")) return "";
  return host;
}

/** "t.co" becomes "X (Twitter)". Hosts without a known name stay as they are, and no host is "Direct". */
export function sourceName(host: string, embed = false): string {
  const name = NAMES.find(([pattern]) => pattern.test(host))?.[1] ?? host;
  if (embed) return name ? `${name} (embedded)` : "Embedded form";
  return name || "Direct";
}

/** Link previews and crawlers, which aren't people looking at the form. */
export const isBot = (userAgent: string) => !userAgent || /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|node-fetch/i.test(userAgent);

export function deviceOf(userAgent: string): Device {
  if (/ipad|tablet|kindle|silk|android(?!.*mobile)/i.test(userAgent)) return "tablet";
  return /mobi|iphone|ipod|android/i.test(userAgent) ? "mobile" : "desktop";
}

type Place = { city: string; region: string; country: string };
let countries: Intl.DisplayNames | undefined;
const countryName = (code: string) => {
  try {
    return (countries ??= new Intl.DisplayNames(["en"], { type: "region" })).of(code) ?? code;
  } catch {
    return code;
  }
};

/**
 * "Kolkata, West Bengal" inside the country most visitors are in, and "Kathmandu, Nepal" outside it.
 * Empty when nothing is known.
 */
export function placeName({ city, region, country }: Place, home: string): string {
  const nation = country ? countryName(country) : "";
  const wider = country === home && region && region !== city ? region : nation || region;
  return [...new Set([city || (wider === region ? "" : region), wider])].filter(Boolean).join(", ");
}

/** Trims what a visitor's link or browser sent to something safe to store and show. */
export const clip = (value: unknown, max = 80) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
