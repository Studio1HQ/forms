import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { test } from "node:test";
import type { StoredAnswer } from "./form";
import { rowCells, sheetsClient, spreadsheetId, tabName } from "./sheets";
import { postToSlack, slackAddress, slackHint, slackMessage } from "./slack";

// A made-up address, in the shape of Slack's.
const ADDRESS = `https://hooks.slack.com/services/${["T00000000", "B00000000", "x".repeat(20) + "Ab12"].join("/")}`;
const answer = (label: string, value: StoredAnswer["value"], type: StoredAnswer["type"] = "short_text"): StoredAnswer => ({ id: label.toLowerCase().replace(/\W+/g, "_"), label, type, value });

/** Answers each request with the next status, body and headers, and keeps what was asked. */
function server(...answers: [number, (string | object)?, Record<string, string>?][]) {
  const asked: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    asked.push({ url, init });
    const [status, body = "", headers] = answers[asked.length - 1];
    if (!status) throw new TypeError("fetch failed");
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });
  }) as typeof fetch;
  return { asked, fetcher };
}

test("only Slack's own webhook links are called", () => {
  assert.deepEqual(slackAddress(`  ${ADDRESS}/ `), { address: ADDRESS });
  const path = ADDRESS.slice("https://hooks.slack.com".length);
  for (const link of [
    "",
    `http://hooks.slack.com${path}`,
    `https://hooks.slack.com.evil.example${path}`,
    `https://hooks.slack.com@evil.example${path}`,
    `https://hooks.slack.com:8443${path}`,
    `https://evil.example/https://hooks.slack.com${path}`,
    `https://hooks.slack.com/triggers/T0/1/abcdefghijk`,
    `${ADDRESS}/../../api`,
    `${ADDRESS}?x=1`,
    `${ADDRESS}\nhost: evil`,
  ]) assert.ok("problem" in slackAddress(link), link);
  assert.equal(slackHint(ADDRESS), "Link ending in Ab12");
});

test("nobody can ping a channel or fake a link from an answer", () => {
  const { text, blocks } = slackMessage({
    form: "Hack <!channel> & co",
    answers: [answer("Name", "Eve <!here>"), answer("<!everyone>", "@channel <https://evil.example|your bank> a & b"), answer("Site", "https://a.example/?x=1&y=<b>|c", "url")],
    url: "https://f.example/forms/1/responses?view=individual&r=2",
  });
  const all = JSON.stringify(blocks) + text;
  assert.doesNotMatch(all, /<!|<@|<https:\/\/evil/);
  assert.match(all, /@channel &lt;https:\/\/evil\.example\|your bank&gt; a &amp; b/);
  assert.match(all, /<https:\/\/a\.example\/\?x=1&amp;y=%3Cb%3E%7Cc>/);
  assert.match(all, /<https:\/\/f\.example\/forms\/1\/responses\?view=individual&amp;r=2\|See the response>/);
  // Slack leaves plain words alone only when it is told to.
  assert.ok((blocks as { text: { verbatim?: boolean } }[]).every((block) => block.text.verbatim));
});

test("a message stays within what Slack takes", () => {
  const long = Array.from({ length: 80 }, (_, i) => answer(`${"&".repeat(290)}${i}`, "😀&".repeat(5000)));
  const { blocks } = slackMessage({ form: "x".repeat(200), answers: long, url: "https://f.example/r" });
  const texts = (blocks as { type: string; text: { text: string } }[]).map((b) => b.text.text);
  assert.ok(blocks.length <= 50);
  assert.ok(texts.every((t) => t.length <= 3000 && t.isWellFormed()));
  assert.ok(texts.join("").length < 15_000);
  assert.match(texts.at(-1)!, /^And \d+ more answers\. </);
  // Empty answers and boxes left empty aren't worth a line, and a file's id says nothing.
  const few = slackMessage({ form: "F", answers: [answer("A", ""), answer("B", []), answer("C", false, "consent"), answer("Logo", "00000000-0000-4000-8000-000000000000", "upload")], url: "https://f.example/r" });
  assert.equal(few.blocks.length, 3);
  assert.match(JSON.stringify(few.blocks), /See the file/);
  assert.doesNotMatch(JSON.stringify(few.blocks), /00000000-/);
});

test("Slack is tried again only when that can help", async () => {
  const message = { text: "Hi", blocks: [] };
  const post = async (...answers: Parameters<typeof server>) => {
    const { asked, fetcher } = server(...answers);
    return { problem: await postToSlack(ADDRESS, message, { fetcher, waits: [0, 0] }), tries: asked.length };
  };
  assert.deepEqual(await post([200, "ok"]), { problem: undefined, tries: 1 });
  assert.deepEqual(await post([500], [0], [200, "ok"]), { problem: undefined, tries: 3 });
  assert.deepEqual(await post([429, "", { "retry-after": "0" }], [200, "ok"]), { problem: undefined, tries: 2 });
  assert.equal((await post([429, "", { "retry-after": "30" }], [200, "ok"])).tries, 1);
  const gone = await post([404, "no_service"], [200, "ok"]);
  assert.deepEqual([gone.tries, /Make a new one/.test(gone.problem!)], [1, true]);
  assert.match((await post([410, "channel_is_archived"])).problem!, /archived/);
  assert.ok((await post([302, "", { location: "https://evil.example" }])).problem);
  assert.equal((await post([500], [500], [500], [200])).tries, 3);
});

test("a spreadsheet is found in its link", () => {
  const id = "1AbC_dEf-GhIjKlMnOpQrStUvWxYz0123456789";
  for (const link of [`https://docs.google.com/spreadsheets/d/${id}/edit#gid=0`, `https://docs.google.com/spreadsheets/u/1/d/${id}/edit?usp=sharing`, `docs.google.com/spreadsheets/d/${id}`]) assert.equal(spreadsheetId(link), id);
  for (const link of ["", id, `https://docs.google.com/document/d/${id}/edit`, `https://evil.example/spreadsheets/d/${id}`, `https://docs.google.com/spreadsheets/d/e/2PACX-${id}/pubhtml`, `https://docs.google.com/spreadsheets/d/${id}:batchUpdate`]) assert.equal(spreadsheetId(link), "", link);
  assert.equal(tabName("Q1: Sign-up [a/b]?", []), "Q1 Sign-up a b");
  assert.equal(tabName("Form", ["FORM", "form (2)"]), "Form (3)");
  assert.equal(tabName("???", []), "Responses");
});

test("a response becomes cells, and nothing in it runs as a formula", () => {
  const at = new Date("2026-12-27T12:00:00Z");
  const answers = [answer("Name", '=IMPORTXML("https://evil.example")'), answer("Age", "42", "number"), answer("Phone", "+911234567890", "phone"), answer("Picks", ["A", "B"], "checkboxes"), answer("Agree", true, "consent"), answer("Shot", "id-1", "upload")];
  const [when, from, name, age, phone, picks, agree, shot, gone] = rowCells({ at, community: null, answers }, ["name", "age", "phone", "picks", "agree", "shot", "gone"], "https://f.example/u/") as { userEnteredValue?: object }[];
  assert.deepEqual(when.userEnteredValue, { numberValue: 46383.5 });
  assert.deepEqual([from, name, phone, picks, agree, shot].map((cell) => cell.userEnteredValue), [
    { stringValue: "Direct" },
    { stringValue: '=IMPORTXML("https://evil.example")' },
    { stringValue: "+911234567890" },
    { stringValue: "A, B" },
    { stringValue: "Yes" },
    { stringValue: "https://f.example/u/id-1" },
  ]);
  assert.deepEqual([age.userEnteredValue, gone], [{ numberValue: 42 }, {}]);
});

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
let account = 0;
/** Each test is another account, because a token is kept for the next request. */
const newAccount = () => ({ email: `forms-${++account}@x.iam.gserviceaccount.com`, key: `"${pem.replace(/\n/g, "\\n")}"` });
const TOKEN: [number, object] = [200, { access_token: "t0ken", expires_in: 3599 }];

test("One Forms signs in to Google as its own account, once", async () => {
  const who = newAccount();
  const { asked, fetcher } = server(TOKEN, [200, { properties: { title: "Partners" }, sheets: [{ properties: { sheetId: 0, title: "Hack" } }] }], [200, {}], [200, {}]);
  const google = sheetsClient(who, { fetcher });
  const { name, tab } = await google.start("sheet-id", "Hack", [{ id: "name", label: "=Name" }]);
  assert.equal(name, "Partners");

  const form = new URLSearchParams(String(asked[0].init.body));
  const [head, claims, signature] = form.get("assertion")!.split(".");
  assert.ok(verify("RSA-SHA256", Buffer.from(`${head}.${claims}`), publicKey, Buffer.from(signature, "base64url")));
  const { iat, exp, ...rest } = JSON.parse(Buffer.from(claims, "base64url").toString());
  assert.deepEqual(rest, { iss: who.email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token" });
  assert.equal(exp - iat, 3600);

  await google.add({ id: "sheet-id", tab, columns: ["name"], fresh: [{ id: "age", label: "Age" }], rows: [{ at: new Date(), community: "Club", answers: [] }], uploads: "" });
  assert.equal(asked.filter(({ url }) => url.includes("oauth2")).length, 1);
  assert.equal(new Headers(asked[3].init.headers).get("authorization"), "Bearer t0ken");
  const [made, added] = asked.slice(2).map(({ init }) => JSON.parse(String(init.body)));
  assert.deepEqual([made.requests[0].addSheet.properties.title, made.requests[0].addSheet.properties.sheetId], ["Hack (2)", tab]);
  assert.deepEqual(made.requests[1].updateCells.rows[0].values.map((v: { userEnteredValue: object }) => v.userEnteredValue), [{ stringValue: "Submitted at (UTC)" }, { stringValue: "Came from" }, { stringValue: "=Name" }]);
  // The new question's column goes after ours, and moves people's own columns to the right.
  assert.deepEqual(added.requests[0].insertDimension.range, { sheetId: tab, dimension: "COLUMNS", startIndex: 3, endIndex: 4 });
  assert.equal(added.requests[1].updateCells.start.columnIndex, 3);
  assert.equal(added.requests[2].appendCells.rows[0].values.length, 4);
});

test("what Google refuses is said in simple words, and only a busy Google is asked again", async () => {
  const add = async (...answers: Parameters<typeof server>) => {
    const { asked, fetcher } = server(TOKEN, ...answers);
    const who = newAccount();
    const problem = await sheetsClient(who, { fetcher, waits: [0, 0] })
      .add({ id: "s", tab: 1, columns: [], fresh: [], rows: [], uploads: "" })
      .then(() => "", (error: Error) => error.message.replace(who.email, "us"));
    return { problem, tries: asked.length - 1 };
  };
  const error = (code: number, status: string, message: string): [number, object] => [code, { error: { code, status, message } }];
  assert.deepEqual(await add([429, {}], [503, {}], [200, {}]), { problem: "", tries: 3 });
  assert.match((await add(error(403, "PERMISSION_DENIED", "The caller does not have permission"))).problem, /Share it with us as an Editor/);
  assert.match((await add(error(403, "PERMISSION_DENIED", "Google Sheets API has not been used in project 1 before or it is disabled."))).problem, /can't reach Google Sheets/);
  assert.match((await add(error(404, "NOT_FOUND", "Requested entity was not found."))).problem, /doesn't exist/);
  assert.match((await add(error(400, "INVALID_ARGUMENT", "Invalid requests[0].appendCells: No grid with id: 1"))).problem, /was deleted/);
  assert.match((await add(error(400, "FAILED_PRECONDITION", "This operation is not supported for this document"))).problem, /Excel/);
  // The rows may be there already, so the next round decides.
  const lost = await add([0], [200, {}]);
  assert.deepEqual([lost.tries, /didn't answer/.test(lost.problem)], [1, true]);
  assert.equal((await add([500, {}], [200, {}])).tries, 1);
});
