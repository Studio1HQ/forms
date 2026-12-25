export type EmbedKind = "popup" | "inline";

/** What someone pastes into their own site. public/embed.js does the rest. */
export function embedCode(kind: EmbedKind, { origin, slug, label, ref = "" }: { origin: string; slug: string; label: string; ref?: string }) {
  const script = `<script src="${origin}/embed.js" async></script>`;
  const code = ref && ` data-ref="${ref}"`;
  const text = label.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return kind === "popup"
    ? `<button type="button" data-one-form="${slug}"${code}>${text}</button>\n${script}`
    : `<div data-one-form-inline="${slug}"${code}></div>\n${script}`;
}
