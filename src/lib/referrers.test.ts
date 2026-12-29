import assert from "node:assert/strict";
import { test } from "node:test";
import { groupReferrers, opened, registered, type CodeCount } from "./referrers";

const code = (name: string, form: string, registrations: number, opens: number | null = 0): CodeCount => ({ id: `${name}-${form}`, formId: form, form, name, code: "CODE", active: true, registrations, stars: registrations, opens });

test("adds up one person's codes from several forms", () => {
  const [ana, club] = groupReferrers([code("Club", "a", 4, 9), code("Ana Roy", "a", 2, 5), code(" ana  roy ", "b", 3, 7)]);
  assert.deepEqual([ana.name, ana.registrations, ana.stars, ana.opens], ["Ana Roy", 5, 5, 12]);
  assert.deepEqual(ana.codes.map((c) => c.form), ["b", "a"]);
  assert.deepEqual([club.name, club.registrations], ["Club", 4]);
});

test("opens stay unknown only when no form shows them", () => {
  const [mixed, hidden] = groupReferrers([code("Mixed", "a", 2, null), code("Mixed", "b", 0, 3), code("Hidden", "a", 1, null)]);
  assert.equal(mixed.opens, 3);
  assert.equal(hidden.opens, null);
});

test("what a code brought is said in words when it is nothing", () => {
  assert.deepEqual([registered(0), registered(1), registered(1200)], ["No registrations", "1 registration", "1,200 registrations"]);
  assert.deepEqual([opened(0), opened(1), opened(2)], ["Not opened yet", "Link opened 1 time", "Link opened 2 times"]);
});
