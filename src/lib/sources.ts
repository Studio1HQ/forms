/** Reads where a visitor came from, and names it for the Insights page. No server or browser APIs, so it can be tested. */

export type Device = "desktop" | "mobile" | "tablet";

/** Hosts and Android apps that are the same place under several names, and that place's logo in public/logos. The first match wins. */
const PLACES: [RegExp, string, string][] = [
  [/^(mail\.google\.com|com\.google\.android\.gm)$/, "Gmail", "gmail"],
  [/^gemini\.google\.com$/, "Gemini", "gemini"],
  [/(^|\.)google\.(com|(com?\.)?[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$/, "Google", "google"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$|^com\.twitter\.android$/, "X (Twitter)", "x"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|^com\.linkedin\.android$/, "LinkedIn", "linkedin"],
  [/(^|\.)(messenger\.com|m\.me)$|^com\.facebook\.orca$/, "Messenger", "messenger"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^com\.facebook\.katana$/, "Facebook", "facebook"],
  [/(^|\.)threads\.(net|com)$|^com\.instagram\.barcelona$/, "Threads", "threads"],
  [/(^|\.)instagram\.com$|^com\.instagram\.android$/, "Instagram", "instagram"],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp$/, "WhatsApp", "whatsapp"],
  [/(^|\.)(t\.me|telegram\.org)$|^org\.telegram\.messenger$/, "Telegram", "telegram"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^com\.google\.android\.youtube$/, "YouTube", "youtube"],
  [/(^|\.)tiktok\.com$|^com\.zhiliaoapp\.musically$/, "TikTok", "tiktok"],
  [/(^|\.)pinterest\.(com|(com?\.)?[a-z]{2})$|(^|\.)pin\.it$|^com\.pinterest$/, "Pinterest", "pinterest"],
  [/(^|\.)bsky\.app$/, "Bluesky", "bluesky"],
  [/(^|\.)(mastodon\.social|joinmastodon\.org)$/, "Mastodon", "mastodon"],
  [/(^|\.)github\.com$|^com\.github\.android$/, "GitHub", "github"],
  [/(^|\.)stackoverflow\.com$/, "Stack Overflow", "stackoverflow"],
  [/^news\.ycombinator\.com$/, "Hacker News", "hackernews"],
  [/(^|\.)producthunt\.com$/, "Product Hunt", "producthunt"],
  [/(^|\.)dev\.to$/, "DEV", "dev"],
  [/(^|\.)hashnode\.(com|dev)$/, "Hashnode", "hashnode"],
  [/(^|\.)devpost\.com$/, "Devpost", "devpost"],
  [/(^|\.)reddit\.com$|^com\.reddit\.frontpage$/, "Reddit", "reddit"],
  [/(^|\.)quora\.com$|^com\.quora\.android$/, "Quora", "quora"],
  [/(^|\.)medium\.com$|^com\.medium\.reader$/, "Medium", "medium"],
  [/(^|\.)substack\.com$|^com\.substack\.app$/, "Substack", "substack"],
  [/(^|\.)(discord\.com|discordapp\.com|discord\.gg)$|^com\.discord$/, "Discord", "discord"],
  [/(^|\.)slack\.com$|^com\.slack$/, "Slack", "slack"],
  [/^teams\.(microsoft|live)\.com$|^com\.microsoft\.teams$/, "Microsoft Teams", "teams"],
  [/(^|\.)outlook\.(live|office|office365)\.com$|^com\.microsoft\.office\.outlook$/, "Outlook", "outlook"],
  [/(^|\.)(lu\.ma|luma\.com)$|^com\.luma\.app$/, "Luma", "luma"],
  [/(^|\.)eventbrite\.(com|(com?\.)?[a-z]{2})$|^com\.eventbrite\.attendee$/, "Eventbrite", "eventbrite"],
  [/(^|\.)meetup\.com$|^com\.meetup$/, "Meetup", "meetup"],
  [/(^|\.)linktr\.ee$/, "Linktree", "linktree"],
  [/(^|\.)(notion\.so|notion\.site|notion\.com)$/, "Notion", "notion"],
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$|^com\.openai\.chatgpt$/, "ChatGPT", "chatgpt"],
  [/(^|\.)claude\.ai$|^com\.anthropic\.claude$/, "Claude", "claude"],
  [/(^|\.)perplexity\.ai$|^ai\.perplexity\.app\.android$/, "Perplexity", "perplexity"],
  [/(^|\.)bing\.com$/, "Bing", "bing"],
  [/(^|\.)duckduckgo\.com$|^com\.duckduckgo\.mobile\.android$/, "DuckDuckGo", "duckduckgo"],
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
  const name = PLACES.find(([pattern]) => pattern.test(host))?.[1] ?? host;
  if (embed) return name ? `${name} (embedded)` : "Embedded form";
  return name || "Direct";
}

/** Whether this is the name of a website, such as "techreferrals.in". Not an IP address, and not "localhost". */
export const isSiteHost = (value: string) => value.length <= 100 && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,24}|xn--[a-z0-9-]{2,40})$/.test(value);

const picture = (logo: string | undefined, host: string) => (logo ? `/logos/${logo}.svg` : isSiteHost(host) ? `/api/icon/${host}` : "");

/** The picture for a name from sourceName: a logo from public/logos, or else that site's own icon. "" when there is neither. */
export function sourceLogo(source: string): string {
  const name = source.replace(/ \(embedded\)$/, "");
  return picture(PLACES.find(([, known]) => known === name)?.[2], name);
}

/** The same for what someone wrote as a link's utm_source: "linkedin", "Luma" or "x.com". */
export function utmLogo(source: string): string {
  const word = source.toLowerCase().replace(/^www\./, "");
  return picture(PLACES.find(([pattern, name, logo]) => logo === word || name.toLowerCase() === word || pattern.test(word) || pattern.test(`${word}.com`))?.[2], word);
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
