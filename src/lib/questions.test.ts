import assert from "node:assert/strict";
import { test } from "node:test";
import { newField, publishIssues, type FormDoc } from "./form";
import { fillIn, isCovered, needsWriting } from "./questions";
import { matchTemplates } from "./template-list";
import { TEMPLATES } from "./templates";

const written = (text: string) => {
  const [best] = matchTemplates(text, 4);
  return { best: best?.id, ai: needsWriting(text, best), doc: fillIn(TEMPLATES[best?.id ?? "blank"].doc, text, newField) };
};
const labels = (doc: FormDoc) => doc.fields.map((f) => f.label);

test("a description that no template covers is for AI to write", () => {
  assert.equal(written("Survey my bakery customers about which cake flavours they want next month").ai, true);
  assert.equal(written("Collect recipes for our village cookbook with ingredients and oven temperature").ai, true);
  assert.equal(written("Collect bids from contractors for the roof of our school with materials, timeline and warranty").ai, true);
  assert.equal(written("Track lost and found items in our college hostel").ai, true);
  assert.equal(written("Hackathon day social post giveaway, optional LinkedIn and X post for a greater chance").ai, true);
});

test("a description that a template covers needs no AI", () => {
  for (const text of ["hackathon registration", "Hackathon registration form", "A meetup, ask for a phone number", "feedback on our hackathon", "job application for a frontend developer", "asdf qwer", "event sign up with t-shirt size and dietary requirements"]) {
    assert.equal(written(text).ai, false, text);
  }
});

test("the name of an event is no reason to use AI", () => {
  const { best, ai, doc } = written("meetup called Rust Night with phone number and t-shirt size");
  assert.equal(best, "meetup");
  assert.equal(ai, false);
  assert.equal(doc.title, "Rust Night");
  assert.deepEqual(["Phone number", "T-shirt size"].filter((label) => labels(doc).includes(label)), ["Phone number", "T-shirt size"]);
  for (const text of ["Rust Night meetup", "hackathon called BuildFest", 'A hackathon named "Build for Bharat", with team name and GitHub', "React Kolkata meetup in January", "Buildathon T-shirt giveaway", "yoga class booking on Sundays"]) {
    assert.equal(written(text).ai, false, text);
  }
});

test("a long description of a form that a template already is stays free", () => {
  for (const text of [
    "A job application for a software engineer. Collect contact details, experience, a portfolio link and availability",
    "A hackathon registration for college students in Kolkata, with team name, project idea, GitHub profile and T-shirt size",
    "Volunteer sign up for a beach cleanup on Sunday, with phone number, availability and transport",
    "Speaker application for a tech conference with talk title, abstract, bio and slides",
  ]) {
    assert.equal(written(text).ai, false, text);
  }
});

test("students rating a course get a feedback form, with the score and the reason", () => {
  const { best, ai, doc } = written("Ask my students to rate the course from 1 to 10 and say why");
  assert.equal(best, "classfeedback");
  assert.equal(ai, false);
  assert.ok(doc.fields.some((f) => f.type === "scale" && f.max === 10));
  assert.ok(labels(doc).includes("What is the main reason for your answer?"));
});

test("a wedding reply asks for the song", () => {
  const { best, ai, doc } = written("Wedding RSVP with plus one and song request");
  assert.equal(best, "rsvp");
  assert.equal(ai, false);
  assert.ok(labels(doc).includes("Which song should we play?"));
});

test("a T-shirt size goes with the questions about the person", () => {
  const { fields } = fillIn(TEMPLATES.hackathon.doc, "Hackathon with t-shirt size and dietary requirements", newField);
  const at = (id: string) => fields.findIndex((f) => f.id === id);
  assert.ok(at("t_shirt_size") > at("email") && at("t_shirt_size") < at("star"));
  assert.ok(at("dietary_requirements") > at("t_shirt_size") && at("dietary_requirements") < at("star"));
});

test("suggestions the form already covers are hidden", () => {
  const doc = TEMPLATES.hackathon.doc;
  const more = fillIn(doc, "with t-shirt size and dietary requirements", newField);
  assert.equal(isCovered("Add a T-shirt size question", doc), false);
  assert.equal(isCovered("Add a T-shirt size question", more), true);
  assert.equal(isCovered("Ask for dietary requirements", more), true);
  assert.equal(isCovered("Add a rating for the food", TEMPLATES.feedback.doc), false);
  assert.equal(isCovered("Translate the form into Hindi", more), false);
});

test("each publish problem names its question", () => {
  const [issue, ...rest] = publishIssues(TEMPLATES.hackathon.doc);
  assert.deepEqual([issue.id, rest.length], ["github", 0]);
  assert.equal(publishIssues({ ...TEMPLATES.hackathon.doc, fields: [] })[0].id, undefined);
});
