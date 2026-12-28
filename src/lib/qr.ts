import { encode } from "uqr";
import { LOGO } from "./logo";

/** The dark of the whole site. */
const INK = "#1b1a18";
const PAPER = "#fcf4e9";
/** The empty edge, in modules. Thinner than the standard 4, and tested on a black background. A module is one small square of a QR code. */
const EDGE = 2;
const EYE = 7;
/** Rounder corner marks look alike, but many scanners then miss the code. */
const EYE_ROUND = 0.6;
const odd = (n: number) => (n % 2 ? n : n - 1);
const short = (n: number) => Number(n.toFixed(3));

/** A square with rounded corners. */
const box = (x: number, y: number, side: number, r: number) =>
  `M${x + r} ${y}h${side - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${side - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - side}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - side}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

/**
 * The outline of all dark modules as soft shapes: neighbours melt together, also across a corner, and every turn is a
 * quarter circle. The outline runs from the middle of one module's side to the next, with the dark part on its right.
 */
function blobs(size: number, dark: (x: number, y: number) => boolean) {
  type Side = { x: number; y: number; dx: number; dy: number };
  const from = new Map<string, Side[]>();
  const add = (x: number, y: number, dx: number, dy: number) => {
    const key = `${x},${y}`;
    from.set(key, [...(from.get(key) ?? []), { x, y, dx, dy }]);
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!dark(x, y)) continue;
      if (!dark(x, y - 1)) add(x, y, 1, 0);
      if (!dark(x + 1, y)) add(x + 1, y, 0, 1);
      if (!dark(x, y + 1)) add(x + 1, y + 1, -1, 0);
      if (!dark(x - 1, y)) add(x, y + 1, 0, -1);
    }

  let path = "";
  for (const sides of from.values())
    while (sides.length) {
      let side = sides.pop()!;
      path += `M${side.x + side.dx / 2} ${side.y + side.dy / 2}`;
      for (;;) {
        const { x, y, dx, dy } = side;
        const next = from.get(`${x + dx},${y + dy}`)!;
        // Two shapes that touch at a corner leave two ways on: the left one joins them.
        const left = next.findIndex((n) => n.dx === dy && n.dy === -dx);
        const [to] = next.splice(Math.max(left, 0), 1);
        if (!to) break; // Back at the first side.
        path += to.dx === dx && to.dy === dy ? `l${dx} ${dy}` : `a.5 .5 0 0 ${dx * to.dy - dy * to.dx > 0 ? 1 : 0} ${(dx + to.dx) / 2} ${(dy + to.dy) / 2}`;
        side = to;
      }
      path += "Z";
    }
  return path;
}

/**
 * A QR code as an SVG picture: soft joined shapes in one colour, with the One Forms logo in the middle.
 * The logo covers under 10% of the code, and the strongest error correction can lose 30%.
 */
export function qrSvg(link: string) {
  const { data, size } = encode(link, { ecc: "H", border: 0 });
  const middle = size / 2;

  // The logo's space is an odd number of modules each way, so that it sits exactly in the centre.
  const wide = odd(Math.round(size * 0.4));
  const logoWidth = wide - 1.2;
  const logoHeight = (logoWidth * LOGO.height) / LOGO.width;
  const tall = 2 * Math.ceil((logoHeight + 0.4) / 2) + 1;
  const inLogo = (x: number, y: number) => Math.abs(x + 0.5 - middle) < wide / 2 && Math.abs(y + 0.5 - middle) < tall / 2;

  const eyes = [[0, 0], [size - EYE, 0], [0, size - EYE]];
  const inEye = (x: number, y: number) => eyes.some(([left, top]) => x >= left && x < left + EYE && y >= top && y < top + EYE);
  const shapes = blobs(size, (x, y) => Boolean(data[y]?.[x]) && !inEye(x, y) && !inLogo(x, y));
  const marks = eyes.map(([x, y]) => box(x, y, 7, EYE_ROUND) + box(x + 1, y + 1, 5, 0.8) + box(x + 2, y + 2, 3, 0.7)).join("");

  const full = size + EDGE * 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${full * 20}" height="${full * 20}">` +
    `<rect width="${full}" height="${full}" fill="${PAPER}"/><g transform="translate(${EDGE} ${EDGE})" fill="${INK}" fill-rule="evenodd">` +
    `<path d="${shapes}${marks}"/>` +
    `<g transform="translate(${short(middle - logoWidth / 2)} ${short(middle - logoHeight / 2)}) scale(${(logoWidth / LOGO.width).toFixed(5)})">${LOGO.shapes.map((d) => `<path d="${d}"/>`).join("")}</g></g></svg>`
  );
}

/** The SVG as an address for an <img>. */
export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** A sharp PNG for print, at least 2,000 pixels wide. */
export async function qrPng(svg: string): Promise<Blob> {
  const image = new Image();
  image.src = svgUrl(svg);
  await image.decode();
  const modules = Number(/viewBox="0 0 (\d+)/.exec(svg)![1]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = modules * Math.ceil(2000 / modules);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png"));
}
