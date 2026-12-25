import assert from "node:assert/strict";
import { test } from "node:test";
import { newField, normalizeDoc, parseRepo, publishProblems, validateAnswers, toSteps, visibleFields, type FormDoc } from "./form";
import { hackathonTemplate } from "./templates";

const complete = {
  first_name: "Asha",
  last_name: "Rao",
  email: "asha@example.com",
  organisation: "Example College",
  experience: "First hackathon",
  github: "@octocat",
  team: "No, find me one",
  conduct: true,
};

test("parseRepo accepts names and links and rejects everything else", () => {
  assert.equal(parseRepo("vercel/next.js"), "vercel/next.js");
  assert.equal(parseRepo("https://github.com/vercel/next.js/tree/main?tab=x"), "vercel/next.js");
  assert.equal(parseRepo("github.com/a/b.git"), "a/b");
  for (const bad of ["", "vercel", "https://evil.com/a/b", "a/..", "a b/c"]) assert.equal(parseRepo(bad), "", bad);
});

test("a complete response passes and the @ is removed from the username", () => {
  const { errors, stored } = validateAnswers(hackathonTemplate, complete);
  assert.deepEqual(errors, {});
  assert.equal(stored.find((a) => a.id === "github")?.value, "octocat");
});

test("hidden questions are neither required nor stored", () => {
  const { stored } = validateAnswers(hackathonTemplate, { ...complete, team_name: "smuggled" });
  assert.ok(!stored.some((a) => a.id === "team_name"));
  assert.ok(validateAnswers(hackathonTemplate, { ...complete, team: "Yes" }).errors.team_name);
});

test("bad values and wrong types are rejected", () => {
  const { errors } = validateAnswers(hackathonTemplate, {
    ...complete,
    email: "nope",
    experience: "Not an option",
    github: "bad--name-",
    conduct: "true",
    first_name: { a: 1 },
  });
  assert.deepEqual(Object.keys(errors).sort(), ["conduct", "email", "experience", "first_name", "github"]);
});

test("links must be http or https", () => {
  const doc: FormDoc = { ...hackathonTemplate, fields: [newField("url", "link")] };
  assert.ok(validateAnswers(doc, { link: "javascript:alert(1)" }).errors.link);
  assert.deepEqual(validateAnswers(doc, { link: "https://example.com/a" }).errors, {});
});

test("normalizeDoc repairs duplicate ids, forward conditions and missing options", () => {
  const doc = normalizeDoc({
    ...hackathonTemplate,
    fields: [
      { ...newField("short_text", "Name!"), showIfField: "pick", showIfValue: "A" },
      newField("short_text", "name"),
      { ...newField("radio", "pick"), options: [" A ", "A", "", "B"] },
      { ...newField("short_text", "ok"), showIfField: "pick", showIfValue: "A" },
      { ...newField("short_text", "gone"), showIfField: "pick", showIfValue: "Z" },
    ],
  });
  assert.deepEqual(doc.fields.map((f) => f.id), ["name", "name_2", "pick", "ok", "gone"]);
  assert.deepEqual(doc.fields[2].options, ["A", "B"]);
  assert.deepEqual(doc.fields.map((f) => f.showIfField), ["", "", "", "pick", ""]);
  assert.equal(visibleFields(doc, { pick: "B" }).length, 4);
  assert.deepEqual(normalizeDoc(doc), doc);
});

test("sections become steps, and a hidden section hides its questions", () => {
  const doc: FormDoc = {
    ...hackathonTemplate,
    fields: [
      { ...newField("radio", "team"), options: ["Yes", "No"] },
      { ...newField("section", "details"), showIfField: "team", showIfValue: "Yes" },
      newField("short_text", "team_name"),
      newField("section", "end"),
      newField("short_text", "idea"),
    ],
  };
  const ids = (answers: Record<string, string>) => toSteps(visibleFields(doc, answers)).map((s) => s.fields.map((f) => f.id));
  assert.deepEqual(ids({ team: "Yes" }), [["team"], ["team_name"], ["idea"]]);
  assert.deepEqual(ids({ team: "No" }), [["team"], ["idea"]]);
  assert.deepEqual(Object.keys(validateAnswers(doc, { team: "No", idea: "x" }).errors), []);
});

test("referral codes ignore case and spaces", () => {
  const doc: FormDoc = { ...hackathonTemplate, fields: [newField("referral_code", "ref")] };
  assert.equal(validateAnswers(doc, { ref: " gdg delhi " }).stored[0].value, "GDG-DELHI");
  assert.ok(validateAnswers(doc, { ref: "no/slash" }).errors.ref);
  assert.deepEqual(validateAnswers(doc, {}).errors, {});
});

test("publishing needs a repository for the star check", () => {
  assert.match(publishProblems(hackathonTemplate).join(), /repository/);
});
