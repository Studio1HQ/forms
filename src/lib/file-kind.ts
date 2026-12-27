/** The files an upload question takes when it keeps them as they are. "ext" are the endings a name may have, the usual one first. */
const KINDS = {
  png: { mime: "image/png", ext: ["png"] },
  jpeg: { mime: "image/jpeg", ext: ["jpg", "jpeg"] },
  webp: { mime: "image/webp", ext: ["webp"] },
  gif: { mime: "image/gif", ext: ["gif"] },
  svg: { mime: "image/svg+xml", ext: ["svg"] },
  // Illustrator saves its files as a PDF inside, and older ones as PostScript.
  pdf: { mime: "application/pdf", ext: ["pdf", "ai"] },
  postscript: { mime: "application/postscript", ext: ["eps", "ai", "ps"] },
} as const;
export type FileKind = keyof typeof KINDS;

export const mimeOf = (kind: FileKind): string => KINDS[kind].mime;

/** What the file picker offers, and how the question names it. */
export const FILE_ACCEPT = ".png,.jpg,.jpeg,.webp,.gif,.svg,.pdf,.ai,.eps";
export const FILE_NAMES = "PNG, JPG, WebP, GIF, SVG, PDF, AI or EPS";
export const NOT_A_FILE = `This file can't be used. Choose a ${FILE_NAMES} file.`;

/** Whether a kept file is a picture that every browser draws. Its name can be trusted for this, because cleanFileName fits the ending to what the file is. */
export const isDrawn = (name: string) => /\.(?:png|jpe?g|webp|gif)$/i.test(name);

/** Whether text is an SVG: nothing may come before its first tag but what XML allows there. */
function isSvg(text: string): boolean {
  let rest = text.replace(/^\uFEFF/, "");
  for (;;) {
    rest = rest.trimStart();
    let end = -1;
    if (rest.startsWith("<?")) end = rest.indexOf("?>") + 2;
    else if (rest.startsWith("<!--")) end = rest.indexOf("-->") + 3;
    else if (/^<!doctype\s+svg[\s>[]/i.test(rest)) {
      // Illustrator lists names in square brackets here, which hold ">" as well.
      const close = rest.indexOf(">");
      const list = rest.slice(0, close).includes("[") ? rest.indexOf("]") : 0;
      end = list < 0 ? 0 : rest.indexOf(">", list) + 1;
    } else return /^<(?:svg:)?svg[\s/>]/.test(rest);
    // Something was opened and never closed.
    if (end < 4) return false;
    rest = rest.slice(end);
  }
}

/** What a file is, going by what is in it. Its name and what the browser says about it can be anything. Null when an upload question doesn't take it. */
export function kindOf(bytes: Buffer): FileKind | null {
  const starts = (hex: string) => bytes.subarray(0, hex.length / 2).toString("hex") === hex;
  const text = (from: number, to: number) => bytes.subarray(from, to).toString("latin1");
  if (starts("89504e470d0a1a0a")) return "png";
  if (starts("ffd8ff")) return "jpeg";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "webp";
  if (/^GIF8[79]a$/.test(text(0, 6))) return "gif";
  if (text(0, 5) === "%PDF-") return "pdf";
  // The second is an EPS with a preview in front.
  if (text(0, 4) === "%!PS" || starts("c5d0d3c6")) return "postscript";
  // The first tag comes well before this.
  const start = bytes.subarray(0, 100_000);
  return !start.includes(0) && isSvg(start.toString("utf8")) ? "svg" : null;
}

/**
 * The name a kept file is stored and downloaded with: no folders, nothing invisible, not too long, and an ending that says
 * what the file is. So a picture sent as "logo.exe" is downloaded as "logo.exe.png".
 */
export function cleanFileName(input: string, kind: FileKind): string {
  const endings: readonly string[] = KINDS[kind].ext;
  const name = (input.split(/[/\\]/).pop() ?? "")
    // Two invisible letters stay, because words in Hindi and other languages need them.
    .replace(/(?![\u200c\u200d])\p{C}/gu, "")
    .replace(/[<>:"|?*]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "");
  const found = name.match(/^(.+)\.([a-z\d]{2,4})$/i);
  const [base, ending] = found && endings.includes(found[2].toLowerCase()) ? [found[1], found[2]] : [name, endings[0]];
  return `${[...base].slice(0, 100).join("").trim() || "file"}.${ending}`;
}

/** Tells the browser to save a file under its name and never to open it. The first name is for old browsers, which only know plain letters. */
export function savedAs(name: string): string {
  const plain = name.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const full = encodeURIComponent(name.toWellFormed()).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${plain}"; filename*=UTF-8''${full}`;
}
