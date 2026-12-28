import assert from "node:assert/strict";
import { test } from "node:test";
import { answerLink, closesOf, endedBy, keepExtras, newField, normalizeDoc, otherAnswer, statusNow, typedOther, validateAnswers, visibleFields, type Field, type FormDoc } from "./form";

const docOf = (fields: Partial<Field>[], more: Partial<FormDoc> = {}): FormDoc =>
  normalizeDoc({ title: "T", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: fields.map((f, i) => ({ ...newField(f.type ?? "short_text", f.id ?? `f${i}`), label: `Q${i}`, ...f })), ...more });

test("a link needs no https://", () => {
  for (const [typed, kept] of [
    ["example.com", "https://example.com"],
    ["  www.example.com/a?b=1 ", "https://www.example.com/a?b=1"],
    ["http://example.com", "http://example.com"],
    ["https://sub.example.co.in/x", "https://sub.example.co.in/x"],
    ["example.com:8080/x", "https://example.com:8080/x"],
    ["bücher.de", "https://bücher.de"],
  ]) assert.equal(answerLink(typed), kept, typed);
  for (const bad of ["", "none", "N/A", "me@example.com", "1.5", "192.168.0.1", "example.com and more", "javascript:alert(1)", "ftp://example.com", "https://user:pw@example.com", "https://"]) assert.equal(answerLink(bad), "", bad);

  const doc = docOf([{ id: "site", type: "url" }]);
  assert.deepEqual(validateAnswers(doc, { site: "example.com" }), { errors: {}, stored: [{ id: "site", label: "Q0", type: "url", value: "https://example.com" }] });
  assert.deepEqual(validateAnswers(doc, { site: "not a link" }).errors, { site: "Enter a link, such as example.com." });
});

test("people can type an answer that isn't listed", () => {
  const choice = { options: ["A", "Other: listed"], other: "Other" };
  assert.deepEqual(["A", "Other: listed", "Other", "Other: mine", "B", ""].map((v) => typedOther(choice, v)), [null, null, "", "mine", null, null]);
  assert.equal(typedOther({ options: ["A"] }, "Other: x"), null);
  assert.deepEqual([otherAnswer("Other", ""), otherAnswer("Other", "x: y")], ["Other", "Other: x: y"]);

  const doc = docOf([
    { id: "one", type: "radio", options: ["A", "B", "Other"], other: " Other " },
    { id: "many", type: "checkboxes", options: ["A", "B"], other: "Something else", required: false },
    { id: "why", type: "short_text", showIfField: "one", showIfValue: "Other" },
  ]);
  // The extra choice isn't also one of the options, and a condition can ask for it.
  assert.deepEqual([doc.fields[0].options, doc.fields[0].other, doc.fields[2].showIfValue], [["A", "B"], "Other", "Other"]);
  assert.deepEqual(visibleFields(doc, { one: "Other: mine" }).map((f) => f.id), ["one", "many", "why"]);
  assert.deepEqual(visibleFields(doc, { one: "A" }).map((f) => f.id), ["one", "many"]);

  const good = validateAnswers(doc, { one: "Other:   mine ", many: ["B", "Something else: x"], why: "w" });
  assert.deepEqual([good.errors, good.stored.map((a) => a.value)], [{}, ["Other: mine", ["B", "Something else: x"], "w"]]);
  for (const one of ["Other", "Other:  "]) assert.equal(validateAnswers(doc, { one, why: "w" }).errors.one, "Type your answer for “Other”.", one);
  assert.equal(validateAnswers(doc, { one: "C" }).errors.one, "Choose one of the listed options.");
  assert.equal(validateAnswers(doc, { one: `Other: ${"x".repeat(501)}`, why: "w" }).errors.one, "This answer is too long.");
  assert.equal(validateAnswers(doc, { one: "A", many: ["Something else: x", "Something else: y"] }).errors.many, "Choose from the listed options.");
  // Without the extra choice, its words are no answer.
  assert.equal(validateAnswers(docOf([{ id: "one", type: "radio", options: ["A"] }]), { one: "Other: x" }).errors.one, "Choose one of the listed options.");
  // It goes when the question becomes another kind.
  assert.equal(docOf([{ id: "one", type: "short_text", other: "Other" }]).fields[0].other, undefined);
});

test("a form closes by itself", () => {
  const now = new Date("2027-01-05T12:00:00Z");
  const form = (closes: FormDoc["closes"], responses = 0, status: "draft" | "live" | "closed" = "live") => ({ status, responses, doc: { closes } });
  assert.deepEqual([endedBy(form(undefined), now), endedBy(form({ at: "2027-01-05T12:00:01Z" }), now), endedBy(form({ at: "2027-01-05T12:00:00Z" }), now)], [null, null, "date"]);
  assert.deepEqual([endedBy(form({ after: 3 }, 2), now), endedBy(form({ after: 3 }, 3), now), endedBy(form({ at: "2028-01-01T00:00:00Z", after: 3 }, 9), now)], [null, "limit", "limit"]);
  assert.deepEqual((["draft", "live", "closed"] as const).map((status) => statusNow(form({ after: 1 }, 1, status), now)), ["draft", "closed", "closed"]);
  assert.equal(statusNow(form(undefined, 5), now), "live");

  assert.deepEqual(closesOf({ closes: { at: "soon", after: 0.2 } }), {});
  // Postgres can't read these, so they must not be saved.
  for (const at of ["+020270-01-01T00:00:00.000Z", "+275760-09-13T00:00:00.000Z", "-000044-03-15T00:00:00.000Z", "0001-01-01T00:00:00Z"]) assert.deepEqual(closesOf({ closes: { at } }), {});
  assert.deepEqual(closesOf({ closes: { at: "2099-12-31T23:59:00Z" } }), { at: "2099-12-31T23:59:00.000Z" });
  assert.deepEqual(closesOf({ closes: { at: "2027-01-05T18:00:00+05:30", after: 5e9 } }), { at: "2027-01-05T12:30:00.000Z", after: 1_000_000 });
  assert.equal(docOf([{}], { closes: { at: "", after: 0 } }).closes, undefined);
});

test("a change by the AI keeps the closing date, the extra choice and original files", () => {
  const before = docOf([{ id: "c", type: "radio", options: ["A"], other: "Other" }, { id: "u", type: "upload", original: true }], { closes: { after: 10 } });
  const { closes, ...rest } = before;
  const next = normalizeDoc(keepExtras({ ...rest, fields: rest.fields.map((f) => ({ ...f, other: undefined, original: undefined })) }, before));
  assert.deepEqual([closes, next.closes, next.fields[0].other, next.fields[1].original], [{ after: 10 }, { after: 10 }, "Other", true]);
  // Told to take the choice out, it does.
  assert.equal(normalizeDoc(keepExtras({ ...before, fields: [{ ...before.fields[0], other: "" }] }, before)).fields[0].other, undefined);
});
