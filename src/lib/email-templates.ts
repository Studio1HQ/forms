import { artHue, BANNER, designOf, NIGHT, type Design } from "./design";
import { confirmationOf, type FormDoc } from "./form";
import { blocksOf, plainBlocks, styledRuns, type Block } from "./links";
import { ROLE_NAMES, type Role } from "./roles";
import { siteUrl } from "./site";

/** "kind" labels the email in Resend and in the logs. */
export type Email = { kind: string; subject: string; html: string; text: string; headers?: Record<string, string> };

/** A paragraph, a text with the structure, styles and links its writer gave it, a button, words somebody else wrote, or a list of names and values. */
type Part = string | { styled: string } | { button: string; url: string } | { quote: string } | { facts: [string, string][] };
type Letter = {
  kind: string;
  subject: string;
  title: string;
  parts: Part[];
  /** Why they got it. */
  why: string;
  /** Where they can say they don't want more of these, and what the link says. */
  stop?: { url: string; words: string };
  /** The colouring of One Forms' own header, from ARTS in lib/design.ts. */
  art?: "glow" | "dusk" | "tide" | "grove";
  /** The look of the form it is about. Its banner, if it has one, takes the place of our header. */
  about?: Design;
  /** Dresses the whole email like this form, for the people who answer it. "own" says its owner chose the words. */
  form?: { design: Design; branded: boolean; own?: boolean };
};

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = (text: string) => escape(text).replace(/\r?\n/g, "<br>");
/** Names and titles go in subjects, which are one line. */
const oneLine = (text: string, most = 120) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > most ? `${flat.slice(0, most - 1).trimEnd()}…` : flat;
};

/** Inboxes can't load pictures from someone's own computer, so while developing they come from the live site. */
const files = siteUrl.startsWith("https://") ? siteUrl : "https://forms.studio1hq.com";
const WIDTH = 560;

// The site's own colours, from globals.css. Email apps don't know its fonts, so these are the closest most devices have.
const LIGHT = { page: "#f1f1f2", card: "#ffffff", ink: NIGHT, dim: "#606060", hair: "#e8e8e8", raised: "#f5f5f6" };
const DARK = { page: NIGHT, card: "#24231f", ink: "#ffffff", dim: "#aaa8a3", hair: "#3b3935", raised: "#302f2b" };
type Colors = typeof LIGHT;
const FONT = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif";

/** The words of a form's owner, with their styles and links. */
const styled = (text: string, c: Colors) =>
  styledRuns(text)
    .map((run) => {
      let shown = lines(run.text);
      if (run.code) shown = `<code style="font-family:ui-monospace,Menlo,Consolas,monospace">${shown}</code>`;
      if (run.italic) shown = `<em>${shown}</em>`;
      if (run.bold) shown = `<strong style="font-weight:600">${shown}</strong>`;
      if (run.underline && !run.href) shown = `<u>${shown}</u>`;
      return run.href ? `<a href="${escape(run.href)}" style="color:${c.ink};text-decoration:underline">${shown}</a>` : shown;
    })
    .join("");

function blockHtml(block: Block, c: Colors) {
  if (block.kind === "heading") return `<h2 style="margin:24px 0 8px;font-size:18px;line-height:1.3;font-weight:600;letter-spacing:-0.015em">${styled(block.text, c)}</h2>`;
  if (block.kind === "text") return `<p style="margin:0 0 16px">${styled(block.text, c)}</p>`;
  const [tag, start] = block.start === undefined ? ["ul", ""] : ["ol", ` start="${block.start}"`];
  return `<${tag}${start} style="margin:0 0 16px;padding:0 0 0 24px">${block.items.map((item) => `<li style="margin:0 0 6px">${styled(item, c)}</li>`).join("")}</${tag}>`;
}

function html(part: Part, c: Colors) {
  if (typeof part === "string") return `<p style="margin:0 0 16px">${lines(part)}</p>`;
  if ("styled" in part) return blocksOf(part.styled).map((block) => blockHtml(block, c)).join("\n");
  if ("quote" in part) return `<p style="margin:0 0 16px;padding:14px 18px;border-radius:14px;background:${c.raised}">${lines(part.quote)}</p>`;
  if ("facts" in part) {
    const rows = part.facts.map(
      ([name, value]) =>
        `<tr><td valign="top" style="padding:10px 16px 10px 0;border-top:1px solid ${c.hair};color:${c.dim};white-space:nowrap">${escape(name)}</td><td valign="top" width="100%" style="padding:10px 0;border-top:1px solid ${c.hair};font-weight:500">${lines(value)}</td></tr>`,
    );
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;font-size:15px;line-height:1.45;border-bottom:1px solid ${c.hair}">${rows.join("")}</table>`;
  }
  // The colour is on the cell as well, for Outlook, which ignores it on links.
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px"><tr><td bgcolor="${c.ink}" style="border-radius:999px;background:${c.ink}"><a href="${escape(part.url)}" style="display:inline-block;padding:13px 26px;border-radius:999px;color:${c.card};font-size:15px;font-weight:600;line-height:20px;text-decoration:none">${escape(part.button)}</a></td></tr></table>`;
}

function plain(part: Part) {
  if (typeof part === "string") return part;
  // A link's address follows its words, since there is nothing to press here.
  if ("styled" in part) return plainBlocks(part.styled, (text) => styledRuns(text).map((run, i, all) => (run.named && all[i + 1]?.href !== run.href ? `${run.text} (${run.href})` : run.text)).join(""));
  if ("quote" in part) return part.quote.replace(/^/gm, "> ");
  if ("facts" in part) return part.facts.map(([name, value]) => `${name}: ${value}`).join("\n");
  return `${part.button}: ${part.url}`;
}

const picture = (src: string, alt: string, height: number, style = "") =>
  `<tr><td bgcolor="#2b2827" style="border-radius:24px 24px 0 0;background:#2b2827;font-size:0;line-height:0"><img src="${src}" alt="${alt}" width="${WIDTH}"${height ? ` height="${height}"` : ""} style="display:block;width:100%;max-width:${WIDTH}px;height:auto;border:0;border-radius:24px 24px 0 0;${FONT};font-size:22px;font-weight:600;line-height:${height || 60}px;color:#f4f1ea;text-align:center${style}"></td></tr>`;

/**
 * One Forms' logo on its glow, or the banner of the form. Forms without one get the logo, unless their plan leaves it out
 * or the words are their owner's: those must not look like they come from us.
 */
function header({ art = "glow", about, form }: Letter) {
  const { banner = "", bannerHeight = BANNER.percent, bannerX = 50, bannerY = 50 } = form?.design ?? about ?? {};
  if (artHue(banner) !== undefined) return picture(`${files}/email/${banner}.jpg`, "", 140);
  // Where an email app can't crop, the whole picture shows.
  if (banner) return picture(`${files}/api/banners/${banner}`, "", 0, `;aspect-ratio:${100 / bannerHeight};object-fit:cover;object-position:${bannerX}% ${bannerY}%`);
  return form && (!form.branded || form.own) ? "" : picture(`${files}/email/${art}-logo.jpg`, "One Forms", 140);
}

/** Everything that comes from people is escaped here, so a form's title or someone's name can't add markup. */
function write(letter: Letter): Email {
  const { kind, subject, title, parts, why, stop, form } = letter;
  const theme = form?.design.theme ?? "light";
  const c = theme === "dark" ? DARK : LIGHT;
  const top = header(letter);
  const line = oneLine(subject, 200);
  const branded = form?.branded ?? true;
  const by = form ? "Made with One Forms" : "One Forms, by Studio1";
  return {
    kind,
    subject: line,
    html: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="${theme}"><meta name="supported-color-schemes" content="${theme}"><title>${escape(line)}</title></head>
<body style="margin:0;padding:0;background:${c.page}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${c.page}" style="background:${c.page}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${WIDTH}px">
${top}
<tr><td bgcolor="${c.card}" style="padding:36px 32px 32px;border-radius:${top ? "0 0 24px 24px" : "24px"};background:${c.card};${FONT};font-size:16px;line-height:1.55;color:${c.ink};word-break:break-word">
<h1 style="margin:0 0 16px;font-size:28px;line-height:1.15;font-weight:600;letter-spacing:-0.03em">${escape(title)}</h1>
${parts.map((part) => html(part, c)).join("\n")}
</td></tr>
<tr><td align="center" style="padding:20px 20px 0;${FONT};font-size:13px;line-height:1.5;color:${c.dim}">${lines(why)}${stop ? ` <a href="${escape(stop.url)}" style="color:${c.dim};text-decoration:underline">${escape(stop.words)}</a>` : ""}${branded ? `<br><br><a href="${files}" style="color:${c.dim};font-weight:500;text-decoration:none">${by}</a>` : ""}</td></tr>
</table>
</td></tr></table>
</body>
</html>`,
    text: [title, ...parts.map(plain), `--\n${why}${stop ? `\n${stop.words}: ${stop.url}` : ""}${branded ? `\n${by}: ${files}` : ""}`].join("\n\n"),
  };
}

const NOT_YOU = "If this wasn't you, you can ignore this email.";

// To people who answer forms.

type Confirmation = { form: string; subject?: string; title: string; message: string; own?: boolean; link?: { label: string; url: string }; design?: Design; branded: boolean };

/**
 * Never repeats the answers: anyone can type any address into a form, and shouldn't be able to choose what we send there.
 * Always says first that a form was answered, so an owner's words can't pass for an email about someone's account.
 */
export const confirmation = ({ form, subject = `We have your response: ${form}`, title, message, own, link, design, branded }: Confirmation) =>
  write({
    kind: "confirmation",
    subject,
    title,
    parts: [`Your response to “${form}” was received.`, ...(message ? [{ styled: message }] : []), ...(link ? [{ button: link.label, url: link.url }] : [])],
    why: `You're getting this because this address was entered on the form “${oneLine(form)}”. If it wasn't you, you can ignore this email. Replies don't reach the people behind the form.`,
    form: { design: designOf({ design }), branded, own },
  });

/** Email apps show their own "Unsubscribe" button for emails with these. */
const unsubscribe = (url: string) => ({ "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });

/**
 * An invite to answer a form. It has no words of the sender's own besides their name and the form's title, and says who they are,
 * so it is no use for posing as someone else. "token" is how One Forms knows who asks for no more invites.
 */
export const formInvite = ({ form, design, by, from, branded, url, origin, token }: { form: string; design?: Design; by: string; from: string; branded: boolean; url: string; origin: string; token: string }): Email => ({
  ...write({
    kind: "form-invite",
    subject: `${oneLine(by, 60)} invited you to fill in “${oneLine(form, 100)}”`,
    title: "You're invited to fill in a form",
    parts: [`${oneLine(by, 60)} (${from}) sent you “${form}”.`, { button: "Open the form", url }],
    why: `You're getting this because ${oneLine(by, 60)} entered your address. If you don't know them, you can ignore this email.`,
    stop: { url: `${origin}/stop-invites/${token}`, words: "Stop these invites" },
    form: { design: designOf({ design }), branded },
  }),
  headers: unsubscribe(`${origin}/api/stop-invites/${token}`),
});

/**
 * A message from the people behind a form to those who answered it. They choose its words, so it starts by saying who sent it
 * and which form it is about, and never has our logo on it: it can't pass for an email about someone's account.
 * "token" is how One Forms knows who asks for no more messages.
 */
export const blast = ({ form, subject, message, by, from, design, branded, origin, token }: { form: string; subject: string; message: string; by: string; from: string; design?: Design; branded: boolean; origin: string; token: string }): Email => ({
  ...write({
    kind: "blast",
    subject,
    title: subject,
    parts: [`${oneLine(by, 60)} (${from}) sent this to people who answered “${form}”.`, { styled: message }],
    why: `You're getting this because this address was entered on the form “${oneLine(form)}”. Replies go to ${from}.`,
    stop: { url: `${origin}/stop-messages/${token}`, words: "Stop these messages" },
    form: { design: designOf({ design }), branded, own: true },
  }),
  headers: unsubscribe(`${origin}/api/stop-messages/${token}`),
});

/** Who a form's emails are from. Only our own, such as those about passwords, are from "One Forms". */
export const formSender = (doc: FormDoc, plan: { unbranded: boolean }) => (plan.unbranded ? doc.title : `${oneLine(doc.title, 45)} via One Forms`);

/** The confirmation of a form, as its owner's plan allows it. */
export const confirmationFor = (doc: FormDoc, plan: { unbranded: boolean; doneLink: boolean }) =>
  confirmation({ form: doc.title, ...confirmationOf(doc), link: plan.doneLink ? doc.doneLink : undefined, design: doc.design, branded: !plan.unbranded });

// To people who make forms.

export const newResponse = ({ form, design, from, url, most }: { form: string; design?: Design; from: string; url: string; most: number }) =>
  write({
    kind: "new-response",
    art: "tide",
    about: designOf({ design }),
    subject: `New response: ${form}`,
    title: "You have a new response",
    parts: [{ facts: [["Form", form], ["From", from ? oneLine(from, 80) : "No name or email given"]] }, { button: "See responses", url }],
    why: `You turned on these emails in the form's settings, and can turn them off there. A form sends at most ${most} a day.`,
  });

export const viewerAdded = ({ form, design, by, url }: { form: string; design?: Design; by: string; url: string }) =>
  write({
    kind: "viewer-added",
    art: "dusk",
    about: designOf({ design }),
    subject: `${oneLine(by, 60)} shared “${form}” with you`,
    title: "You can see a form's responses",
    parts: [`${by} added you as a viewer of “${form}”. You can read and export its responses.`, { button: "See responses", url }],
    why: "You're getting this because you have a One Forms account.",
  });

type Org = { org: string; by: string; role: Role; url: string };
const orgFacts = (org: string, role: Role, how: string, by: string): [string, string][] => [["Organization", org], ["Your role", ROLE_NAMES[role]], [how, by]];

export const orgInvite = ({ org, by, role, url, email }: Org & { email: string }) =>
  write({
    kind: "org-invite",
    art: "dusk",
    subject: `${oneLine(by, 60)} invited you to ${org} on One Forms`,
    title: `Join ${org}`,
    parts: [`${by} invited you to work on forms together.`, { facts: orgFacts(org, role, "Invited by", by) }, `Use this email address, ${email}, for your account. You join as soon as you log in.`, { button: "Accept invite", url }],
    why: `${by} entered your address. If you don't know them, you can ignore this email.`,
  });

export const orgAdded = ({ org, by, role, url }: Org) =>
  write({
    kind: "org-added",
    art: "dusk",
    subject: `${oneLine(by, 60)} added you to ${org} on One Forms`,
    title: `You're in ${org}`,
    parts: ["You can open its forms from your dashboard.", { facts: orgFacts(org, role, "Added by", by) }, { button: "Open organization", url }],
    why: "You're getting this because you have a One Forms account. You can leave the organization on its page.",
  });

// About someone's account.

export const welcome = ({ name, url }: { name: string; url: string }) =>
  write({
    kind: "welcome",
    subject: "Welcome to One Forms",
    title: `Welcome, ${oneLine(name, 60)}`,
    parts: ["Your account is ready. Describe the form you need, pick a template that fits, and publish it.", { button: "Make a form", url }],
    why: "You're getting this because you created a One Forms account.",
  });

export const confirmEmail = ({ name, url }: { name: string; url: string }) =>
  write({
    kind: "confirm-email",
    subject: "Confirm your email for One Forms",
    title: `Welcome, ${oneLine(name, 60)}`,
    parts: ["Confirm that this address is yours. The link works for a day.", { button: "Confirm email", url }],
    why: `Someone created a One Forms account with this address. ${NOT_YOU}`,
  });

export const resetPassword = ({ url }: { url: string }) =>
  write({
    kind: "reset-password",
    art: "grove",
    subject: "Reset your One Forms password",
    title: "Choose a new password",
    parts: ["The link works once, for an hour. You'll be logged out everywhere.", { button: "Choose a password", url }],
    why: `Someone asked to reset the password of the account with this address. ${NOT_YOU} Your password stays the same.`,
  });

export const passwordChanged = ({ url }: { url: string }) =>
  write({
    kind: "password-changed",
    art: "grove",
    subject: "Your One Forms password was changed",
    title: "Your password was changed",
    parts: ["Your other devices were logged out.", "If this wasn't you, reset your password now, and reply to this email so we can help.", { button: "Reset password", url }],
    why: "We always tell you when your password changes.",
  });

// Between customers and Studio1.

export const accessReceived = () =>
  write({
    kind: "access-received",
    subject: "We have your request for One Forms",
    title: "Thanks for your interest",
    parts: ["One Forms is open to a small group for now. We read every request, and will write to you here."],
    why: `You're getting this because this address was entered on our request form. ${NOT_YOU}`,
  });

export const accessAsked = ({ facts, purpose, url }: { facts: [string, string][]; purpose: string; url: string }) =>
  write({
    kind: "access-asked",
    subject: `One Forms access request: ${facts[0][1]}`,
    title: "Someone asked for access",
    parts: [{ facts: facts.filter(([, value]) => value) }, ...(purpose ? [{ quote: purpose }] : []), { button: "See requests", url }],
    why: "Sent to the Studio1 team.",
  });

export const requestAsked = ({ kind, details, facts, url }: { kind: string; details: string; facts: [string, string][]; url: string }) =>
  write({
    kind: "request-asked",
    subject: `One Forms request: ${kind} (${facts[0][1]})`,
    title: kind,
    parts: [{ facts }, { quote: details }, { button: "Answer", url }],
    why: "Sent to the Studio1 team. Replying to this email writes to the customer.",
  });

export const requestUpdated = ({ kind, status, reply, url }: { kind: string; status: string; reply: string; url: string }) =>
  write({
    kind: "request-updated",
    subject: `Your request: ${kind}`,
    title: reply ? "Studio1 replied to your request" : `Your request is now “${status}”`,
    parts: [...(reply ? [{ quote: reply }] : []), { facts: [["Request", kind], ["Status", status]] }, { button: "See your requests", url }],
    why: "You're getting this because you sent Studio1 a request on One Forms.",
  });
