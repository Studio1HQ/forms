import assert from "node:assert/strict";
import { test } from "node:test";
import { stakesOf, stepUp, tierFor } from "./ai-models";
import { buttonStyle, embedCode, inkOn } from "./embed-code";
import { bannerKey, bannerPrompt, coverPicture, designOf, needsCover, type Design } from "./design";
import { cleanLink, formDocSchema, givenGithub, keepExtras, parseProfile, profileUrl, newField, normalizeDoc, offersAgain, parseGithubUser, parseRepo, publishProblems, MOST_UPLOADS, readCode, reposOf, starTargets, starVia, UPLOAD_BYTES, UPLOAD_DAYS, UPLOAD_SHARES, UPLOAD_STORE_MB, UPLOAD_UNSENT_MINUTES, validateAnswers, toSteps, visibleFields, withCodeQuestion, type Field, type FormDoc } from "./form";
import { BLANK, completion, matchTemplates, TEMPLATE_LIST } from "./template-list";
import { blocksOf, linkParts, plainBlocks, plainText, styledRuns, type Run } from "./links";
import { personOf, pictureOf } from "./responses";
import { addMonths, currentPlan, planDates, settled } from "./plans";
import { can, grantable, ROLES } from "./roles";
import { askedIn, fillIn } from "./questions";
import { TEMPLATES } from "./templates";
import { videoPlayer } from "./video";

const hackathonTemplate = TEMPLATES.hackathon.doc;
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

test("a GitHub username can be typed as a name, with an @, or as a link", () => {
  for (const typed of ["octocat", " @octocat ", "github.com/octocat", "https://github.com/octocat/", "https://www.github.com/octocat?tab=stars", "http://github.com/octocat/hello-world"]) {
    assert.equal(parseGithubUser(typed), "octocat", typed);
  }
  for (const bad of ["", "@", "https://", "github.com", "https://github.com/", "https://gitlab.com/octocat", "bad--name", "two words"]) assert.equal(parseGithubUser(bad), "", bad);

  const link = validateAnswers(hackathonTemplate, { ...complete, github: "https://github.com/Octocat/" });
  assert.deepEqual(link.errors, {});
  assert.equal(link.stored.find((a) => a.id === "github")?.value, "Octocat");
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

test("only the code is read from a link that was pasted into a sentence", () => {
  for (const given of ["GDG-DELHI", "gdg-delhi.", "GDG-DELHI,", "(GDG-DELHI)", '"gdg-delhi"', "GDG-DELHI!", "GDG-DELHI/", "GDG-DELHI?utm_source=whatsapp", "gdg_delhi", "GDG\u2013DELHI", "GDG-DELHI-", " gdg delhi\n", "GDG-DELHI\u2026"]) {
    assert.equal(readCode(given), "GDG-DELHI", given);
  }
  assert.equal(readCode("GDG-DELHI-2"), "GDG-DELHI-2");
  assert.equal(readCode("GDG-DELH"), "GDG-DELH");
  for (const none of ["", "  ", "!!!", "?", "-"]) assert.equal(readCode(none), "", none);
  const doc: FormDoc = { ...hackathonTemplate, fields: [newField("referral_code", "ref")] };
  assert.equal(validateAnswers(doc, { ref: "GDG-DELHI." }).stored[0].value, "GDG-DELHI");
  assert.ok(validateAnswers(doc, { ref: "!!!" }).errors.ref);
});

test("the code question is added in a sensible place and taken out again", () => {
  const f = (type: Field["type"], id: string) => newField(type, id);
  const order = (fields: Field[]) => withCodeQuestion({ ...hackathonTemplate, fields }, true).fields.map((field) => field.id);
  // At the end, before the tick boxes a form closes with.
  assert.deepEqual(order([f("short_text", "name"), f("consent", "rules"), f("consent", "news")]), ["name", "referral_code", "rules", "news"]);
  assert.deepEqual(order([]), ["referral_code"]);
  // A star check keeps its page to itself.
  assert.deepEqual(order([f("short_text", "name"), f("section", "last"), f("github_star", "star")]), ["name", "referral_code", "last", "star"]);
  assert.deepEqual(order([f("short_text", "name"), f("consent", "rules"), f("section", "last"), f("github_star", "star"), f("consent", "news")]), ["name", "referral_code", "rules", "last", "star", "news"]);
  assert.deepEqual(order([f("section", "only"), f("github_star", "star")]), ["only", "star", "referral_code"]);
  // An id that is taken isn't used twice.
  assert.deepEqual(order([f("short_text", "referral_code")]), ["referral_code", "referral_code_2"]);

  const once = withCodeQuestion(hackathonTemplate, true);
  assert.equal(once, hackathonTemplate, "a form that has the question stays as it is");
  const without = withCodeQuestion(hackathonTemplate, false);
  assert.equal(without.fields.length, hackathonTemplate.fields.length - 1);
  assert.ok(!without.fields.some((field) => field.type === "referral_code"));
  const back = withCodeQuestion(without, true).fields.find((field) => field.type === "referral_code")!;
  assert.deepEqual([back.required, back.label], [false, "Referral code"]);
});

test("publishing needs a repository for the star check", () => {
  assert.match(publishProblems(hackathonTemplate).join(), /repository/);
});

test("a star check asks for GitHub sign-in only when the question says so", () => {
  const star = { ...newField("github_star", "github"), repo: "a/b" };
  const saved = (fields: FormDoc["fields"]) => normalizeDoc({ ...hackathonTemplate, fields }).fields.map((f) => f.signIn);
  assert.deepEqual(saved([star, { ...star, id: "off", signIn: false }]), [undefined, undefined]);
  assert.deepEqual(saved([{ ...star, signIn: true }, { ...newField("short_text", "name"), signIn: true }]), [true, undefined]);

  // The AI and agents send a question back without the setting. Only saying "false" turns it off.
  const doc = normalizeDoc({ ...hackathonTemplate, fields: [{ ...star, signIn: true }] });
  const changed = (signIn?: boolean) => normalizeDoc(keepExtras({ ...doc, fields: [{ ...star, label: "Your GitHub", signIn }] }, doc)).fields[0].signIn;
  assert.equal(changed(), true);
  assert.equal(changed(false), undefined);
});

test("scales, ratings, grids and times only accept what the form offers", () => {
  const fields = [
    { ...newField("scale", "s"), min: 0, max: 10 },
    newField("rating", "r"),
    { ...newField("grid_radio", "g"), rows: ["Mon", "Tue"], options: ["AM", "PM"] },
    { ...newField("grid_checkbox", "h"), rows: ["Mon"], options: ["AM", "PM"] },
    newField("time", "t"),
  ];
  const doc = normalizeDoc({ ...hackathonTemplate, fields });
  const good = { s: "0", r: "5", g: ["Mon: AM", "Tue: PM"], h: ["Mon: AM", "Mon: PM"], t: "09:30" };
  assert.deepEqual(validateAnswers(doc, good).errors, {});
  for (const [id, bad] of Object.entries({ s: "11", r: "6", g: ["Mon: AM", "Mon: PM"], h: ["Sun: AM"], t: "25:00" })) {
    assert.deepEqual(Object.keys(validateAnswers(doc, { ...good, [id]: bad }).errors), [id]);
  }
  assert.ok(validateAnswers(doc, { ...good, g: ["Mon: AM"] }).errors.g);
});

test("text, images and videos are shown but never answered", () => {
  const media = "0b9f7c1e-1111-4222-8333-444455556666";
  const doc = normalizeDoc({ ...hackathonTemplate, fields: [{ ...newField("image", "pic"), media }, { ...newField("video", "clip"), media: "https://youtu.be/dQw4w9WgXcQ" }, { ...newField("text", "words"), required: true, label: "Read this" }] });
  assert.deepEqual(validateAnswers(doc, { pic: "x", words: "x" }), { errors: {}, stored: [] });
  assert.ok(publishProblems(doc).includes("Add at least one question."));
  // The AI and agents return forms without pictures.
  const bare = { ...doc, fields: doc.fields.map((f) => ({ ...f, media: undefined })) };
  assert.equal(keepExtras(bare, doc).fields[0].media, media);
});

test("only YouTube and Vimeo links become players", () => {
  assert.equal(videoPlayer("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(videoPlayer("vimeo.com/76979871"), "https://player.vimeo.com/video/76979871");
  for (const bad of ["", "javascript:alert(1)", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ"]) assert.equal(videoPlayer(bad), "", bad);
});

test("web addresses in text become links, and nothing else does", () => {
  const links = (text: string) => linkParts(text).filter((p) => p.href).map((p) => p.href);
  assert.deepEqual(linkParts("It's free: https://luma.com/9xqa1ewd. Come!"), [{ text: "It's free: " }, { text: "https://luma.com/9xqa1ewd", href: "https://luma.com/9xqa1ewd" }, { text: ". Come!" }]);
  assert.deepEqual(links("(see https://a.com/x_(y)) and www.b.com, http://c.com?q=1&r=2"), ["https://a.com/x_(y)", "https://www.b.com/", "http://c.com/?q=1&r=2"]);
  for (const text of ["", "No links here", "javascript:alert(1)", "me@www.example.com", "https://", 'data:text/html,<a href="x">']) assert.deepEqual(links(text), [], text);
  for (const text of ["a https://b.com c", "https://b.com", "x\n\ny www.z.com!"]) assert.equal(linkParts(text).map((p) => p.text).join(""), text);
});

test("a response is named after the person who sent it", () => {
  const a = (label: string, value: string, type: "short_text" | "email" | "github_star" = "short_text") => ({ id: label, label, type, value });
  assert.deepEqual(personOf([a("Company name", "Acme"), a("First name", "Mira"), a("Last name", "Sen"), a("Work email", "m@x.com", "email")]), { name: "Mira Sen", email: "m@x.com" });
  assert.equal(personOf([a("Team name", "Rockets"), a("What is your full name?", "Leo Park")]).name, "Leo Park");
  assert.deepEqual(personOf([a("Company name", "Acme"), a("GitHub", "octo", "github_star")]), { name: "octo", email: "" });
  assert.deepEqual(personOf([]), { name: "", email: "" });
});

test("the banner prompt says the size, and skips an empty idea", () => {
  const prompt = bannerPrompt("Buildathon", " Pixel trophies. ", "dark");
  assert.match(prompt, /1600 × 400/);
  assert.match(prompt, /What it shows: Pixel trophies\.\n/);
  assert.doesNotMatch(bannerPrompt("Buildathon", "  ", "light"), /What it shows/);
  assert.match(bannerPrompt("Buildathon", "", "dark", 40), /1600 × 640/);
});

test("a banner's height and position are saved, and kept until the banner is swapped", () => {
  const doc = normalizeDoc(TEMPLATES.rsvp.doc);
  const design = { theme: "dark" as const, banner: "glow", bannerHeight: 40, bannerX: 50, bannerY: 10 };
  const saved = normalizeDoc({ ...doc, design });
  assert.deepEqual(saved.design, design);
  assert.deepEqual(keepExtras(doc, saved).design, design);
  assert.deepEqual(keepExtras({ ...doc, design: { theme: "light", banner: "glow" } }, saved).design, { ...design, theme: "light" });
  assert.deepEqual(keepExtras({ ...doc, design: { theme: "dark", banner: "tide" } }, saved).design, { theme: "dark", banner: "tide" });
  assert.equal(keepExtras(doc, doc).design, undefined);
  assert.equal(formDocSchema.safeParse({ ...doc, design: { ...design, bannerHeight: 500 } }).success, false);
});

test("every template is saved exactly as it is written and can be published", () => {
  for (const { id } of TEMPLATE_LIST) {
    const { doc, suggestions } = TEMPLATES[id];
    assert.deepEqual(normalizeDoc(doc), { ...normalizeDoc(doc), ...doc }, id);
    assert.equal(suggestions.length, 3, id);
    const problems = publishProblems(doc).filter((problem) => !problem.startsWith("Choose the repository"));
    assert.deepEqual(problems, id === "blank" ? ["Add at least one question."] : [], id);
    assert.ok(toSteps(visibleFields(doc, {})).length > 0, id);
  }
  assert.equal(TEMPLATES.blank.doc.fields.length, 0);
});

test("a description finds the right template", () => {
  const cases: Record<string, string> = {
    hackathon: "Registration for a weekend hackathon with teams and a GitHub star check",
    event: "Sign-up for a one-day event. Collect name, email, company and dietary requirements",
    checkin: "sign in for our event",
    feedback: "A short feedback survey for people who attended our hackathon",
    job: "A job application for a software engineer. Collect contact details, experience and a portfolio link",
    interest: "interest form",
    volunteer: "volunteers for the hackathon",
    internship: "summer interns",
    bug: "Bug reports",
    newsletter: "newsletter sign up",
    meetup: "a meetup, ask for a resume and portfolio",
    leave: "leave application",
    admission: "school admission",
    order: "buy t-shirts",
    expense: "travel expenses claim",
    ithelp: "IT helpdesk",
    demo: "book a product demo",
    vendor: "vendor onboarding",
    patient: "patient intake",
    project: "hackathon project submission",
    hosting: "host an event",
    paper: "paper submissions",
  };
  for (const [id, text] of Object.entries(cases)) assert.equal(matchTemplates(text)[0]?.id, id, text);
});

test("matching works while typing and with spelling mistakes", () => {
  for (const text of ["ha", "hack", "hackathn", "hackahton regstration", "HACKATHON"]) assert.equal(matchTemplates(text)[0]?.id, "hackathon", text);
  for (const [text, id] of [["feedbak", "feedback"], ["jo", "job"], ["int", "interest"], ["college fest registration", "event"]]) assert.equal(matchTemplates(text)[0]?.id, id, text);
  for (const text of ["", "  ", "a form for my", "zzzz", "😀", "गूगल"]) assert.deepEqual(matchTemplates(text), [], text);
  assert.ok(matchTemplates("registration for an event").length <= 5);
});

test("every template can be found by its own name", () => {
  for (const { id, name } of TEMPLATE_LIST) assert.equal(matchTemplates(name)[0]?.id, id, name);
});

test("the box can finish a template's name", () => {
  const [best] = matchTemplates("hacka");
  assert.equal(completion("hacka", best), "thon registration");
  assert.equal(completion("my hacka", best), "");
  assert.equal(completion("hacka", undefined), "");
  assert.equal(BLANK.id, "blank");
});

test("questions someone mentions are written into the form, without repeating any", () => {
  const ids = (id: "blank" | "meetup" | "hackathon", text: string) => {
    const doc = fillIn(TEMPLATES[id].doc, text, newField);
    assert.deepEqual(normalizeDoc(doc).fields, doc.fields, text);
    return doc.fields.map((f) => f.id);
  };
  const names = (text: string) => askedIn(text).map((q) => q.name);
  assert.deepEqual(names("collect name, email, phone number and t-shirt size"), ["name", "email", "phone number", "T-shirt size"]);
  assert.deepEqual(names("feedback about our website and company"), []);
  assert.deepEqual(names("event with email but no phone number, without a resume"), ["email"]);
  assert.deepEqual(names("ask for team name and college name"), ["team name", "college"]);
  assert.deepEqual(names("collect their GitHub stars"), ["GitHub star check"]);
  assert.deepEqual(ids("blank", "name, email, city"), ["name", "email", "city"]);
  const meetup = ids("meetup", "meetup with email, phone and t shirt size");
  assert.equal(meetup.filter((id) => id === "email").length, 1);
  assert.equal(meetup.indexOf("phone"), meetup.indexOf("email") + 1);
  assert.equal(meetup.at(-1), "conduct");
  assert.equal(meetup.at(-2), "t_shirt_size");
  assert.deepEqual(ids("hackathon", "hackathon with github stars, referral codes and team name"), TEMPLATES.hackathon.doc.fields.map((f) => f.id));
});

test("a form takes the name it is given", () => {
  const title = (id: "blank" | "hackathon", text: string) => fillIn(TEMPLATES[id].doc, text, newField).title;
  assert.equal(title("hackathon", 'hackathon called "Code Sprint 2026" with phone number'), "Code Sprint 2026");
  assert.equal(title("hackathon", "hackathon named code sprint with teams"), "Code sprint");
  assert.equal(title("hackathon", "hackathon"), TEMPLATES.hackathon.doc.title);
  assert.equal(title("blank", "gym locker keys"), "Gym locker keys");
  for (const text of ["", "blank form", "untitled form", "collect name, email"]) assert.equal(title("blank", text), "Untitled form", text);
});

test("an AI edit goes to a model that fits the plan and the size of the change", () => {
  for (const tweak of ["Add a T-shirt size question", "Make the email optional", "Ask for dietary requirements", "Add a section for travel"]) {
    assert.equal(stakesOf(tweak, hackathonTemplate), "small", tweak);
  }
  for (const job of ["Translate the form to Hindi", "Show the team name only if they have a team", "Rewrite every question in a friendlier tone", "Reorganize it into three pages", `Add these questions: ${"name, ".repeat(50)}`]) {
    assert.equal(stakesOf(job, hackathonTemplate), "large", job);
  }
  // A form with nothing in it yet is being built, whatever the request says.
  assert.equal(stakesOf("Add a phone question", { ...hackathonTemplate, fields: [] }), "large");

  const tiers = (plan: string) => [tierFor(plan, "small"), tierFor(plan, "large")];
  assert.deepEqual(tiers("free"), ["balanced", "best"]);
  for (const plan of ["starter", "growth", "scale"]) assert.deepEqual(tiers(plan), ["quick", "best"], plan);
  assert.deepEqual([stepUp("quick"), stepUp("balanced"), stepUp("best")], ["balanced", "best", "best"]);
});

test("each role in an organization can do what the one below it can, and more", () => {
  const who = (action: Parameters<typeof can>[1]) => ROLES.filter((role) => can(role, action));
  assert.deepEqual(who("seeForms"), ["owner", "admin", "editor", "viewer"]);
  assert.deepEqual(who("editForms"), ["owner", "admin", "editor"]);
  assert.deepEqual(who("manageForms"), ["owner", "admin"]);
  assert.deepEqual(who("managePeople"), ["owner", "admin"]);
  assert.deepEqual(who("manageOrg"), ["owner"]);
  // Someone who isn't in the organization can do nothing in it.
  assert.equal(can(undefined, "seeForms"), false);

  // Only owners make owners. Editors and viewers give no roles at all.
  assert.deepEqual(grantable("owner"), ["owner", "admin", "editor", "viewer"]);
  assert.deepEqual(grantable("admin"), ["admin", "editor", "viewer"]);
  assert.deepEqual([grantable("editor"), grantable("viewer"), grantable(undefined)], [[], [], []]);
});

test("a paid plan ends, and its credits are made new each month", () => {
  const at = (text: string) => new Date(`${text}T00:00:00Z`);
  // The 31st becomes the last day of a shorter month, and a year is twelve months.
  assert.deepEqual(addMonths(at("2027-01-31"), 1), at("2027-02-28"));
  assert.deepEqual(addMonths(at("2026-12-26"), 1), at("2027-01-26"));

  // A month ends before its credits would be made new. A year gets new ones every month.
  assert.deepEqual(planDates("monthly", at("2026-12-26")), { planUntil: at("2027-01-26"), creditsResetAt: null });
  assert.deepEqual(planDates("yearly", at("2026-12-26")), { planUntil: at("2027-12-26"), creditsResetAt: at("2027-01-26") });

  const yearly = { plan: "starter", planUntil: at("2027-12-26"), creditsResetAt: at("2027-01-26") };
  assert.equal(settled(yearly, at("2027-01-25")), null);
  assert.deepEqual(settled(yearly, at("2027-01-26")), { credits: 175, creditsResetAt: at("2027-02-26") });
  // Nobody opened the account for three months: the credits are made new once, not three times over.
  assert.deepEqual(settled(yearly, at("2027-04-10")), { credits: 175, creditsResetAt: at("2027-04-26") });
  // The last month has no day after it.
  assert.deepEqual(settled({ ...yearly, creditsResetAt: at("2027-11-26") }, at("2027-11-27")), { credits: 175, creditsResetAt: null });

  // A plan that ran out stays for two days, then the account is on Free with no credits.
  const monthly = { plan: "growth", planUntil: at("2027-01-26"), creditsResetAt: null };
  assert.equal(settled(monthly, at("2027-01-27")), null);
  assert.deepEqual(settled(monthly, at("2027-01-28")), { plan: "free", planPeriod: null, planUntil: null, creditsResetAt: null, credits: 0 });
  assert.equal(currentPlan(monthly, at("2027-01-27")).id, "growth");
  assert.equal(currentPlan(monthly, at("2027-02-01")).id, "free");
  // Free accounts, and paid ones from before plans had an end, are left alone.
  assert.equal(settled({ plan: "free", planUntil: null, creditsResetAt: null }), null);
  assert.equal(settled({ plan: "scale", planUntil: null, creditsResetAt: null }), null);
});

test("a star check can ask for several repositories", () => {
  const star = { ...newField("github_star", "star"), label: "GitHub username", repo: "https://github.com/acme/one" };
  const doc = (fields: Parameters<typeof normalizeDoc>[0]["fields"]) => normalizeDoc({ title: "", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields });
  // Links become owner/name. A repository named twice, in any case, and anything that isn't one are dropped.
  const [saved] = doc([{ ...star, repos: ["acme/two", "github.com/Acme/ONE", "", "not a repository", "https://github.com/acme/two.git", "other/three"] }]).fields;
  assert.deepEqual(reposOf(saved), ["acme/one", "acme/two", "other/three"]);
  // At most five in all. One repository is stored the way it always was.
  assert.equal(reposOf(doc([{ ...star, repos: ["a/1", "a/2", "a/3", "a/4", "a/5", "a/6"] }]).fields[0]).length, 5);
  assert.equal("repos" in doc([star]).fields[0], false);
  assert.equal("repos" in doc([{ ...newField("short_text", "name"), label: "Name", repos: ["acme/two"] }]).fields[0], false);
  // An AI edit doesn't know about the other repositories, and keeps them.
  const edited = keepExtras(doc([{ ...star, label: "Your GitHub" }]), doc([{ ...star, repos: ["acme/two"] }]));
  assert.deepEqual(reposOf(normalizeDoc(edited).fields[0]), ["acme/one", "acme/two"]);
});

test("an upload question's answer is a picture's id, and the picture has an end", () => {
  const doc = normalizeDoc({ title: "", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [{ ...newField("upload", "shot"), label: "Screenshot", required: true, half: true }] });
  // Never beside another question.
  assert.equal(doc.fields[0].half, false);
  const id = "3f2b8c1e-5a4d-4e6f-9a7b-0c1d2e3f4a5b";
  assert.equal(validateAnswers(doc, {}).errors.shot, "Add a picture.");
  assert.equal(validateAnswers(doc, { shot: "C:\\photo.jpg" }).errors.shot, "Add the picture again.");
  const { errors, stored } = validateAnswers(doc, { shot: ` ${id} ` });
  assert.deepEqual([errors, stored], [{}, [{ id: "shot", label: "Screenshot", type: "upload", value: id }]]);

  const sent = new Date("2027-01-01T00:00:00Z");
  const days = (n: number) => new Date(sent.getTime() + n * 86_400_000);
  assert.deepEqual(pictureOf(stored[0], sent, days(UPLOAD_DAYS - 1)), { id, ends: days(UPLOAD_DAYS), gone: false });
  assert.deepEqual(pictureOf(stored[0], sent, days(UPLOAD_DAYS)), { id, ends: days(UPLOAD_DAYS), gone: true });
  // Only an upload's answer is a picture, whatever it looks like.
  assert.equal(pictureOf({ ...stored[0], type: "short_text" }, sent), null);
  assert.equal(pictureOf(undefined, sent), null);

  const many = Array.from({ length: 6 }, (_, i) => ({ ...newField("upload", `p${i}`), label: `Picture ${i + 1}` }));
  assert.ok(publishProblems({ ...doc, title: "Photos", fields: many }).includes("Use at most 5 file uploads per form."));
});

test("a star check's buttons can open the owner's own links", () => {
  assert.equal(cleanLink(" studio1.s.gy/busbar "), "https://studio1.s.gy/busbar");
  assert.equal(cleanLink("https://example.com/a?utm_source=x"), "https://example.com/a?utm_source=x");
  for (const bad of ["", "http://example.com/a", "javascript:alert(1)", "not a link", "https://user@example.com/"]) assert.equal(cleanLink(bad), "");

  const star = { ...newField("github_star", "star"), label: "GitHub username", repo: "acme/one" };
  const doc = (fields: Parameters<typeof normalizeDoc>[0]["fields"]) => normalizeDoc({ title: "", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields });
  // Without links, every button opens the repository on GitHub, and nothing more is stored.
  assert.equal("repoLinks" in doc([{ ...star, repos: ["acme/two"], repoLinks: ["", "javascript:alert(1)"] }]).fields[0], false);
  assert.deepEqual(starTargets(doc([{ ...star, repos: ["acme/two"] }]).fields[0]), [
    { repo: "acme/one", href: "https://github.com/acme/one", picture: "" },
    { repo: "acme/two", href: "https://github.com/acme/two", picture: "" },
  ]);
  // A link stays with its repository when a repeated or empty one before it is dropped.
  const [saved] = doc([{ ...star, repos: ["ACME/one", "", "acme/two", "acme/three"], repoLinks: ["s.gy/one", "s.gy/again", "s.gy/empty", "", "https://s.gy/three"] }]).fields;
  assert.deepEqual(starTargets(saved), [
    { repo: "acme/one", href: "https://s.gy/one", picture: "" },
    { repo: "acme/two", href: "https://github.com/acme/two", picture: "" },
    { repo: "acme/three", href: "https://s.gy/three", picture: "" },
  ]);
  // In the editor a box can be empty for a moment. The links below it keep their places.
  assert.deepEqual(starTargets({ repo: "acme/one", repos: ["", "acme/two"], repoLinks: ["", "", "s.gy/two"] }).map((t) => t.href), ["https://github.com/acme/one", "https://s.gy/two"]);
  // An AI edit keeps the links while the repositories stay, and drops them when the first one changes.
  const before = doc([{ ...star, repos: ["acme/two"], repoLinks: ["s.gy/one", "s.gy/two"] }]);
  assert.deepEqual(keepExtras(doc([{ ...star, label: "Your GitHub" }]), before).fields[0].repoLinks, ["https://s.gy/one", "https://s.gy/two"]);
  assert.equal(keepExtras(doc([{ ...star, repo: "other/repo" }]), before).fields[0].repoLinks, undefined);
});

test("a star button says where it goes unless that is the repository itself", () => {
  assert.equal(starVia("https://github.com/acme/one", "acme/one"), "");
  assert.equal(starVia("https://www.github.com/Acme/One/", "acme/one"), "");
  assert.equal(starVia("https://studio1.s.gy/busbar", "acme/one"), "studio1.s.gy");
  // Another page on GitHub isn't the repository.
  assert.equal(starVia("https://github.com/someone/fork", "acme/one"), "github.com/someone/fork");
  assert.equal(starVia("https://github.com/login/oauth/authorize?client_id=x", "acme/one"), "github.com/login/oauth/authorize");
  assert.equal(starVia("https://github.com.example.com/acme/one", "acme/one"), "github.com.example.com");
});

test("one network can't fill the space for pictures that were never sent", () => {
  // Such a picture is gone within the hour. The limits count in hours that follow each other, so a network can
  // send two hours' worth close together, and hold that many at once.
  assert.ok(UPLOAD_UNSENT_MINUTES <= 60);
  const store = UPLOAD_STORE_MB * 1_000_000;
  assert.ok(2 * MOST_UPLOADS.person * UPLOAD_BYTES < store * UPLOAD_SHARES.unsentForm);
  assert.ok(2 * MOST_UPLOADS.network * UPLOAD_BYTES < store * UPLOAD_SHARES.unsent);
  assert.ok(UPLOAD_SHARES.unsentForm < UPLOAD_SHARES.unsent && UPLOAD_SHARES.unsent < UPLOAD_SHARES.owner && UPLOAD_SHARES.owner < 1);
});

test("a profile question takes a username or a link, and stores the whole address", () => {
  // The username alone, with an @, or any link to the profile.
  for (const typed of ["asha_rao", "@asha_rao", "x.com/asha_rao", "https://x.com/asha_rao?s=20", "https://twitter.com/asha_rao/status/1", "https://mobile.twitter.com/asha_rao", " www.x.com/@asha_rao/ "]) {
    assert.equal(parseProfile("x", typed), "asha_rao", typed);
  }
  for (const typed of ["asha-rao-12ab", "linkedin.com/in/asha-rao-12ab", "https://www.linkedin.com/in/asha-rao-12ab/", "https://in.linkedin.com/in/asha-rao-12ab?utm_source=share"]) {
    assert.equal(parseProfile("linkedin", typed), "asha-rao-12ab", typed);
  }
  for (const typed of ["asha.rao", "@asha.rao", "instagram.com/asha.rao", "https://www.instagram.com/asha.rao/?hl=en"]) assert.equal(parseProfile("instagram", typed), "asha.rao", typed);
  assert.equal(parseProfile("github", "https://github.com/octocat/hello-world"), "octocat");
  // Another site's link, a page that isn't a profile, and names the site doesn't allow.
  for (const [site, typed] of [["x", "https://instagram.com/asha"], ["x", "asha rao"], ["x", "a_name_longer_than_fifteen"], ["linkedin", "https://www.linkedin.com/company/acme"], ["linkedin", "https://x.com/asha"], ["instagram", ".asha"], ["instagram", "asha..rao"], ["x", ""], ["x", "https://x.com/"]] as const) {
    assert.equal(parseProfile(site, typed), "", `${site}: ${typed}`);
  }
  assert.equal(profileUrl("linkedin", "asha-rao-12ab"), "https://www.linkedin.com/in/asha-rao-12ab");
  assert.equal(profileUrl("instagram", "@asha.rao"), "https://www.instagram.com/asha.rao");

  const doc = normalizeDoc({ title: "", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [{ ...newField("profile", "x"), label: "X profile", site: "x", half: true }, { ...newField("profile", "li"), label: "LinkedIn profile", required: true }, { ...newField("short_text", "name"), label: "Name", site: "x" }] });
  // LinkedIn when no site is given. Other questions have no site. A profile can sit beside another question.
  assert.deepEqual(doc.fields.map((f) => [f.site, f.half]), [["x", true], ["linkedin", false], [undefined, false]]);
  const { errors, stored } = validateAnswers(doc, { x: "https://twitter.com/asha_rao", li: " asha-rao-12ab ", name: "Asha" });
  assert.deepEqual([errors, stored.map((a) => a.value)], [{}, ["https://x.com/asha_rao", "https://www.linkedin.com/in/asha-rao-12ab", "Asha"]]);
  // The stored address is taken again as it is.
  assert.deepEqual(validateAnswers(doc, { x: "https://x.com/asha_rao", li: "https://www.linkedin.com/in/asha-rao-12ab", name: "Asha" }).errors, {});
  assert.deepEqual(validateAnswers(doc, { x: "https://example.com/asha", li: "", name: "Asha" }).errors, { x: "Enter your X username, or paste the link to your profile.", li: "This is required." });
  // An AI edit that doesn't name the site keeps it.
  const edited = keepExtras({ ...doc, fields: doc.fields.map((f) => ({ ...f, site: undefined })) }, doc);
  assert.equal(normalizeDoc(edited).fields[0].site, "x");
});

test("a star check uses the GitHub profile given before it", () => {
  const profile = { ...newField("profile", "gh"), label: "GitHub profile", site: "github" as const };
  const star = { ...newField("github_star", "star"), label: "GitHub username", repo: "acme/one", required: true };
  const made = (fields: Field[]) => ({ ...normalizeDoc({ title: "T", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [] }), fields });
  const starOf = (doc: FormDoc, answers: Record<string, unknown>) => validateAnswers(doc, answers).stored.find((a) => a.id === "star")?.value;
  const doc = made([profile, star]);
  assert.equal(starOf(doc, { gh: "octocat" }), "octocat");
  assert.equal(starOf(doc, { gh: "https://github.com/octocat?tab=stars" }), "octocat");
  // The profile wins over a username sent for the check itself, so the two can't differ.
  assert.equal(starOf(doc, { gh: "octocat", star: "someone-else" }), "octocat");
  // Left empty, or not a profile: the check asks for itself.
  assert.equal(starOf(doc, { gh: "", star: "typed" }), "typed");
  assert.equal(validateAnswers(doc, { gh: "" }).errors.star, "This is required.");
  assert.equal(givenGithub(doc, { gh: "not a name" }), null);
  // Only a GitHub profile, only one that comes first and is shown, and not when people sign in to GitHub.
  assert.equal(givenGithub(made([{ ...profile, site: "x" as const }, star]), { gh: "octocat" }), null);
  assert.equal(givenGithub(made([star, profile]), { gh: "octocat" }), null);
  assert.equal(givenGithub(made([{ ...profile, showIfField: "no", showIfValue: "Yes" }, star]), { gh: "octocat" }), null);
  assert.equal(givenGithub(made([profile, { ...star, signIn: true }]), { gh: "octocat" }), null);
});

test("a form's own text can have links, bold and italic", () => {
  const show = (runs: Run[]) => runs.map((r) => [r.bold && "b", r.italic && "i", r.href && `<${r.href}>`, r.text].filter(Boolean).join("|"));
  assert.deepEqual(show(styledRuns("Read **the rules** and *enjoy* it")), ["Read ", "b|the rules", " and ", "i|enjoy", " it"]);
  assert.deepEqual(show(styledRuns("Follow [Studio1](instagram.com/studio1_hq/) now.")), ["Follow ", "<https://instagram.com/studio1_hq/>|Studio1", " now."]);
  assert.deepEqual(show(styledRuns("**See [our *best* page](https://a.com/x_(y))**!")), ["b|See ", "b|<https://a.com/x_(y)>|our ", "b|i|<https://a.com/x_(y)>|best", "b|<https://a.com/x_(y)>| page", "!"]);
  assert.deepEqual(show(styledRuns("***both***")), ["b|i|both"]);
  assert.deepEqual(show(styledRuns("**https://a.com** or www.b.com.")), ["b|<https://a.com/>|https://a.com", " or ", "<https://www.b.com/>|www.b.com", "."]);
  // Ordinary text with stars and brackets in it stays as it was typed.
  for (const text of ["", "2 * 3 * 4", "Fields with * are required. Others aren't *", "a*b*c", "** not bold **", "[x] done (yes)", "*one\ntwo*", "[a](javascript:alert(1))", "[a]()", "[a](https://)", "5*, 4* and 3*", "https://a.com/*x*/y"])
    assert.equal(styledRuns(text).map((r) => r.text).join(""), text, text);
  assert.ok(!styledRuns("[a](javascript:alert(1)) [b](data:text/html,x)").some((r) => r.href));
  // A link can't pass for a site it doesn't open.
  assert.equal(plainText("[google.com](https://evil.example/login)"), "evil.example");
  assert.equal(plainText("[Log in at https://accounts.google.com](https://evil.example)"), "evil.example");
  // However the name is written: in pieces, half outside the link, with any ending, after an honest one, or with look-alikes.
  const evil = "(https://evil.example/login)";
  for (const text of [`[goo**gle**.com]${evil}`, `[*google*.com]${evil}`, `[google]${evil}[.com]${evil}`, `[bank.de]${evil}`, `[paypal.fr]${evil}`, `[evil.example or google.com]${evil}`, `[google。com]${evil}`, `[goo\u200bgle.com]${evil}`, `[gооgle.com]${evil}`]) {
    assert.equal(plainText(text), "evil.example", text);
  }
  assert.equal(plainText(`[google]${evil}.com and google.[com]${evil}`), "evil.example.com and google.evil.example");
  assert.equal(plainText("[g\u043e\u043egle.com](https://google.com)"), "google.com");
  // Honest ones, and names that only look like sites, stay as written.
  for (const [words, url] of [["google.com", "https://accounts.google.com/x"], ["www.google.com", "https://google.com"], ["münchen.de", "https://xn--mnchen-3ya.de/"], ["Google.com", "https://google.com"], ["Node.js", "https://nodejs.org"], ["Rules.pdf", "https://a.com/r"], ["e.g. this", "https://a.com"], ["v2.0", "https://a.com"]]) {
    assert.equal(plainText(`[${words}](${url})`), words, words);
  }
  assert.equal(plainText("[studio1hq.com](https://www.studio1hq.com/x) and [forms](https://a.com) and [Next.js](https://nextjs.org)"), "studio1hq.com and forms and Next.js");
  assert.equal(plainText("I agree to the **[rules](https://a.com)**"), "I agree to the rules");
  // Long and hostile text is read quickly.
  const began = Date.now();
  for (const text of ["*a".repeat(1500), "**a ".repeat(750), "[a](".repeat(750), "[".repeat(3000), "[a](" + "(".repeat(2900), "[a](" + "()".repeat(1450)]) styledRuns(text);
  assert.ok(Date.now() - began < 500, `${Date.now() - began} ms`);
});

test("a form's own text can have codes to copy", () => {
  assert.deepEqual(styledRuns("Use `STUDIO-1*00*` or **`B`** now"), [{ text: "Use " }, { text: "STUDIO-1*00*", code: true }, { text: " or " }, { text: "B", bold: true, code: true }, { text: " now" }]);
  assert.equal(plainText("Use `SAVE10`."), "Use SAVE10.");
  // An address in a code is only a code, and a code can't hide where a link goes.
  assert.deepEqual(styledRuns("`https://a.com`"), [{ text: "https://a.com", code: true }]);
  assert.equal(plainText("[`google.com`](https://evil.example)"), "evil.example");
  // Half written, or empty: as it was typed.
  for (const text of ["a ` b", "``", "` `", "`one\ntwo`", "` a `"]) assert.deepEqual(styledRuns(text), [{ text }], text);
});

test("a question's styles don't reach its answers' names", () => {
  const consent = { ...newField("consent", "ok"), label: "I agree to the [rules](https://a.com)", required: true };
  const doc = { ...normalizeDoc({ title: "T", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [] }), fields: [consent] };
  assert.equal(validateAnswers(doc, { ok: true }).stored[0].label, "I agree to the rules");
  // What people write is kept as they wrote it.
  const text = { ...newField("short_text", "t"), label: "Name" };
  assert.equal(validateAnswers({ ...doc, fields: [text] }, { t: "**me** [x](https://a.com)" }).stored[0].value, "**me** [x](https://a.com)");
});

test("each repository of a star check keeps its own picture", () => {
  const [one, two] = ["3913cfc6-7069-4167-8f00-3ca5720d9e08", "c72ee747-7872-43c9-9154-6efa5a9f81ec"];
  const star = { ...newField("github_star", "star"), label: "GitHub", repo: "acme/one", repos: ["acme/two"], repoPictures: [one, two] };
  const of = (field: Field) => normalizeDoc({ title: "T", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [field] });
  const saved = of(star);
  assert.deepEqual(starTargets(saved.fields[0]).map((t) => [t.repo, t.picture]), [["acme/one", one], ["acme/two", two]]);
  // Not a picture's id, or no picture at all: nothing is kept.
  assert.deepEqual(starTargets(of({ ...star, repoPictures: ["https://a.com/x.png", two] }).fields[0]).map((t) => t.picture), ["", two]);
  assert.equal("repoPictures" in of({ ...star, repoPictures: ["", ""] }).fields[0], false);
  // A repeated repository goes, and the pictures after it stay with theirs.
  assert.deepEqual(starTargets(of({ ...star, repos: ["acme/one", "acme/two"], repoPictures: [one, "", two] }).fields[0]).map((t) => t.picture), [one, two]);
  // The AI doesn't know about pictures. They follow their repositories when it moves or adds some.
  const { repoPictures, ...plain } = saved.fields[0];
  assert.equal(repoPictures?.length, 2);
  const moved = keepExtras({ ...saved, fields: [{ ...plain, repo: "acme/two", repos: ["acme/new", "acme/one"] }] }, saved).fields[0];
  assert.deepEqual(starTargets(moved).map((t) => t.picture), [two, "", one]);
});

test("a form's link shows its banner, or its owner's own picture", () => {
  const [banner, cover, other] = ["3913cfc6-7069-4167-8f00-3ca5720d9e08", "c72ee747-7872-43c9-9154-6efa5a9f81ec", "0f9f3f0c-1b7e-4c53-8a51-6a3f1b1c2d3e"];
  const plain: Design = { theme: "light", banner };
  assert.equal(coverPicture({ theme: "light", banner: "" }), null);
  // Until one is made, the banner itself.
  assert.deepEqual(coverPicture(plain), { url: `/api/banners/${banner}` });
  assert.deepEqual(coverPicture({ ...plain, banner: "glow" }), { url: "/email/glow.jpg" });
  const made = { ...plain, cover, coverOf: bannerKey(plain) };
  assert.deepEqual(coverPicture(made), { url: `/api/banners/${cover}`, width: 1200, height: 630 });
  assert.deepEqual([needsCover(plain), needsCover(made), needsCover({ ...made, bannerY: 10 }), needsCover({ ...made, theme: "dark" })], [true, false, true, false]);
  // One made from an earlier banner isn't shown.
  assert.deepEqual(coverPicture({ ...made, banner: other }), { url: `/api/banners/${other}` });
  // The owner's own stays whatever happens to the banner, also when the AI or an agent changes it.
  const own = { ...plain, cover, coverOf: "own" };
  assert.equal(needsCover(own), false);
  for (const design of [own, { ...own, banner: "" }, { ...own, banner: other }]) assert.deepEqual(coverPicture(designOf({ design })), { url: `/api/banners/${cover}` });
  const doc = (design: Design) => normalizeDoc({ title: "T", intro: "", note: "", submitLabel: "", successTitle: "", successMessage: "", fields: [], design });
  assert.equal(coverPicture(keepExtras(doc({ theme: "dark", banner: "tide" }), doc(own)).design!)?.url, `/api/banners/${cover}`);
  assert.equal(keepExtras(doc({ theme: "dark", banner: "tide" }), doc(made)).design!.cover, undefined);
  assert.equal(designOf({ design: { ...made, cover: "https://a.com/x.png" } }).cover, undefined);
});

test("code for other websites is safe and complete", () => {
  const options = { origin: "https://f.example", slug: "abc", label: 'Join "us" <b> & co', title: 'A "form"', ref: "CLUB" };
  const look = { fill: "solid", color: "#ffee00", corners: "soft" } as const;
  assert.equal(embedCode("popup", { ...options, ref: "", label: "Go" }), '<button type="button" data-one-form="abc">Go</button>\n<script src="https://f.example/embed.js" async></script>');
  assert.match(embedCode("popup", { ...options, look }), /^<button type="button" data-one-form="abc" data-ref="CLUB" style="[^"]*background:#ffee00;color:#000000;[^"]*">Join &quot;us&quot; &lt;b> &amp; co<\/button>\n<script /);
  assert.match(embedCode("link", { ...options, look: { ...look, fill: "outline" } }), /^<a href="https:\/\/f\.example\/f\/abc\?ref=CLUB" target="_blank" rel="noopener" style="[^"]*background:transparent;color:#ffee00;/);
  assert.match(embedCode("iframe", { ...options, height: 900 }), /^<iframe src="https:\/\/f\.example\/embed\/abc\?ref=CLUB" title="A &quot;form&quot;" [^>]*height:900px[^>]*><\/iframe>$/);
  // Only the two that need the script have it.
  assert.deepEqual((["popup", "link", "inline", "iframe"] as const).filter((kind) => embedCode(kind, options).includes("<script")), ["popup", "inline"]);
  assert.deepEqual([buttonStyle({ ...look, fill: "none" }), buttonStyle({ ...look, color: 'red" onclick="x' })], ["", ""]);
  assert.deepEqual(["#111111", "#ffffff", "#1f6fea", "#ff8800"].map(inkOn), ["#ffffff", "#000000", "#ffffff", "#000000"]);
});

test("people can answer again unless the owner turned that off, or the form checks a star", () => {
  const form = { ...TEMPLATES.event.doc };
  assert.equal(offersAgain(form), true);
  const once = normalizeDoc({ ...form, again: false });
  assert.equal(offersAgain(once), false);
  // An app that doesn't know the setting leaves it as it was.
  assert.equal(offersAgain(keepExtras(normalizeDoc(form), once)), false);
  assert.equal(offersAgain({ ...form, fields: [...form.fields, newField("github_star", "star")] }), false);
});

test("a longer text has paragraphs, lists and headings", () => {
  assert.deepEqual(blocksOf("One\ntwo\n\nThree\n## Bring\n- a\n\n- b\n3. c\n4) d\nEnd"), [
    { kind: "text", text: "One\ntwo" },
    { kind: "text", text: "Three" },
    { kind: "heading", text: "Bring" },
    { kind: "list", items: ["a", "b"] },
    { kind: "list", start: 3, items: ["c", "d"] },
    { kind: "text", text: "End" },
  ]);
  // These only look like it.
  for (const text of ["-5 degrees", "#hackathon", "2026. A good year", "*all* of it", "**Bold** start", "-", "1.", "10.30 is when we start"]) assert.deepEqual(blocksOf(text), [{ kind: "text", text }], text);
  assert.deepEqual(blocksOf(" \n\n"), []);
  assert.equal(plainBlocks("## Hi\n- **a**\n- [b](https://b.com)"), "Hi\n\n- a\n- b");
});
