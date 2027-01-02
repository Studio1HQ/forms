import { BANNER, bannerFile, COVER, isImageId, type Design } from "./design";
import { isDrawn } from "./file-kind";
import { FILE_BYTES } from "./form";

const SIZES = [1600, 1200, 800];
const MAX_BYTES = 400_000;

/** Shrinks a picture here, so big photos upload fast. The whole picture is kept. */
async function toJpeg(file: File): Promise<{ blob: Blob; percent: number } | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  for (const size of SIZES) {
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    for (const quality of [0.88, 0.7, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= MAX_BYTES) return { blob, percent: Math.round((image.height / image.width) * 10000) / 100 };
    }
  }
  return null;
}

const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(blob);
  });

export const NOT_A_PICTURE = "This file can't be used. Choose a JPG, PNG or WebP picture.";
const NOT_SENT = "The picture didn't upload. Check your connection and try again.";

/** What is wrong with a file that is to be kept as it is, before it is sent. "" when nothing is. The server checks what is in it. */
export const fileProblem = (file: File) => (file.size > FILE_BYTES ? `This file is larger than ${FILE_BYTES / 1_000_000} MB. Choose a smaller one.` : file.size ? "" : "This file is empty. Choose another one.");

/** The picture as people see it once it is added, without sending it, for the preview of a form. "" for a file that browsers don't draw. Null when it can't be used. */
export async function showAnswer(file: File, original = false): Promise<string | null> {
  if (original) return isDrawn(file.name) ? dataUrl(file) : "";
  const picture = await toJpeg(file);
  return picture && dataUrl(picture.blob);
}

/**
 * Uploads the picture someone answers an upload question with, or with "original" the file as it is. Returns its id and
 * the picture as shown to them, or what went wrong.
 */
export async function uploadAnswer(slug: string, fieldId: string, file: File, original = false): Promise<{ id: string; shown: string; error?: undefined } | { error: string }> {
  const problem = original && fileProblem(file);
  if (problem) return { error: problem };
  const picture = original ? { blob: file } : await toJpeg(file);
  if (!picture) return { error: NOT_A_PICTURE };
  // Headers take plain letters only. Half a character, which some names have, can't be written as those.
  const headers: Record<string, string> = original ? { "content-type": "application/octet-stream", "x-file-name": encodeURIComponent(file.name.slice(-300).replace(/\p{Cs}/gu, "")) } : { "content-type": "image/jpeg" };
  const res = await fetch(`/api/f/${slug}/upload?field=${encodeURIComponent(fieldId)}`, { method: "POST", headers, body: picture.blob }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) return { error: data?.error ?? (original ? NOT_SENT.replace("picture", "file") : NOT_SENT) };
  if (original && !isDrawn(file.name)) return { id: data.id, shown: "" };
  // The page may only show pictures from this site or held in the page itself.
  return { id: data.id, shown: await dataUrl(picture.blob) };
}

/** Uploads a picture for a form. Returns its id and its height as a percentage of its width, or what went wrong. */
export async function uploadPicture(formId: string, file: File): Promise<{ id: string; percent: number; error?: undefined } | { error: string }> {
  const picture = await toJpeg(file);
  if (!picture) return { error: NOT_A_PICTURE };
  const sent = await send(formId, picture.blob);
  return sent.error === undefined ? { id: sent.id, percent: picture.percent } : sent;
}

async function send(formId: string, blob: Blob): Promise<{ id: string; error?: undefined } | { error: string }> {
  const res = await fetch(`/api/forms/${formId}/banner`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob }).catch(() => null);
  const data = await res?.json().catch(() => null);
  return res?.ok ? { id: data.id } : { error: data?.error ?? NOT_SENT };
}

const ICON = 256;

/** An SVG has no pixels until it is drawn at some size, so it opens as a picture on a page does. */
async function openSvg(file: File) {
  const image = Object.assign(new Image(), { src: await dataUrl(file) });
  return image.decode().then(() => image, () => null);
}

/**
 * Makes a small square icon from a picture. One that is nearly square fills it. A wide or tall one, such as a logo with
 * a name in it, is shown whole on white. "shown" is the icon for the page itself.
 */
export async function toIcon(file: File): Promise<{ blob: Blob; shown: string; error?: undefined } | { error: string }> {
  const image = file.type === "image/svg+xml" ? await openSvg(file) : await createImageBitmap(file).catch(() => null);
  const problem = { error: NOT_A_PICTURE.replace("PNG or WebP", "PNG, WebP or SVG") };
  if (!image) return problem;
  const width = image.width || ICON;
  const height = image.height || ICON;
  const { canvas, context } = canvasOf(ICON, ICON);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, ICON, ICON);
  const nearlySquare = Math.max(width, height) / Math.min(width, height) < 1.34;
  const scale = nearlySquare ? Math.max(ICON / width, ICON / height) : Math.min(ICON / width, ICON / height);
  context.drawImage(image, (ICON - width * scale) / 2, (ICON - height * scale) / 2, width * scale, height * scale);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  return blob ? { blob, shown: await dataUrl(blob) } : problem;
}

/** Gives an organization its icon. Returns what went wrong, or nothing. */
export async function sendIcon(orgId: string, icon: Blob): Promise<string | undefined> {
  const res = await fetch(`/api/orgs/${orgId}/icon`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: icon }).catch(() => null);
  return res?.ok ? undefined : ((await res?.json().catch(() => null))?.error ?? NOT_SENT);
}

function canvasOf(width: number, height: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

function averageOf(canvas: HTMLCanvasElement) {
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  return [0, 1, 2].map((channel) => Math.round(data.filter((_, i) => i % 4 === channel).reduce((sum, value) => sum + value, 0) / (data.length / 4)));
}

/**
 * Makes the picture for a form's link from its banner, and uploads it. Apps show about twice as wide as high and cut off
 * the rest, which would take the ends off a banner. So all of it is shown, and its colours fill the rest. The arts are
 * only colours, so they are stretched over the whole picture. Returns its id, or null.
 */
export async function makeCover(formId: string, design: Design): Promise<string | null> {
  const { banner, bannerX = 50, bannerY = 50 } = design;
  const image = Object.assign(new Image(), { src: bannerFile(banner) });
  if (!(await image.decode().then(() => true, () => false))) return null;

  // The part of the picture that the form shows.
  const { width, height } = COVER;
  const tall = isImageId(banner) ? Math.round((width * (design.bannerHeight ?? BANNER.percent)) / 100) : height;
  const strip = canvasOf(width, tall);
  const scale = Math.max(width / image.naturalWidth, tall / image.naturalHeight);
  const [w, h] = isImageId(banner) ? [image.naturalWidth * scale, image.naturalHeight * scale] : [width, tall];
  strip.context.drawImage(image, ((width - w) * bannerX) / 100, ((tall - h) * bannerY) / 100, w, h);

  const { canvas, context } = canvasOf(width, height);
  const top = (height - tall) / 2;
  // Above and below, the colours along that edge go on, and turn into their average further out.
  for (const [edge, y] of [[0, 0], [tall - 4, height - top]]) {
    if (top <= 0) break;
    let row = canvasOf(8, 1).canvas;
    row.getContext("2d")!.drawImage(strip.canvas, 0, edge, width, 4, 0, 0, 8, 1);
    const [r, g, b] = averageOf(row);
    // Doubling it step by step keeps it soft. Safari has no blur for canvases.
    while (row.width < width / 2) {
      const next = canvasOf(row.width * 2, 1);
      next.context.drawImage(row, 0, 0, next.canvas.width, 1);
      row = next.canvas;
    }
    context.drawImage(row, 0, y, width, top);
    const fade = context.createLinearGradient(0, edge ? y : top, 0, edge ? height : 0);
    fade.addColorStop(0, `rgb(${r} ${g} ${b} / 0)`);
    fade.addColorStop(1, `rgb(${r} ${g} ${b})`);
    context.fillStyle = fade;
    context.fillRect(0, y, width, top);
  }
  context.drawImage(strip.canvas, 0, top);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) return null;
  const sent = await send(formId, blob);
  return sent.error === undefined ? sent.id : null;
}
