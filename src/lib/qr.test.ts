import assert from "node:assert/strict";
import test from "node:test";
import { qrSvg } from "./qr";

test("a QR code is one drawing in one colour, and never changes", () => {
  const svg = qrSvg("https://forms.studio1hq.com/f/Ab3dE6gH");
  const [, wide, tall] = svg.match(/viewBox="0 0 (\d+) (\d+)"/)!;
  assert.equal(wide, tall);
  assert.deepEqual([...new Set(svg.match(/#[0-9a-f]{3,6}/g))].length, 2);
  assert.equal(svg, qrSvg("https://forms.studio1hq.com/f/Ab3dE6gH"));
  assert.ok(!/NaN|undefined|Infinity/.test(svg));
});

test("long links make a larger code", () => {
  const size = (link: string) => Number(/viewBox="0 0 (\d+)/.exec(qrSvg(link))![1]);
  assert.ok(size(`https://forms.studio1hq.com/f/${"long-name-".repeat(12)}?ref=COMMUNITY`) > size("https://forms.studio1hq.com/f/a"));
});
