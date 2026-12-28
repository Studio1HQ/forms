import assert from "node:assert/strict";
import { test } from "node:test";
import type { FieldType, FormDoc, StoredAnswer } from "./form";
import { orgLabel } from "./org-label";
import { tableColumns } from "./responses";

const doc = (fields: { id: string; type: FieldType; label: string; options?: string[] }[]) => ({ title: "T", fields: fields.map((f) => ({ options: [], ...f })) }) as unknown as FormDoc;
const row = (...answers: [id: string, type: FieldType, label: string, value: string | string[] | boolean][]) => ({ answers: answers.map(([id, type, label, value]): StoredAnswer => ({ id, type, label, value })) });
const ids = (columns: { id: string }[]) => columns.map((c) => c.id).join(" ");

test("the table leaves out questions that its first column already answers", () => {
  const form = doc([
    { id: "first", type: "short_text", label: "First name" },
    { id: "last", type: "short_text", label: "Last name" },
    { id: "mail", type: "email", label: "Email" },
    { id: "team", type: "short_text", label: "Team name" },
  ]);
  const named = row(["first", "short_text", "First name", "Mira"], ["last", "short_text", "Last name", "Sen"], ["mail", "email", "Email", "m@x.com"], ["team", "short_text", "Team name", "Rockets"]);
  assert.equal(ids(tableColumns(form, [named])), "mail team");
  // Without a name the first column has the address. Then only someone else's name brings its column back.
  const unnamed = row(["mail", "email", "Email", "k@x.com"], ["team", "short_text", "Team name", "Comets"]);
  assert.equal(ids(tableColumns(form, [unnamed])), "first last team");
  assert.equal(ids(tableColumns(form, [named, unnamed])), "mail team");
});

test("a GitHub username names someone and keeps its column, because it says who starred", () => {
  const form = doc([{ id: "star", type: "github_star", label: "Star us" }]);
  assert.equal(ids(tableColumns(form, [row(["star", "github_star", "Star us", "octo"])])), "star");
});

test("choices are tags, with colours while there are few of them", () => {
  const options = ["a", "b", "c", "d", "e", "f", "g"];
  const form = doc([
    { id: "few", type: "radio", label: "Few", options: options.slice(0, 6) },
    { id: "many", type: "checkboxes", label: "Many", options },
    { id: "agree", type: "consent", label: "Agree" },
    { id: "why", type: "long_text", label: "Why" },
  ]);
  const [few, many, agree, why] = tableColumns(form, [row(["gone", "radio", "Removed since", "x"])]);
  assert.deepEqual([few.tags, few.options?.length, many.tags, many.options, agree.options, why.tags], [true, 6, true, undefined, ["Yes", "No"], undefined]);
  // A question that was removed keeps a column of its own while there are answers to it.
  const removed = tableColumns(form, [row(["gone", "radio", "Removed since", "x"])])[4];
  assert.deepEqual([removed.label, removed.type, removed.tags, removed.options], ["Removed since", "radio", true, undefined]);
});

test("an organization's name says what it is, once", () => {
  assert.deepEqual(["Studio1", "Acme Org", "acme org", "Open Source Organization", "Borg"].map(orgLabel), ["Studio1 Org", "Acme Org", "acme Org", "Open Source Organization", "Borg Org"]);
});
