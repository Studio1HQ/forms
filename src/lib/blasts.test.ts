import assert from "node:assert/strict";
import { test } from "node:test";
import { addressesOf, audienceName, choicesOf, groupQuestions, mostADay, wordsSchema } from "./blast-people";
import { blast, formInvite } from "./email-templates";
import { newField, normalizeDoc, type AnswerValue, type Field, type StoredAnswer } from "./form";
import { deliver, type Payload } from "./resend";

const join: Field = { ...newField("radio", "join"), label: "How will you **join**?", options: ["Online", "In person"], other: "Another way" };
const days: Field = { ...newField("checkboxes", "days"), label: "Days", options: ["Friday", "Saturday"] };
const agree: Field = { ...newField("consent", "agree"), label: "I agree" };

const answer = (field: Field, value: AnswerValue): StoredAnswer => ({ id: field.id, label: field.label, type: field.type, value });
const person = (email: string, ...rest: StoredAnswer[]) => ({ answers: [{ id: "email", label: "Email", type: "email" as const, value: email }, ...rest] });

test("a blast goes to each address once, and to none that can't be one", () => {
  const rows = [person("Asha@Example.com"), person("asha@example.com "), person("ben@example.com"), person(""), person("nobody"), { answers: [] }];
  assert.deepEqual(addressesOf(rows), ["asha@example.com", "ben@example.com"]);
  // An address asked for in a short answer counts too.
  assert.deepEqual(addressesOf([{ answers: [{ id: "x", label: "Your e-mail *", type: "short_text", value: "cat@example.com" }] }]), ["cat@example.com"]);
});

test("a group is the people who gave one answer", () => {
  const rows = [
    person("a@example.com", answer(join, "Online"), answer(days, ["Friday", "Saturday"]), answer(agree, true)),
    person("b@example.com", answer(join, "In person"), answer(days, ["Saturday"]), answer(agree, false)),
    person("c@example.com", answer(join, "Another way: by phone"), answer(days, [])),
    person("d@example.com"),
  ];
  const of = (field: Field, choice: string) => addressesOf(rows, { field, choice }).map((email) => email[0]).join("");
  assert.deepEqual([of(join, "Online"), of(join, "Another way"), of(days, "Saturday"), of(days, "Friday")], ["a", "c", "ab", "a"]);
  // Someone who wasn't asked didn't say no.
  assert.deepEqual([of(agree, "Agreed"), of(agree, "Didn't agree")], ["a", "b"]);
  assert.equal(of(join, "by phone"), "");
});

test("groups come from questions with fixed answers, and are named in words", () => {
  const doc = normalizeDoc({ title: "T", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [{ ...newField("email", "email"), label: "Email" }, join, days, agree] });
  assert.deepEqual(groupQuestions(doc).map((q) => q.id), ["join", "days", "agree"]);
  assert.equal(groupQuestions(doc)[0].label, "How will you join?");
  assert.deepEqual(choicesOf(join), ["Online", "In person", "Another way"]);
  assert.equal(audienceName({}), "Everyone who responded");
  assert.equal(audienceName({ question: "Days", choice: "Friday", referral: "GDG" }), "People who answered “Friday” to “Days” and came from GDG");
  assert.equal(audienceName({ referral: "GDG" }), "People who came from GDG");
});

test("a blast needs words, and the limit for a day can be changed or be nothing", () => {
  assert.equal(wordsSchema.safeParse({ subject: " ", message: "Hi" }).success, false);
  assert.deepEqual(wordsSchema.parse({ subject: " Hi ", message: "There\n" }), { subject: "Hi", message: "There" });
  assert.deepEqual([mostADay(undefined), mostADay(""), mostADay("500"), mostADay("0"), mostADay("off")], [2000, 2000, 500, 0, 0]);
});

test("a blast says who sent it, about which form and why, whatever its words are", () => {
  const letter = blast({ form: "Hack Day", subject: "Reset your\r\nOne Forms password", message: "**Log in** at [our page](https://a.com) <b>", by: "Asha\r\nBcc: x", from: "asha@example.com", branded: true, origin: "https://f.example", token: "t" });
  assert.equal(letter.subject, "Reset your One Forms password");
  assert.match(letter.text, /\n\nAsha Bcc: x \(asha@example\.com\) sent this to people who answered “Hack Day”\.\n\nLog in at our page \(https:\/\/a\.com\/\) <b>\n/);
  assert.match(letter.text, /entered on the form “Hack Day”\. Replies go to asha@example\.com\.\nStop these messages: https:\/\/f\.example\/stop-messages\/t/);
  assert.match(letter.html, /<strong[^>]*>Log in<\/strong> at <a href="https:\/\/a\.com\/"[^>]*>our page<\/a> &#60;b&#62;/);
  assert.match(letter.html, />Stop these messages<\/a>/);
  // Our logo would make it look like it is from us.
  assert.doesNotMatch(letter.html, /logo\.jpg/);
  assert.deepEqual(letter.headers, { "List-Unsubscribe": "<https://f.example/api/stop-messages/t>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
  const invite = formInvite({ form: "F", by: "B", from: "b@example.com", branded: true, url: "https://f.example/f/x", origin: "https://f.example", token: "t" });
  assert.match(invite.text, /\nStop these invites: https:\/\/f\.example\/stop-invites\/t/);
  assert.match(invite.html, /href="https:\/\/f\.example\/stop-invites\/t"[^>]*>Stop these invites</);
});

test("letters sent again under the same name carry the same key", async () => {
  const keys: (string | null)[] = [];
  const fetcher = (async (_: string, init: RequestInit) => {
    keys.push(new Headers(init.headers).get("idempotency-key"));
    return Response.json({}, { status: 200 });
  }) as typeof fetch;
  const payload: Payload[] = [{ from: "a@example.com", to: "b@example.com", subject: "Hi", html: "", text: "" }];
  await deliver("key", payload, { fetcher, id: "blast-1" });
  await deliver("key", payload, { fetcher, id: "blast-1" });
  await deliver("key", payload, { fetcher });
  assert.deepEqual(keys.slice(0, 2), ["blast-1", "blast-1"]);
  assert.ok(keys[2] && keys[2] !== "blast-1");
});
