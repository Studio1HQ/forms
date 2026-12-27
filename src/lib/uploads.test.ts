import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanFileName, isDrawn, kindOf, mimeOf, savedAs } from "./file-kind";
import { FILE_BYTES, FILE_SHARES, MOST_FILE_BYTES, normalizeDoc, newField, UPLOAD_SHARES, UPLOAD_STORE_MB, validateAnswers, type StoredAnswer } from "./form";
import { pictureOf } from "./responses";

const kind = (content: string | Buffer) => kindOf(Buffer.from(content as string));
const hex = (value: string) => Buffer.from(value, "hex");

test("a file is what is in it, not what it is called", () => {
  assert.equal(kindOf(hex("89504e470d0a1a0a0000")), "png");
  assert.equal(kindOf(hex("ffd8ffe000104a46")), "jpeg");
  assert.equal(kind("RIFF\x24\x00\x00\x00WEBPVP8 "), "webp");
  assert.equal(kind("GIF89a\x01\x00"), "gif");
  assert.equal(kind("%PDF-1.6\n"), "pdf");
  assert.equal(kind("%!PS-Adobe-3.0 EPSF-3.0"), "postscript");
  assert.equal(kindOf(hex("c5d0d3c61e000000")), "postscript");
  for (const other of ["", "MZ\x90\x00", "PK\x03\x04", "RIFF\x24\x00\x00\x00WAVEfmt ", "GIF90a", "hello", "\x89PNG", "%PD"]) assert.equal(kind(other), null, other);
});

test("an SVG starts with its own tag", () => {
  const illustrator = `\uFEFF<?xml version="1.0" encoding="utf-8"?>\n<!-- Generator: Adobe Illustrator -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/x.dtd" [\n<!ENTITY ns_svg "http://www.w3.org/2000/svg">\n]>\n<svg xmlns="&ns_svg;"></svg>`;
  for (const good of ["<svg/>", "<svg></svg>", "  \n<svg xmlns='x'>", illustrator, '<!DOCTYPE svg><svg:svg xmlns:svg="x"/>']) assert.equal(kind(good), "svg", good);
  const bad = ["<html><svg></svg></html>", "<!doctype html><svg></svg>", "<!-- <svg> ", "<?xml <svg>", "<svgx>", "text <svg></svg>", "<!DOCTYPE svg [ <!ENTITY a 'b'> <svg>", "<svg>\0</svg>", "<script>1</script><svg/>"];
  for (const other of bad) assert.equal(kind(other), null, other);
  // Built to be slow to read.
  const from = performance.now();
  assert.equal(kind("<!---->".repeat(500_000)), null);
  assert.equal(kind(" ".repeat(3_000_000)), null);
  assert.ok(performance.now() - from < 500);
});

test("a kept file's name is safe and ends as what the file is", () => {
  assert.equal(cleanFileName("Acme logo.PNG", "png"), "Acme logo.PNG");
  assert.equal(cleanFileName("logo.ai", "pdf"), "logo.ai");
  assert.equal(cleanFileName("C:\\Users\\me\\logo.svg", "svg"), "logo.svg");
  assert.equal(cleanFileName("../../etc/passwd", "pdf"), "passwd.pdf");
  assert.equal(cleanFileName("logo.exe", "png"), "logo.exe.png");
  assert.equal(cleanFileName("page.html", "svg"), "page.html.svg");
  // Reads backwards as "gpj.exe".
  assert.equal(cleanFileName("a\u202egpj.exe\r\n\0", "jpeg"), "agpj.exe.jpg");
  for (const empty of ["", "...", " / ", ".png"]) assert.match(cleanFileName(empty, "png"), /^(file|png)\.png$/);
  assert.equal(cleanFileName("\u0932\u094b\u0917\u094b\u200d.svg", "svg"), "\u0932\u094b\u0917\u094b\u200d.svg");
  assert.equal([...cleanFileName(`${"😀".repeat(300)}.png`, "png")].length, 104);
  assert.deepEqual(["a.png", "a.JPEG", "a.webp", "a.gif", "a.svg", "a.pdf", "a.png.svg"].map(isDrawn), [true, true, true, true, false, false, false]);
  assert.equal(mimeOf("svg"), "image/svg+xml");
});

test("a download's name can't add to its header", () => {
  assert.equal(savedAs("logo.png"), `attachment; filename="logo.png"; filename*=UTF-8''logo.png`);
  assert.equal(savedAs('a"; x=\'é%(1).svg'), `attachment; filename="a_; x='__(1).svg"; filename*=UTF-8''a%22%3B%20x%3D%27%C3%A9%25%281%29.svg`);
  assert.match(savedAs("लोगो.pdf"), /^[\x20-\x7e]+$/);
});

test("a kept file has a name and no end", () => {
  const id = "3f2b8c1e-5a4d-4e6f-9a7b-0c1d2e3f4a5b";
  const sent = new Date("2020-01-01T00:00:00Z");
  const answer: StoredAnswer = { id: "logo", label: "Logo", type: "upload", value: id, file: "logo.svg" };
  assert.deepEqual(pictureOf(answer, sent), { id, file: "logo.svg", gone: false });
  assert.equal(pictureOf({ ...answer, file: undefined }, sent)?.gone, true);

  const doc = normalizeDoc({ title: "", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [{ ...newField("upload", "logo"), label: "Logo", original: true }, { ...newField("short_text", "name"), original: true }] });
  assert.deepEqual([doc.fields[0].original, "original" in doc.fields[1]], [true, false]);
  assert.equal(validateAnswers(doc, {}).errors.logo, "Add a file.");
});

test("kept files leave room for pictures", () => {
  const store = UPLOAD_STORE_MB * 1_000_000;
  // Files never run out, so they get only a part of what everyone shares, and of what one person's forms get.
  assert.ok(FILE_SHARES.all <= 1 / 2 && FILE_SHARES.owner < UPLOAD_SHARES.owner);
  // One network can't fill the space for files that were never sent, with two hours' worth close together.
  assert.ok(2 * MOST_FILE_BYTES.person < store * UPLOAD_SHARES.unsentForm);
  assert.ok(2 * MOST_FILE_BYTES.network < store * Math.min(UPLOAD_SHARES.unsent, FILE_SHARES.owner));
  assert.ok(FILE_BYTES <= MOST_FILE_BYTES.person);
});
