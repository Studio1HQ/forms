import assert from "node:assert/strict";
import { test } from "node:test";
import { clip, deviceOf, isBot, placeName, referrerHost, sourceName } from "./sources";

test("referrerHost keeps the host of other sites only", () => {
  assert.equal(referrerHost("https://www.Example.com/some/page?x=1", "forms.studio1hq.com"), "example.com");
  assert.equal(referrerHost("https://t.co/abc", "forms.studio1hq.com"), "t.co");
  assert.equal(referrerHost("android-app://com.linkedin.android/", "forms.studio1hq.com"), "com.linkedin.android");
  assert.equal(referrerHost("https://forms.studio1hq.com/dashboard", "forms.studio1hq.com"), "");
  assert.equal(referrerHost("http://localhost:3000/forms/1", "localhost:3000"), "");
  assert.equal(referrerHost("", "forms.studio1hq.com"), "");
  assert.equal(referrerHost("not a url", "forms.studio1hq.com"), "");
  assert.equal(referrerHost("javascript:alert(1)", "forms.studio1hq.com"), "");
});

test("sourceName names known sites and leaves the rest", () => {
  assert.equal(sourceName(""), "Direct");
  assert.equal(sourceName("t.co"), "X (Twitter)");
  assert.equal(sourceName("x.com"), "X (Twitter)");
  assert.equal(sourceName("lu.ma"), "Luma");
  assert.equal(sourceName("mail.google.com"), "Gmail");
  assert.equal(sourceName("google.co.in"), "Google");
  assert.equal(sourceName("l.instagram.com"), "Instagram");
  assert.equal(sourceName("com.linkedin.android"), "LinkedIn");
  assert.equal(sourceName("techreferrals.in"), "techreferrals.in");
  // A host that only ends like a known one is not that site.
  assert.equal(sourceName("notx.com"), "notx.com");
  assert.equal(sourceName("example.com", true), "example.com (embedded)");
  assert.equal(sourceName("", true), "Embedded form");
});

test("deviceOf and isBot read the browser's name", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
  assert.equal(deviceOf(iphone), "mobile");
  assert.equal(deviceOf(mac), "desktop");
  assert.equal(deviceOf("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36"), "mobile");
  assert.equal(deviceOf("Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36"), "tablet");
  assert.equal(deviceOf("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15"), "tablet");
  assert.equal(isBot(mac), false);
  assert.equal(isBot(iphone), false);
  assert.equal(isBot(""), true);
  assert.equal(isBot("Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)"), true);
  assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"), true);
  assert.equal(isBot("WhatsApp/2.23.20.0 A"), false);
});

test("placeName shows the region at home and the country abroad", () => {
  assert.equal(placeName({ city: "Kolkata", region: "West Bengal", country: "IN" }, "IN"), "Kolkata, West Bengal");
  assert.equal(placeName({ city: "Kathmandu", region: "Bagmati Province", country: "NP" }, "IN"), "Kathmandu, Nepal");
  assert.equal(placeName({ city: "Singapore", region: "Singapore", country: "SG" }, "SG"), "Singapore");
  assert.equal(placeName({ city: "", region: "Bihar", country: "IN" }, "IN"), "Bihar");
  assert.equal(placeName({ city: "", region: "", country: "NP" }, "IN"), "Nepal");
  assert.equal(placeName({ city: "", region: "", country: "" }, "IN"), "");
});

test("clip tidies and shortens text from links", () => {
  assert.equal(clip("  tech   referrals \n"), "tech referrals");
  assert.equal(clip("x".repeat(200)).length, 80);
  assert.equal(clip(undefined), "");
  assert.equal(clip(42), "");
});
