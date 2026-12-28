import { NIGHT } from "./design";

export type EmbedKind = "popup" | "link" | "inline" | "iframe";

/** How a button on someone's site looks. "none" leaves that to the site. */
export type ButtonLook = { fill: "solid" | "outline" | "none"; color: string; corners: "round" | "soft" | "square" };
export const DEFAULT_LOOK: ButtonLook = { fill: "solid", color: NIGHT, corners: "round" };
export const FRAME_HEIGHT = { min: 300, usual: 700, max: 3000 };

const CORNERS = { round: 999, soft: 10, square: 0 };
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Black or white, whichever is easier to read on this colour. */
export function inkOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

/** The button's style, for its style attribute. "" when the site styles it. */
export function buttonStyle({ fill, color, corners }: ButtonLook) {
  if (fill === "none" || !/^#[0-9a-f]{6}$/i.test(color)) return "";
  const [back, ink] = fill === "solid" ? [color, inkOn(color)] : ["transparent", color];
  return `display:inline-block;padding:12px 24px;border:2px solid ${color};border-radius:${CORNERS[corners]}px;background:${back};color:${ink};font:600 16px/1.25 system-ui,sans-serif;text-decoration:none;cursor:pointer`;
}

type Options = { origin: string; slug: string; label: string; ref?: string; look?: ButtonLook; /** Names the form for screen readers. */ title?: string; height?: number };

/** The address to show in a frame, also for site builders that ask for a link to embed. */
export const frameUrl = ({ origin, slug, ref = "" }: Pick<Options, "origin" | "slug" | "ref">) => `${origin}/embed/${slug}${ref && `?ref=${ref}`}`;

/** What someone pastes into their own site. For "popup" and "inline" public/embed.js does the rest. "link" and "iframe" need no script. */
export function embedCode(kind: EmbedKind, { origin, slug, label, ref = "", look, title = "Form", height = FRAME_HEIGHT.usual }: Options) {
  const script = `<script src="${origin}/embed.js" async></script>`;
  const code = ref && ` data-ref="${ref}"`;
  const css = look ? buttonStyle(look) : "";
  const style = css && ` style="${css}"`;
  switch (kind) {
    case "popup":
      return `<button type="button" data-one-form="${slug}"${code}${style}>${escape(label)}</button>\n${script}`;
    case "link":
      return `<a href="${origin}/f/${slug}${ref && `?ref=${ref}`}" target="_blank" rel="noopener"${style}>${escape(label)}</a>`;
    case "inline":
      return `<div data-one-form-inline="${slug}"${code}></div>\n${script}`;
    case "iframe":
      return `<iframe src="${frameUrl({ origin, slug, ref })}" title="${escape(title)}" loading="lazy" style="width:100%;height:${height}px;border:0;border-radius:16px"></iframe>`;
  }
}
