import type { Bar } from "./summary";

/** Colours for the parts of a pie, in an order that stays clear for colour-blind readers. */
export const SLICES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];

export type Chart = { title: string; note: string; kind: "pie" | "bars" | "days"; bars: Bar[]; of: number };

const WIDTH = 960;
const PAD = 48;
const INK = "#171717";
const DIM = "#606060";
const whole = new Intl.NumberFormat("en");
export const percent = (count: number, of: number) => `${of ? Math.round((count / of) * 100) : 0}%`;

/** A chart as a PNG on white, ready to paste into a document or a chat. */
export async function chartImage({ title, note, kind, bars, of }: Chart): Promise<Blob> {
  const page = getComputedStyle(document.body);
  const text = page.fontFamily;
  const headline = page.getPropertyValue("--font-headline") || text;
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d")!;

  const lines = (value: string, width: number) => {
    const out = [""];
    for (const word of value.split(/\s+/)) {
      const next = `${out[out.length - 1]} ${word}`.trim();
      if (out[out.length - 1] && c.measureText(next).width > width) out.push(word);
      else out[out.length - 1] = next;
    }
    return out;
  };
  const cut = (value: string, width: number) => {
    if (c.measureText(value).width <= width) return value;
    let short = value;
    while (short && c.measureText(`${short}…`).width > width) short = short.slice(0, -1);
    return `${short.trimEnd()}…`;
  };

  const titleFont = `600 30px ${headline}`;
  c.font = titleFont;
  const heading = lines(title, WIDTH - PAD * 2).slice(0, 3);
  const top = PAD + heading.length * 38 + 48;
  const body = kind === "pie" ? Math.max(300, bars.length * 44) : kind === "bars" ? bars.length * 66 : 320;
  const height = top + body + PAD;
  canvas.width = WIDTH * 2;
  canvas.height = height * 2;
  c.scale(2, 2);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, WIDTH, height);
  c.textBaseline = "middle";
  c.fillStyle = INK;
  c.font = titleFont;
  heading.forEach((line, i) => c.fillText(line, PAD, PAD + 16 + i * 38));
  c.fillStyle = DIM;
  c.font = `400 18px ${text}`;
  c.fillText(note, PAD, PAD + heading.length * 38 + 10);

  if (kind === "pie") {
    const [x, y, r] = [PAD + 150, top + body / 2, 145];
    let angle = -Math.PI / 2;
    bars.forEach((bar, i) => {
      if (!bar.count) return;
      const end = angle + (bar.count / of) * Math.PI * 2;
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, angle, end);
      c.closePath();
      c.fillStyle = SLICES[i];
      c.fill();
      if (bar.count < of) {
        c.strokeStyle = "#fff";
        c.lineWidth = 3;
        c.stroke();
      }
      angle = end;
    });
    const left = PAD + 370;
    bars.forEach((bar, i) => {
      const row = y + (i - (bars.length - 1) / 2) * 44;
      c.fillStyle = SLICES[i];
      c.beginPath();
      c.arc(left, row, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = INK;
      c.font = `400 20px ${text}`;
      c.fillText(cut(bar.label, WIDTH - PAD - left - 190), left + 24, row);
      c.font = `600 20px ${text}`;
      c.textAlign = "right";
      c.fillText(`${whole.format(bar.count)}  (${percent(bar.count, of)})`, WIDTH - PAD, row);
      c.textAlign = "left";
    });
  } else if (kind === "bars") {
    const most = Math.max(1, ...bars.map((b) => b.count));
    bars.forEach((bar, i) => {
      const y = top + i * 66;
      c.fillStyle = INK;
      c.font = `400 19px ${text}`;
      c.fillText(cut(bar.label, WIDTH - PAD * 2), PAD, y + 12);
      const width = (bar.count / most) * (WIDTH - PAD * 2 - 150);
      c.fillStyle = SLICES[0];
      c.beginPath();
      c.roundRect(PAD, y + 28, width, 20, [0, 5, 5, 0]);
      c.fill();
      c.fillStyle = INK;
      c.font = `600 18px ${text}`;
      c.fillText(`${whole.format(bar.count)}  (${percent(bar.count, of)})`, PAD + width + 12, y + 39);
    });
  } else {
    const most = Math.max(1, ...bars.map((b) => b.count));
    const step = (WIDTH - PAD * 2) / bars.length;
    const floor = top + body - 40;
    c.fillStyle = "#d9d9d9";
    c.fillRect(PAD, floor, WIDTH - PAD * 2, 1);
    c.textAlign = "center";
    bars.forEach((bar, i) => {
      const tall = (bar.count / most) * (body - 80);
      const x = PAD + i * step;
      c.fillStyle = SLICES[0];
      c.beginPath();
      c.roundRect(x + 2, floor - tall, step - 4, tall, [5, 5, 0, 0]);
      c.fill();
      c.fillStyle = INK;
      c.font = `600 15px ${text}`;
      if (bar.count) c.fillText(whole.format(bar.count), x + step / 2, floor - tall - 14);
      c.fillStyle = DIM;
      c.font = `400 15px ${text}`;
      if (i % Math.ceil(bars.length / 8) === 0) c.fillText(bar.label, x + step / 2, floor + 22);
    });
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png"));
}
