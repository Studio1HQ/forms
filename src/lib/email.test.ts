import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { ARTS, type Design } from "./design";
import { confirmation, confirmationFor, formInvite, formSender, newResponse, orgInvite, requestUpdated, viewerAdded } from "./email-templates";
import { emailsOf, keepExtras, normalizeDoc } from "./form";
import { addressesIn } from "./invites";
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

test("a confirmation shows the links and styles of its message, and nothing else of it as markup", () => {
  const { html, text } = confirmation({ form: "F", title: "T", message: "**See you!** <b>x</b>\nFollow us on [Insta<gram>](https://a.com/?x=1&y=\"2) or https://b.com", branded: true });
  assert.match(html, /<strong[^>]*>See you!<\/strong> &#60;b&#62;x&#60;\/b&#62;<br>Follow us on <a href="https:\/\/a\.com\/\?x=1&#38;y=%222"[^>]*>Insta&#60;gram&#62;<\/a> or <a href="https:\/\/b\.com\/"/);
  assert.match(text, /See you! <b>x<\/b>\nFollow us on Insta<gram> \(https:\/\/a\.com\/\?x=1&y=%222\) or https:\/\/b\.com/);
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

test("a form's confirmation has its own words, or else those shown after submitting", () => {
  const doc = normalizeDoc({ ...TEMPLATES.rsvp.doc, title: "Hack Day", successTitle: "You're in", successMessage: "See you there" });
  const plan = { unbranded: false, doneLink: false };
  const usual = confirmationFor(doc, plan);
  assert.equal(usual.subject, "We have your response: Hack Day");
  assert.match(usual.text, /^You're in\n\nYour response to “Hack Day” was received\.\n\nSee you there/);
  const own = normalizeDoc({ ...doc, emails: { confirm: true, notify: false, subject: "  Your seat\nis saved ", title: "", message: "Join us on [Discord](https://discord.gg/x)" } });
  assert.deepEqual(own.emails, { confirm: true, notify: false, subject: "Your seat\nis saved", message: "Join us on [Discord](https://discord.gg/x)" });
  const letter = confirmationFor(own, plan);
  assert.equal(letter.subject, "Your seat is saved");
  assert.match(letter.text, /^You're in\n\nYour response to “Hack Day” was received\.\n\nJoin us on Discord \(https:\/\/discord\.gg\/x\)\n/);
  // Whatever the owner writes, it says which form it came from and why, and doesn't look like an email from One Forms itself.
  assert.match(letter.text, /entered on the form “Hack Day”/);
  const bare = { ...doc, design: undefined };
  assert.match(confirmationFor(bare, plan).html, /glow-logo\.jpg/);
  for (const words of [{ subject: "Reset your One Forms password" }, { title: "Reset your password" }, { message: "Log in" }]) {
    const posing = confirmationFor({ ...bare, emails: { confirm: true, notify: false, ...words } }, plan);
    assert.doesNotMatch(posing.html, /logo\.jpg/);
    assert.match(posing.text, /\n\nYour response to “Hack Day” was received\.\n\n/);
  }
  assert.equal(formSender(doc, plan), "Hack Day via One Forms");
  assert.ok(formSender({ ...doc, title: "x".repeat(200) }, plan).length <= 60);
  assert.equal(formSender(doc, { ...plan, unbranded: true }), "Hack Day");
  // The AI doesn't change what the emails say.
  assert.deepEqual(keepExtras(doc, own).emails, own.emails);
  // Lists and headings are drawn as such, and written out in the plain version.
  const structured = confirmationFor({ ...own, emails: { ...own.emails!, message: "Hi **there**,\n\n## Next\n- Join [Discord](https://discord.gg/x)\n- Bring <ID>\n\n1. Rest\n2. Win" } }, plan);
  assert.match(structured.html, /<p [^>]*>Hi <strong[^>]*>there<\/strong>,<\/p>\n<h2 [^>]*>Next<\/h2>\n<ul [^>]*><li [^>]*>Join <a [^>]*>Discord<\/a><\/li><li [^>]*>Bring &#60;ID&#62;<\/li><\/ul>\n<ol start="1" [^>]*><li [^>]*>Rest/);
  assert.match(structured.text, /Hi there,\n\nNext\n\n- Join Discord \(https:\/\/discord\.gg\/x\)\n- Bring <ID>\n\n1\. Rest\n2\. Win\n/);
});

test("an invite says who sent it, and how to get no more", () => {
  const letter = formInvite({ form: "Hack <Day>", by: "Asha\r\nBcc: x@example.com", from: "asha@example.com", branded: true, url: "https://forms.example/f/abc?utm_source=invite&utm_medium=email", origin: "https://forms.example", token: "t0" });
  assert.equal(letter.subject, "Asha Bcc: x@example.com invited you to fill in “Hack <Day>”");
  assert.match(letter.text, /\(asha@example\.com\) sent you “Hack <Day>”\./);
  assert.match(letter.text, /Stop these invites: https:\/\/forms\.example\/stop-invites\/t0/);
  assert.match(letter.html, /href="https:\/\/forms\.example\/stop-invites\/t0"/);
  assert.doesNotMatch(letter.html, /<Day>/);
  assert.deepEqual(letter.headers, { "List-Unsubscribe": "<https://forms.example/api/stop-invites/t0>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
});

test("several emails go to Resend together", async () => {
  const sent: { url: string; body: unknown }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => (sent.push({ url, body: JSON.parse(String(init.body)) }), Response.json({ data: [] }))) as unknown as typeof fetch;
  const one: Payload = { from: "a", to: "b@example.com", subject: "s", html: "h", text: "t" };
  assert.equal(await deliver("key", [one, { ...one, to: "c@example.com" }], { fetcher }), undefined);
  await deliver("key", one, { fetcher });
  assert.deepEqual(sent.map(({ url, body }) => [url, Array.isArray(body)]), [["https://api.resend.com/emails/batch", true], ["https://api.resend.com/emails", false]]);
});

test("addresses are read from whatever was pasted", () => {
  assert.deepEqual(addressesIn("Asha Rao <Asha@Example.com>, ravi@example.com;\n'lee@example.com'\tmailto:o'brien@example.com.\nasha@example.com"), {
    emails: ["asha@example.com", "ravi@example.com", "lee@example.com", "o'brien@example.com"],
    bad: [],
  });
  assert.deepEqual(addressesIn("Name, Email\nfoo@bar, @studio1hq, a@b@c.com"), { emails: [], bad: ["foo@bar", "@studio1hq", "a@b@c.com"] });
  assert.deepEqual(addressesIn("  \n"), { emails: [], bad: [] });
});
