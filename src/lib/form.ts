import { z } from "zod";
import { designOf, designSchema, hasOwnCover, isImageId, type Design } from "./design";
import { plainText, webUrl } from "./links";
import { videoPlayer } from "./video";

export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "radio",
  "checkboxes",
  "select",
  "scale",
  "rating",
  "grid_radio",
  "grid_checkbox",
  "date",
  "time",
  "email",
  "phone",
  "url",
  "profile",
  "number",
  "upload",
  "consent",
  "github_star",
  "referral_code",
  "section",
  "text",
  "image",
  "video",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_LABELS: Record<FieldType, string> = {
  short_text: "Short answer",
  long_text: "Paragraph",
  radio: "Multiple choice",
  checkboxes: "Checkboxes",
  select: "Dropdown",
  scale: "Linear scale",
  rating: "Rating",
  grid_radio: "Multiple choice grid",
  grid_checkbox: "Checkbox grid",
  date: "Date",
  time: "Time",
  email: "Email",
  phone: "Phone",
  url: "Link",
  profile: "Social profile",
  number: "Number",
  upload: "File upload",
  consent: "Agreement",
  github_star: "GitHub star check",
  referral_code: "Referral code",
  section: "Section",
  text: "Title and description",
  image: "Image",
  video: "Video",
};

export const hasOptions = (type: FieldType) => type === "select" || type === "radio" || type === "checkboxes";
export const isGrid = (type: FieldType) => type === "grid_radio" || type === "grid_checkbox";
/** Text, pictures and videos between the questions. */
export const isBlock = (type: FieldType) => type === "text" || type === "image" || type === "video";
export const isQuestion = (type: FieldType) => type !== "section" && !isBlock(type);
/** Too wide to share a row with another question. */
const FULL_WIDTH: FieldType[] = ["long_text", "upload", "github_star", "consent", "checkboxes", "scale", "rating", "grid_radio", "grid_checkbox"];
export const canBeHalf = (type: FieldType) => isQuestion(type) && !FULL_WIDTH.includes(type);

/** One choice in a grid. The answer to a grid is a list of these. */
export const gridKey = (row: string, column: string) => `${row}: ${column}`;

/**
 * The sites a profile question can ask for. People see the start of the address and type the rest, their username.
 * A link they paste is cut down to that. "id" says what a username on the site looks like.
 */
export const PROFILE_SITES = {
  linkedin: { name: "LinkedIn", prefix: "linkedin.com/in/", url: "https://www.linkedin.com/in/", hosts: ["linkedin.com"], id: /^[\p{L}\p{N}_%-]{3,100}$/u },
  x: { name: "X", prefix: "x.com/", url: "https://x.com/", hosts: ["x.com", "twitter.com"], id: /^[A-Za-z0-9_]{1,15}$/ },
  instagram: { name: "Instagram", prefix: "instagram.com/", url: "https://www.instagram.com/", hosts: ["instagram.com"], id: /^(?!\.)(?!.*\.\.)[A-Za-z0-9._]{1,30}(?<!\.)$/ },
  github: { name: "GitHub", prefix: "github.com/", url: "https://github.com/", hosts: ["github.com"], id: /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i },
} as const;
export type ProfileSite = keyof typeof PROFILE_SITES;
export const PROFILE_SITE_IDS = Object.keys(PROFILE_SITES) as [ProfileSite, ...ProfileSite[]];

/**
 * Flat, with "" meaning "not set". The AI's structured output uses this same shape, so generated and
 * hand-built forms are identical. The optional properties are missing on forms made before they existed.
 */
export const fieldSchema = z.object({
  id: z.string().max(60),
  type: z.enum(FIELD_TYPES),
  label: z.string().max(300),
  help: z.string().max(500),
  required: z.boolean(),
  half: z.boolean(),
  options: z.array(z.string().max(200)).max(100),
  repo: z.string().max(200),
  showIfField: z.string().max(60),
  showIfValue: z.string().max(200),
  /** Grids: the questions down the side. Their columns are in "options". */
  rows: z.array(z.string().max(200)).max(30).optional(),
  /** Linear scale: 0 or 1 up to 2 to 10. Rating: "max" is the number of stars. */
  min: z.number().optional(),
  max: z.number().optional(),
  minLabel: z.string().max(60).optional(),
  maxLabel: z.string().max(60).optional(),
  /** Image: the id of an uploaded picture. Video: its link. */
  media: z.string().max(500).optional(),
  /** GitHub star check: people sign in to GitHub, which proves the account is theirs. Without it they type a username. */
  signIn: z.boolean().optional(),
  /** GitHub star check: more repositories to star, after the one in "repo". Read them all with reposOf. */
  repos: z.array(z.string().max(200)).max(10).optional(),
  /**
   * GitHub star check: the owner's own link for a repository's "Star on GitHub" button, such as a short link that
   * counts clicks. In the order of "repo" and then "repos", with "" for the repository's own page. Read them with starTargets.
   */
  repoLinks: z.array(z.string().max(300)).max(10).optional(),
  /** GitHub star check: the id of an uploaded picture shown above each repository, in the same order, with "" for none. */
  repoPictures: z.array(z.string().max(60)).max(10).optional(),
  /** Social profile: which site it asks for. LinkedIn when missing. */
  site: z.enum(PROFILE_SITE_IDS).optional(),
  /** Multiple choice, checkboxes and dropdown: one more choice, last in the list, where people type what they mean. Missing when there is none. Read an answer to it with typedOther. */
  other: z.string().max(60).optional(),
  /** File upload: keeps the file exactly as it was sent, for as long as the response. Without it the file is a picture, made smaller and deleted after UPLOAD_DAYS. */
  original: z.boolean().optional(),
});

/** A picture someone uploads with their answer is deleted this many days after they send it. lib/uploads.ts does that. */
export const UPLOAD_DAYS = 40;
/** The browser shrinks a picture to 400 KB before sending it. This leaves room for one that comes out a little larger. */
export const UPLOAD_BYTES = 600_000;
/** The most picture upload questions in one form. */
export const MAX_UPLOADS = 5;
/** The most pictures a form takes in a day, one network sends to a form in an hour, and one network sends to all forms in an hour. */
export const MOST_UPLOADS = { form: 500, person: 30, network: 60 };
/** All pictures together take at most this much, unless UPLOADS_MAX_MB says otherwise. About a thousand pictures. */
export const UPLOAD_STORE_MB = 200;
/**
 * Everyone shares that space, so no one can take it all. The forms one person made get half of it. Pictures that no
 * response was sent with cost nothing to add, so they get less: two fifths for all of a person's forms, a fifth for one form.
 * They are deleted after an hour. The hourly limits (MOST_UPLOADS) count in hours that follow each other, so one network
 * can send two hours' worth in a few minutes, at the end of one and the start of the next. Even that stays below both.
 */
export const UPLOAD_SHARES = { owner: 1 / 2, unsent: 2 / 5, unsentForm: 1 / 5 };
export const UPLOAD_UNSENT_MINUTES = 60;
/** When the pictures sent with a response are deleted. */
export const uploadsEnd = (sentAt: Date) => new Date(sentAt.getTime() + UPLOAD_DAYS * 86_400_000);

/** The largest file an "original" upload question takes. */
export const FILE_BYTES = 4_000_000;
/**
 * Files stay as long as their response, so nothing makes room for new ones. They get at most half of the space for pictures,
 * and those of one person's forms a quarter of it, which is half of that person's own share. So pictures always have room left.
 * What was never sent is counted apart for files and for pictures, each up to UPLOAD_SHARES.
 */
export const FILE_SHARES = { all: 1 / 2, owner: 1 / 4 };
/** Files differ a lot in size, so an hour's limit counts their bytes: what one network sends to a form, and to all forms. MOST_UPLOADS counts them too. */
export const MOST_FILE_BYTES = { person: 16_000_000, network: 20_000_000 };

/** The most repositories one star check asks for. */
export const MAX_REPOS = 5;

export const MAX_FIELDS = 80;

export const formDocSchema = z.object({
  title: z.string().max(200),
  intro: z.string().max(3000),
  note: z.string().max(500),
  submitLabel: z.string().max(60),
  successTitle: z.string().max(200),
  successMessage: z.string().max(1000),
  fields: z.array(fieldSchema).max(MAX_FIELDS),
  /** Missing on forms that keep the standard look. Read it with designOf. */
  design: designSchema.optional(),
  /** The button after someone submits. Shown only when the owner's plan has it. */
  doneLink: z.object({ label: z.string().max(60), url: z.string().max(500) }).optional(),
  /** What is emailed when a response arrives. Missing until someone changes it. Read it with emailsOf. */
  emails: z
    .object({
      confirm: z.boolean(),
      notify: z.boolean(),
      /** The confirmation's own words. Without them it has the heading and message shown after submitting. Read them with confirmationOf. */
      subject: z.string().max(150).optional(),
      title: z.string().max(200).optional(),
      message: z.string().max(2000).optional(),
    })
    .optional(),
  /** When a published form stops taking responses by itself: at a time, as an ISO date, or after so many responses. Read it with closesOf and statusNow. */
  closes: z.object({ at: z.string().max(40).optional(), after: z.number().optional() }).optional(),
  /** False when people aren't offered to send another response afterwards. Read it with offersAgain. */
  again: z.boolean().optional(),
});

export type Field = z.infer<typeof fieldSchema>;
export type FormDoc = z.infer<typeof formDocSchema>;
export type AnswerValue = string | string[] | boolean;
export type Answers = Record<string, AnswerValue>;
export type StoredAnswer = {
  id: string;
  label: string;
  type: FieldType;
  value: AnswerValue;
  /** The name of a file that is kept as it was sent. The server adds it. Missing on pictures, which are deleted after UPLOAD_DAYS. */
  file?: string;
};

/** The most responses a form can be told to stop at. */
export const MOST_RESPONSES = 1_000_000;

/** From 1970 to 2099. Postgres can't read every year that JavaScript can, and one it can't would break each list the form is in. */
const isNear = (time: number) => time >= 0 && time < Date.UTC(2100, 0);

/** When a form stops by itself, without anything that isn't a date or a number. */
export function closesOf({ closes }: Pick<FormDoc, "closes">): { at?: string; after?: number } {
  const time = Date.parse(closes?.at ?? "");
  const after = Math.round(closes?.after ?? 0);
  return { ...(isNear(time) && { at: new Date(time).toISOString() }), ...(after >= 1 && { after: Math.min(after, MOST_RESPONSES) }) };
}

type Published = { status: "draft" | "live" | "closed"; responses: number; doc: Pick<FormDoc, "closes"> };

/** What has stopped a form by itself: its date, or the number of its responses. Null while neither has. */
export function endedBy({ doc, responses }: Pick<Published, "doc" | "responses">, now = new Date()): "date" | "limit" | null {
  const { at, after } = closesOf(doc);
  if (at && Date.parse(at) <= now.getTime()) return "date";
  return after && responses >= after ? "limit" : null;
}

/** Whether people can answer a form right now. Nothing runs on a timer, so a published form that has ended still says "live" in the database. */
export const statusNow = (form: Published, now = new Date()): Published["status"] => (form.status === "live" && endedBy(form, now) ? "closed" : form.status);

/** "confirm" goes to the person who answered, "notify" to the person who made the form. */
export const emailsOf = (doc: Pick<FormDoc, "emails">): NonNullable<FormDoc["emails"]> => doc.emails ?? { confirm: true, notify: false };
/** The words of the confirmation. "own" says the owner wrote some of them for this email. */
export function confirmationOf(doc: Pick<FormDoc, "title" | "successTitle" | "successMessage" | "emails">) {
  const { subject, title, message } = emailsOf(doc);
  return { subject: subject || `We have your response: ${doc.title}`, title: title || doc.successTitle, message: message || doc.successMessage, own: Boolean(subject || title || message) };
}
/** The most "notify" emails for one form in a day. */
export const MOST_NOTICES = 20;
/** The most "confirm" emails in a day, for one form and for all the forms of one person. Whoever made a form chooses their words. */
export const MOST_CONFIRMATIONS = { form: 1000, owner: 2000 };

/** Accepts "owner/name" or any github.com URL. Returns "" when it isn't a repository. */
export function parseRepo(input: string): string {
  const cleaned = input
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  const [owner, name] = cleaned.split("/");
  if (!owner || !name) return "";
  const repo = name.replace(/\.git$/, "");
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner) || !/^[\w.-]{1,100}$/.test(repo) || /^\.+$/.test(repo)) return "";
  return `${owner}/${repo}`;
}

/** Every repository a star check asks for, the first one first. */
export const reposOf = (field: { repo: string; repos?: string[] }) => [field.repo, ...(field.repos ?? [])].filter(Boolean);

/** The repositories after the first: as owner/name, each once, and no more than a star check can have. */
function moreRepos(field: { repo: string; repos?: string[] }) {
  const first = parseRepo(field.repo).toLowerCase();
  const seen = new Set([first]);
  const more = (field.repos ?? []).map(parseRepo).filter((repo) => repo && !seen.has(repo.toLowerCase()) && seen.add(repo.toLowerCase()));
  return more.slice(0, MAX_REPOS - 1);
}

/**
 * What someone typed for the extra choice of a question: "" when they chose it and typed nothing yet.
 * Null when the answer is one of the other choices, or none at all.
 */
export function typedOther({ options, other }: { options: string[]; other?: string }, value: string): string | null {
  if (!other || options.includes(value)) return null;
  if (value === other) return "";
  return value.startsWith(`${other}: `) ? value.slice(other.length + 2) : null;
}
/** The answer to the extra choice: its words, then what was typed. */
export const otherAnswer = (other: string, typed: string) => (typed ? `${other}: ${typed}` : other);

/** A link someone typed as an answer, with https:// in front if they left it out. "" when it isn't one, such as an email address or a number. */
export function answerLink(input: string): string {
  const text = input.trim();
  const full = /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  const address = webUrl(full);
  if (!address || /\s/.test(text)) return "";
  const { hostname, username } = new URL(address);
  return !username && /\.[a-z][a-z\d-]+$/i.test(hostname) ? full : "";
}

/** Codes are typed from posters and chat messages, so case and spaces don't matter. */
export const cleanCode = (value: string) => value.trim().toUpperCase().replace(/\s+/g, "-");
export const isReferralCode = (value: string) => /^[A-Z0-9](?:[A-Z0-9-]{1,22}[A-Z0-9])$/.test(value);
/**
 * The code in what a visitor gave: the end of a link, or what they typed. Links get pasted into sentences and chats, which
 * leaves a full stop, a bracket, a quote or a second "?utm_source=" behind the code, and phones turn a hyphen into a dash.
 * So only the first run of letters, numbers and hyphens is read. "" when there is none.
 */
export const readCode = (value: string) => cleanCode(value.replace(/[_\u2010-\u2015\u2212]/g, "-")).match(/[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?/)?.[0] ?? "";

export const isGithubUsername = (value: string) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(value);

/** Accepts a GitHub username, "@name", or a github.com link to the profile or to anything of theirs. Returns "" when it is neither. */
export function parseGithubUser(input: string): string {
  const name = input
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0];
  return isGithubUsername(name) ? name : "";
}

/** The site a profile question asks for. */
export const siteOf = (field: { site?: ProfileSite }): ProfileSite => field.site ?? "linkedin";

/**
 * The username in what someone typed for a profile question: the username itself, "@name", or a link to the
 * profile on that site. Returns "" for anything else, such as a link to another site or to a page that isn't a profile.
 */
export function parseProfile(site: ProfileSite, input: string): string {
  const { prefix, hosts, id } = PROFILE_SITES[site];
  let rest = input.trim();
  const link = rest.match(/^(?:https?:\/\/)?(?:[a-z0-9-]+\.)?([a-z0-9-]+\.[a-z]{2,})\/(.*)$/i);
  if (link) {
    // On LinkedIn a profile is under "in/". A company's page is not a profile.
    const under = prefix.slice(prefix.indexOf("/") + 1);
    if (!(hosts as readonly string[]).includes(link[1].toLowerCase()) || !link[2].toLowerCase().startsWith(under)) return "";
    rest = link[2].slice(under.length);
  }
  const name = rest.replace(/^@/, "").split(/[/?#]/)[0];
  return id.test(name) ? name : "";
}

/** The full address of a profile, which is what is stored and shown to the form's people. "" when there is no username in it. */
export function profileUrl(site: ProfileSite, input: string): string {
  const name = parseProfile(site, input);
  return name ? `${PROFILE_SITES[site].url}${name}` : "";
}

export function newField(type: FieldType, id: string): Field {
  return {
    id,
    type,
    label: type === "github_star" ? "GitHub username" : type === "referral_code" ? "Referral code" : "",
    help: "",
    required: isQuestion(type) && type !== "referral_code",
    half: false,
    options: hasOptions(type) ? ["Option 1", "Option 2"] : isGrid(type) ? ["Column 1", "Column 2"] : [],
    repo: "",
    showIfField: "",
    showIfValue: "",
    ...(isGrid(type) && { rows: ["Row 1", "Row 2"] }),
    ...(type === "scale" && { min: 1, max: 5 }),
    ...(type === "rating" && { max: 5 }),
  };
}

const between = (value: number | undefined, low: number, high: number, usual: number) =>
  Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value!))) : usual;

/** The numbers someone can choose on a scale or rating. */
export function scaleOf(field: Field) {
  const min = field.type === "rating" ? 1 : between(field.min, 0, 1, 1);
  const max = field.type === "rating" ? between(field.max, 3, 10, 5) : between(field.max, 2, 10, 5);
  return { min, max, values: Array.from({ length: max - min + 1 }, (_, i) => String(min + i)) };
}

const unique = (list: string[]) => [...new Set(list.map((o) => o.trim()).filter(Boolean))];

/** What only some kinds of question have, checked and without leftovers from an earlier type. */
/** A link someone typed for a button, as a full https address. "" when it isn't one. */
export function cleanLink(input: string): string {
  const text = input.trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && url.href.length <= 300 ? url.href : "";
  } catch {
    return "";
  }
}

/** Each repository of a star check, with its picture, if it has one, and the link that opens it: the owner's own link, or its page on GitHub. */
export function starTargets(field: { repo: string; repos?: string[]; repoLinks?: string[]; repoPictures?: string[] }): { repo: string; href: string; picture: string }[] {
  return [field.repo, ...(field.repos ?? [])]
    .map((repo, i) => ({ repo, href: cleanLink(field.repoLinks?.[i] ?? "") || `https://github.com/${repo}`, picture: pictureId(field.repoPictures?.[i] ?? "") }))
    .filter((target) => target.repo);
}

/**
 * Where a star button goes when that isn't the repository's own page on GitHub, to say so beside the button.
 * "" when it is. Another page on GitHub is named in full: github.com alone would pass for the repository.
 */
export function starVia(href: string, repo: string): string {
  const url = new URL(href);
  const host = url.hostname.replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");
  if (host !== "github.com") return host;
  return path.toLowerCase() === `/${repo}`.toLowerCase() ? "" : `${host}${path}`;
}

const pictureId = (id: string) => (isImageId(id) ? id : "");

/** The links or pictures of a star check's repositories, moved along with them when those are tidied. Empty when there are none. */
function perRepo(field: { repo: string; repos?: string[] }, list: string[] | undefined, clean: (value: string) => string): string[] {
  const typed = [field.repo, ...(field.repos ?? [])].map((repo) => parseRepo(repo).toLowerCase());
  const kept = [parseRepo(field.repo), ...moreRepos(field)];
  const own = kept.map((repo, i) => clean(list?.[i === 0 ? 0 : typed.indexOf(repo.toLowerCase(), 1)] ?? ""));
  return own.some(Boolean) ? own : [];
}

function extras(field: Field): Partial<Field> {
  const { type, media = "" } = field;
  const { min, max } = scaleOf(field);
  const repoLinks = perRepo(field, field.repoLinks, cleanLink);
  const repoPictures = perRepo(field, field.repoPictures, pictureId);
  return {
    ...(isGrid(type) && { rows: unique(field.rows ?? []) }),
    ...(type === "scale" && { min, max, minLabel: field.minLabel?.trim() ?? "", maxLabel: field.maxLabel?.trim() ?? "" }),
    ...(type === "rating" && { max }),
    ...(type === "image" && { media: isImageId(media) ? media : "" }),
    ...(type === "video" && { media: videoPlayer(media) ? media.trim() : "" }),
    ...(type === "profile" && { site: siteOf(field) }),
    ...(hasOptions(type) && field.other?.trim() && { other: field.other.trim() }),
    ...(type === "upload" && field.original && { original: true }),
    ...(type === "github_star" && field.signIn && { signIn: true }),
    ...(type === "github_star" && moreRepos(field).length > 0 && { repos: moreRepos(field) }),
    ...(type === "github_star" && repoLinks.length > 0 && { repoLinks }),
    ...(type === "github_star" && repoPictures.length > 0 && { repoPictures }),
  };
}

/** Carries over what the AI and coding agents don't handle: pictures, the design, the last button, emails, when it closes, and what only some kinds of question have. */
export function keepExtras(next: FormDoc, current: FormDoc): FormDoc {
  const { doneLink, emails, closes, again } = current;
  // A banner keeps its height and position until it is swapped for another.
  const design =
    next.design && next.design.banner !== current.design?.banner
      ? // The owner's own picture for links has nothing to do with the banner.
        { ...(current.design && hasOwnCover(current.design) && { cover: current.design.cover, coverOf: current.design.coverOf }), ...next.design }
      : { ...current.design, ...next.design };
  return {
    ...(doneLink && { doneLink }),
    ...(emails && { emails }),
    ...(closes && { closes }),
    ...(again === false && { again }),
    ...next,
    ...("theme" in design && { design: design as Design }),
    fields: next.fields.map((field) => {
      const before = current.fields.find((f) => f.id === field.id && f.type === field.type);
      const media = field.media || before?.media;
      // A star check keeps asking for GitHub sign-in, and for its other repositories, unless the change says to stop.
      const signIn = field.signIn ?? before?.signIn;
      const repos = field.repos ?? before?.repos;
      // The links belong to the repositories in their places, so they stay only while those do.
      const sameRepos = before?.repo === field.repo && (repos ?? []).join() === (before.repos ?? []).join();
      const repoLinks = field.repoLinks ?? (sameRepos ? before?.repoLinks : undefined);
      // A picture belongs to its repository, wherever that is now.
      const had = before ? [before.repo, ...(before.repos ?? [])] : [];
      const repoPictures = field.repoPictures?.length ? field.repoPictures : before?.repoPictures && [field.repo, ...(repos ?? [])].map((repo) => before.repoPictures?.[had.indexOf(repo)] ?? "");
      // A profile question keeps its site when the change doesn't name one.
      const site = field.site ?? before?.site;
      const other = field.other ?? before?.other;
      const original = field.original ?? before?.original;
      return media || signIn || repos || repoLinks || repoPictures || site || other || original ? { ...field, ...(media && { media }), ...(signIn && { signIn }), ...(repos && { repos }), ...(repoLinks && { repoLinks }), ...(repoPictures && { repoPictures }), ...(site && { site }), ...(other && { other }), ...(original && { original }) } : field;
    }),
  };
}

/** Repairs anything a person or the model can get structurally wrong. */
export function normalizeDoc(doc: FormDoc): FormDoc {
  const seen = new Set<string>();
  const renamed = new Map<string, string>();
  const base = doc.fields.map((field, i) => {
    const wanted = field.id.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || `field_${i + 1}`;
    let id = wanted;
    for (let n = 2; seen.has(id); n++) id = `${wanted}_${n}`;
    seen.add(id);
    if (!renamed.has(field.id)) renamed.set(field.id, id);
    return { ...field, id };
  });

  const fields = base.map((field, i) => {
    const target = renamed.get(field.showIfField) ?? "";
    // A condition may only look backwards, which also rules out cycles.
    const source = base.slice(0, i).find((f) => f.id === target);
    const wantedValue = field.showIfValue.trim();
    const conditional =
      source &&
      (source.type === "consent" ||
        (hasOptions(source.type) && [...source.options, source.other ?? ""].some((o) => o.trim() === wantedValue && wantedValue)));
    const { id, type } = field;
    return {
      id,
      type,
      label: field.label.trim(),
      help: field.help.trim(),
      required: isQuestion(type) && field.required,
      half: canBeHalf(type) && field.half,
      // The extra choice comes after these, so it isn't one of them as well.
      options: hasOptions(type) || isGrid(type) ? unique(field.options).filter((o) => !hasOptions(type) || o !== field.other?.trim()) : [],
      repo: field.type === "github_star" ? parseRepo(field.repo) : "",
      showIfField: conditional ? target : "",
      showIfValue: conditional ? wantedValue || "Yes" : "",
      ...extras(field),
    };
  });

  const link = webUrl(doc.doneLink?.url ?? "");
  const closes = closesOf(doc);
  const { confirm, notify, ...words } = emailsOf(doc);
  const written = Object.fromEntries(Object.entries(words).map(([key, text]) => [key, text?.trim()]).filter(([, text]) => text));
  return {
    title: doc.title.trim() || "Untitled form",
    intro: doc.intro.trim(),
    note: doc.note.trim(),
    submitLabel: doc.submitLabel.trim() || "Submit",
    successTitle: doc.successTitle.trim() || "Thanks, we have your response",
    successMessage: doc.successMessage.trim(),
    fields,
    ...(doc.design && { design: designOf(doc) }),
    ...(doc.again === false && { again: false }),
    ...(link && { doneLink: { label: doc.doneLink!.label.trim() || "Continue", url: link } }),
    ...(doc.emails && { emails: { confirm, notify, ...written } }),
    ...((closes.at || closes.after) && { closes }),
  };
}

/** Whether people can send another response right after one. A star check takes one for each GitHub account, so never there. */
export const offersAgain = (doc: FormDoc) => doc.again !== false && !doc.fields.some((f) => f.type === "github_star");

/** Something to fix before a form can go live, and the question it is about. */
export type PublishIssue = { id?: string; text: string };

/** Problems that must be fixed before a form can go live. */
export function publishIssues(doc: FormDoc): PublishIssue[] {
  const issues: PublishIssue[] = [];
  if (!doc.fields.some((f) => isQuestion(f.type))) issues.push({ text: "Add at least one question." });
  /** Questions a form can have only so many of. */
  const extra = (type: FieldType, most: number, text: string) => {
    const over = doc.fields.filter((f) => f.type === type)[most];
    return over && { id: over.id, text };
  };
  for (const field of doc.fields) {
    const name = plainText(field.label) || FIELD_LABELS[field.type];
    const add = (text: string) => issues.push({ id: field.id, text });
    if (field.type === "image" && !field.media) add("Choose a picture for the empty image block, or remove it.");
    if (field.type === "video" && !field.media) add("Add a YouTube or Vimeo link to the empty video block, or remove it.");
    if (field.type === "text" && !field.label && !field.help) add("Write something in the empty text block, or remove it.");
    if (isBlock(field.type)) continue;
    if (!field.label) add(field.type === "section" ? "Give every section a title." : `Write a question for "${FIELD_LABELS[field.type]}".`);
    if (hasOptions(field.type) && field.options.length === 0) add(`Add options to "${name}".`);
    if (isGrid(field.type) && !(field.options.length && field.rows?.length)) add(`Add rows and columns to "${name}".`);
    if (field.type === "github_star" && !field.repo) add(`Choose the repository to star for "${name}".`);
  }
  const limits = [
    extra("upload", MAX_UPLOADS, `Use at most ${MAX_UPLOADS} file uploads per form.`),
    extra("github_star", 1, "Use only one GitHub star check per form."),
    extra("referral_code", 1, "Use only one referral code question per form."),
  ];
  return [...issues, ...limits.filter((issue) => issue !== undefined)];
}

export const hasCodeQuestion = (doc: FormDoc) => doc.fields.some((field) => field.type === "referral_code");

/**
 * The form with a "Referral code" question, where people type a community's code, or without one.
 * A new one goes at the end, but before the tick boxes a form closes with, and not on the page of a star check,
 * which has that page to itself.
 */
export function withCodeQuestion(doc: FormDoc, on: boolean): FormDoc {
  if (hasCodeQuestion(doc) === on) return doc;
  if (!on) return { ...doc, fields: doc.fields.filter((field) => field.type !== "referral_code") };
  const { fields } = doc;
  const beforeTicks = (end: number) => {
    while (end > 0 && fields[end - 1].type === "consent") end--;
    return end;
  };
  let at = beforeTicks(fields.length);
  const page = fields.map((field) => field.type).lastIndexOf("section", at - 1);
  if (page > 0 && fields.slice(page, at).some((field) => field.type === "github_star")) at = beforeTicks(page);
  const taken = new Set(fields.map((field) => field.id));
  let id = "referral_code";
  for (let n = 2; taken.has(id); n++) id = `referral_code_${n}`;
  const question: Field = { ...newField("referral_code", id), help: "If a community sent you, enter its code." };
  return { ...doc, fields: [...fields.slice(0, at), question, ...fields.slice(at)] };
}

export const publishProblems = (doc: FormDoc): string[] => publishIssues(doc).map((issue) => issue.text);

export function visibleFields(doc: FormDoc, answers: Answers): Field[] {
  const visible: Field[] = [];
  let inHiddenSection = false;
  for (const field of doc.fields) {
    if (field.type === "section") inHiddenSection = false;
    else if (inHiddenSection) continue;
    if (field.showIfField) {
      const shown = visible.some((f) => f.id === field.showIfField);
      const value = answers[field.showIfField];
      const source = doc.fields.find((f) => f.id === field.showIfField);
      // Whatever they typed for the extra choice, it is that choice.
      const is = (chosen: string) => chosen === field.showIfValue || (source?.other === field.showIfValue && typedOther(source, chosen) !== null);
      const matches = Array.isArray(value) ? value.some(is) : typeof value === "boolean" ? value : value !== undefined && is(value);
      if (!shown || !matches) {
        inHiddenSection ||= field.type === "section";
        continue;
      }
    }
    visible.push(field);
  }
  return visible;
}

export type Step = { section: Field | null; fields: Field[] };

/** Splits the visible questions into steps. A section starts a new one. */
export function toSteps(fields: Field[]): Step[] {
  const steps: Step[] = [{ section: null, fields: [] }];
  for (const field of fields) {
    if (field.type === "section") steps.push({ section: field, fields: [] });
    else steps[steps.length - 1].fields.push(field);
  }
  return steps.length > 1 && steps[0].fields.length === 0 ? steps.slice(1) : steps;
}

/** What is wrong with what someone typed for the extra choice, or null. */
function otherProblem(field: Field, chosen: string[]): string | null {
  const typed = chosen.map((v) => typedOther(field, v)).filter((text) => text !== null);
  if (typed.length > 1) return "Choose from the listed options.";
  if (typed.some((text) => text.length > 500)) return "This answer is too long.";
  return typed.includes("") ? `Type your answer for “${field.other}”.` : null;
}

function checkValue(field: Field, value: AnswerValue): string | null {
  if (field.type === "consent") return null;
  if (hasOptions(field.type)) {
    const chosen = [value].flat() as string[];
    if (!chosen.every((v) => field.options.includes(v) || typedOther(field, v) !== null)) return field.type === "checkboxes" ? "Choose from the listed options." : "Choose one of the listed options.";
    return otherProblem(field, chosen);
  }
  if (isGrid(field.type)) {
    const chosen = value as string[];
    const perRow = (field.rows ?? []).map((row) => chosen.filter((v) => field.options.some((column) => v === gridKey(row, column))).length);
    if (perRow.reduce((sum, n) => sum + n, 0) < chosen.length) return "Choose from the listed options.";
    if (field.type === "grid_radio" && perRow.some((n) => n > 1)) return "Choose one answer in each row.";
    return field.required && perRow.includes(0) ? "Answer every row." : null;
  }
  const text = value as string;
  if (text.length > (field.type === "long_text" ? 10_000 : 500)) return "This answer is too long.";
  switch (field.type) {
    case "email":
      return z.email().safeParse(text).success ? null : "Enter an email address like name@example.com.";
    case "phone":
      return /^\+?[\d\s().-]{7,20}$/.test(text) ? null : "Enter a phone number, digits only.";
    case "url":
      return answerLink(text) ? null : "Enter a link, such as example.com.";
    case "number":
      return Number.isFinite(Number(text)) ? null : "Enter a number.";
    case "profile":
      return parseProfile(siteOf(field), text) ? null : `Enter your ${PROFILE_SITES[siteOf(field)].name} username, or paste the link to your profile.`;
    case "upload":
      // The answer is the id the server gave the picture. Whether it is this form's is checked when the response is sent.
      return isImageId(text) ? null : field.original ? "Add the file again." : "Add the picture again.";
    case "date":
      return z.iso.date().safeParse(text).success ? null : "Enter a valid date.";
    case "time":
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? null : "Enter a valid time.";
    case "scale":
    case "rating":
      return scaleOf(field).values.includes(text) ? null : "Choose one of the numbers.";
    case "github_star":
      return isGithubUsername(text) ? null : "Enter a GitHub username or a link to a GitHub profile.";
    case "referral_code":
      return isReferralCode(text) ? null : "This code isn't valid. Check it, or leave it empty.";
    default:
      return null;
  }
}

/**
 * The GitHub account someone gave before the star check, in a question for their GitHub profile, so it isn't asked twice.
 * Null when there is none: no such question, one that was left empty or hidden, or a star check that asks for sign-in.
 */
export function givenGithub(doc: FormDoc, answers: Answers): { username: string; from: Field } | null {
  let given: { username: string; from: Field } | null = null;
  for (const field of visibleFields(doc, answers)) {
    if (field.type === "github_star") return field.signIn ? null : given;
    const value = answers[field.id];
    if (given || !isGithubProfile(field) || typeof value !== "string") continue;
    const username = parseProfile("github", value);
    if (username) given = { username, from: field };
  }
  return null;
}
export const isGithubProfile = (field: Field) => field.type === "profile" && siteOf(field) === "github";

/** Runs in the browser for quick feedback and again on the server, which is the one that counts. */
export function validateAnswers(doc: FormDoc, raw: Record<string, unknown>) {
  const answers: Answers = {};
  for (const field of doc.fields) {
    const value = raw[field.id];
    if (!isQuestion(field.type)) continue;
    // Spaces around what was typed for the extra choice don't count, nor does typing only spaces.
    const tidy = (chosen: string) => {
      const typed = typedOther(field, chosen);
      return typed === null ? chosen.trim() : otherAnswer(field.other!, typed.trim());
    };
    if (field.type === "consent") answers[field.id] = value === true;
    else if (field.type === "checkboxes" || isGrid(field.type)) {
      answers[field.id] = Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string").map((v) => (isGrid(field.type) ? v : tidy(v))))] : [];
    } else if (hasOptions(field.type)) {
      answers[field.id] = typeof value === "string" ? tidy(value) : "";
    } else if (field.type === "url") {
      // Stored with https:// in front. Anything else stays as typed, and is refused below.
      answers[field.id] = typeof value === "string" ? answerLink(value) || value.trim() : "";
    } else if (field.type === "github_star") {
      // A profile link is stored as its username. Anything else stays as typed, and is refused below.
      answers[field.id] = typeof value === "string" ? parseGithubUser(value) || value.trim() : "";
    } else if (field.type === "profile") {
      // Stored as the whole address, however it was typed. Anything else stays as typed, and is refused below.
      answers[field.id] = typeof value === "string" ? profileUrl(siteOf(field), value) || value.trim() : "";
    } else if (field.type === "referral_code") {
      // Stored as the code alone. Anything without one stays as typed, and is refused below.
      answers[field.id] = typeof value === "string" ? readCode(value) || value.trim() : "";
    } else answers[field.id] = typeof value === "string" ? value.trim() : "";
  }
  const star = doc.fields.find((f) => f.type === "github_star");
  const given = givenGithub(doc, answers);
  if (star && given) answers[star.id] = given.username;

  const errors: Record<string, string> = {};
  const stored: StoredAnswer[] = [];
  for (const field of visibleFields(doc, answers)) {
    if (!isQuestion(field.type)) continue;
    const value = answers[field.id];
    const empty = value === "" || value === false || (Array.isArray(value) && value.length === 0);
    if (empty) {
      if (field.required) {
        errors[field.id] =
          field.type === "consent"
            ? "You need to agree to this to continue."
            : isGrid(field.type)
              ? "Answer every row."
              : hasOptions(field.type) || field.type === "scale" || field.type === "rating"
                ? "Choose an option."
                : field.type === "upload"
                  ? field.original ? "Add a file." : "Add a picture."
                  : "This is required.";
      }
    } else {
      const problem = checkValue(field, value);
      if (problem) errors[field.id] = problem;
    }
    stored.push({ id: field.id, label: plainText(field.label), type: field.type, value });
  }
  return { errors, stored };
}

export function displayAnswer(value: AnswerValue | undefined): string {
  if (value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return value;
}
