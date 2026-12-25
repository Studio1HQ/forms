/** The player for a YouTube or Vimeo link, or "" if it isn't one. next.config.ts allows only these two hosts. */
export function videoPlayer(link: string): string {
  let url: URL;
  try {
    url = new URL(/^https?:/i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
  } catch {
    return "";
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = host === "youtu.be" ? parts[0] : ["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : url.searchParams.get("v");
    return /^[\w-]{11}$/.test(id ?? "") ? `https://www.youtube-nocookie.com/embed/${id}` : "";
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = parts.find((part) => /^\d{6,12}$/.test(part));
    return id ? `https://player.vimeo.com/video/${id}` : "";
  }
  return "";
}
