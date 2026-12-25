import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { ARTS, type Design } from "./design";
import { confirmation, newResponse, orgInvite, requestUpdated, viewerAdded } from "./email-templates";
import { emailsOf, keepExtras, normalizeDoc } from "./form";
import { deliver, type Payload } from "./resend";
import { TEMPLATES } from "./templates";

const payload: Payload = { from: "a@example.com", to: "b@example.com", subject: "Hi", html: "<p>Hi</p>", text: "Hi" };

/** Answers each try with the next status and error name. */
function resend(...answers: [number, string?][]) {
  const keys: (string | null)[] = [];
  const fetcher = (async (_url: string, init: RequestInit) => {
    keys.push(new Headers(init.headers).get("idempotency-key"));
    const [status, name] = answers[keys.length - 1];
    if (!status) throw new TypeError("fetch failed");
    return Response.json(name ? { name, message: "No" } : { id: "1" }, { status });
  }) as typeof fetch;
  return { keys, send: () => deliver("key", payload, { fetcher, waits: [0, 0] }) };
}

test("an email is tried again with the same key when Resend is busy or can't be reached", async () => {
  const { keys, send } = resend([429, "rate_limit_exceeded"], [0], [200]);
  assert.equal(await send(), undefined);
  assert.equal(keys.length, 3);
  assert.equal(new Set(keys).size, 1);
});

test("an email isn't tried again when that can't help, and gives up in the end", async () => {
  for (const answer of [[422, "validation_error"], [429, "daily_quota_exceeded"], [403, "invalid_api_key"]] as [number, string][]) {
    const { keys, send } = resend(answer, [200]);
    assert.match((await send())!, new RegExp(answer[1]));
    assert.equal(keys.length, 1);
  }
  const { keys, send } = resend([500, "x"], [500, "x"], [500, "x"], [200]);
  assert.match((await send())!, /500/);
  assert.equal(keys.length, 3);
});

test("what people write can't add markup or lines to an email", () => {
  const invite = orgInvite({ org: `<img src=x onerror="a">`, by: "Eve\r\nBcc: x@example.com", role: "admin", email: "a@example.com", url: "https://example.com/?a=1&b=2" });
  assert.doesNotMatch(invite.html, /<img src=x/);
  assert.doesNotMatch(invite.subject, /[\r\n]/);
  assert.match(invite.html, />Admin</);
  assert.match(invite.text, /https:\/\/example\.com\/\?a=1&b=2/);
  assert.doesNotMatch(requestUpdated({ kind: "k", status: "Done", reply: "<script>", url: "https://example.com" }).html, /<script>/);
});

test("a confirmation names One Forms only when the plan does", () => {
  const about = { form: "Hack Day", title: "You're in", message: "See you there" };
  assert.match(confirmation({ ...about, branded: true }).text, /One Forms/);
  const own = confirmation({ ...about, branded: false });
  assert.doesNotMatch(own.text + own.html, /One Forms|-logo/);
});

test("a confirmation looks like its form, and other emails like One Forms", () => {
  const like = (design?: Design) => confirmation({ form: "Hack Day", title: "You're in", message: "", design, branded: true }).html;
  assert.match(like({ theme: "light", banner: "tide" }), /email\/tide\.jpg/);
  assert.match(like({ theme: "light", banner: "tide" }), /color-scheme" content="light"/);
  const id = "c211cd32-60df-4317-b059-b1d3b3cd305a";
  assert.match(like({ theme: "dark", banner: id, bannerY: 10 }), new RegExp(`/api/banners/${id}".*object-position:50% 10%`));
  assert.match(like({ theme: "dark", banner: `"><script>` }), /email\/glow-logo\.jpg/);
  assert.match(like(), /color-scheme" content="dark"/);
  const about = { form: "Hack Day", from: "Ben", by: "Asha", url: "https://example.com", most: 20 };
  for (const [write, own] of [[newResponse, "tide-logo"], [viewerAdded, "dusk-logo"]] as const) {
    assert.match(write({ ...about, design: { theme: "dark", banner: id } }).html, new RegExp(`/api/banners/${id}"`));
    assert.match(write({ ...about, design: { theme: "dark", banner: "grove" } }).html, /email\/grove\.jpg/);
    assert.match(write(about).html, new RegExp(own));
  }
  for (const { id: art } of ARTS) for (const name of [art, `${art}-logo`]) assert.ok(existsSync(`public/email/${name}.jpg`), name);
});

test("forms send confirmations until told otherwise, and AI edits keep the choice", () => {
  const doc = normalizeDoc(TEMPLATES.rsvp.doc);
  assert.deepEqual(emailsOf(doc), { confirm: true, notify: false });
  const emails = { confirm: false, notify: true };
  const saved = normalizeDoc({ ...doc, emails });
  assert.deepEqual(emailsOf(saved), emails);
  assert.deepEqual(emailsOf(normalizeDoc(keepExtras(doc, saved))), emails);
});
