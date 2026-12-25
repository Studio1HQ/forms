import { z } from "zod";
import { designOf, designSchema } from "./design";

export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "url",
  "number",
  "date",
  "select",
  "radio",
  "checkboxes",
  "consent",
  "github_star",
  "referral_code",
  "section",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_LABELS: Record<FieldType, string> = {
  short_text: "Short answer",
  long_text: "Long answer",
  email: "Email",
  phone: "Phone",
  url: "Link",
  number: "Number",
  date: "Date",
  select: "Dropdown",
  radio: "Single choice",
  checkboxes: "Multiple choice",
  consent: "Agreement",
  github_star: "GitHub star check",
  referral_code: "Referral code",
  section: "Section",
};

export const hasOptions = (type: FieldType) => type === "select" || type === "radio" || type === "checkboxes";

/**
 * Every property is required and flat, with "" meaning "not set". The AI's structured
 * output uses this same shape, so generated and hand-built forms are identical.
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
});

export const formDocSchema = z.object({
  title: z.string().max(200),
  intro: z.string().max(3000),
  note: z.string().max(500),
  submitLabel: z.string().max(60),
  successTitle: z.string().max(200),
  successMessage: z.string().max(1000),
  fields: z.array(fieldSchema).max(80),
  /** Missing on forms that keep the standard look. Read it with designOf. */
  design: designSchema.optional(),
  /** The button after someone submits. Shown only when the owner's plan has it. */
  doneLink: z.object({ label: z.string().max(60), url: z.string().max(500) }).optional(),
});

export type Field = z.infer<typeof fieldSchema>;
export type FormDoc = z.infer<typeof formDocSchema>;
export type AnswerValue = string | string[] | boolean;
export type Answers = Record<string, AnswerValue>;
export type StoredAnswer = { id: string; label: string; type: FieldType; value: AnswerValue };

/** A web address, with https:// added if it's missing. Returns "" for anything else, such as "javascript:". */
export function webUrl(input: string): string {
  const text = input.trim();
  if (!text) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}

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

/** Codes are typed from posters and chat messages, so case and spaces don't matter. */
export const cleanCode = (value: string) => value.trim().toUpperCase().replace(/\s+/g, "-");
export const isReferralCode = (value: string) => /^[A-Z0-9](?:[A-Z0-9-]{1,22}[A-Z0-9])$/.test(value);

export const isGithubUsername = (value: string) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(value);

export function newField(type: FieldType, id: string): Field {
  return {
    id,
    type,
    label: type === "github_star" ? "GitHub username" : type === "referral_code" ? "Referral code" : "",
    help: "",
    required: type !== "section" && type !== "referral_code",
    half: false,
    options: hasOptions(type) ? ["Option 1", "Option 2"] : [],
    repo: "",
    showIfField: "",
    showIfValue: "",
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
        (hasOptions(source.type) && source.options.some((o) => o.trim() === wantedValue && wantedValue)));
    return {
      ...field,
      label: field.label.trim(),
      help: field.help.trim(),
      required: field.type === "section" ? false : field.required,
      half: ["section", "long_text", "github_star", "consent", "checkboxes"].includes(field.type) ? false : field.half,
      options: hasOptions(field.type)
        ? [...new Set(field.options.map((o) => o.trim()).filter(Boolean))]
        : [],
      repo: field.type === "github_star" ? parseRepo(field.repo) : "",
      showIfField: conditional ? target : "",
      showIfValue: conditional ? wantedValue || "Yes" : "",
    };
  });

  const link = webUrl(doc.doneLink?.url ?? "");
  return {
    title: doc.title.trim() || "Untitled form",
    intro: doc.intro.trim(),
    note: doc.note.trim(),
    submitLabel: doc.submitLabel.trim() || "Submit",
    successTitle: doc.successTitle.trim() || "Thanks, we have your response",
    successMessage: doc.successMessage.trim(),
    fields,
    ...(doc.design && { design: designOf(doc) }),
    ...(link && { doneLink: { label: doc.doneLink!.label.trim() || "Continue", url: link } }),
  };
}

/** Problems that must be fixed before a form can go live. */
export function publishProblems(doc: FormDoc): string[] {
  const problems: string[] = [];
  if (!doc.fields.some((f) => f.type !== "section")) problems.push("Add at least one question.");
  for (const field of doc.fields) {
    const name = field.label || FIELD_LABELS[field.type];
    if (!field.label) problems.push(`Add a label to the "${FIELD_LABELS[field.type]}" question.`);
    if (hasOptions(field.type) && field.options.length === 0) problems.push(`Add options to "${name}".`);
    if (field.type === "github_star" && !field.repo) problems.push(`Choose the repository to star for "${name}".`);
  }
  if (doc.fields.filter((f) => f.type === "github_star").length > 1) {
    problems.push("Use only one GitHub star check per form.");
  }
  if (doc.fields.filter((f) => f.type === "referral_code").length > 1) {
    problems.push("Use only one referral code question per form.");
  }
  return problems;
}

export function visibleFields(doc: FormDoc, answers: Answers): Field[] {
  const visible: Field[] = [];
  let inHiddenSection = false;
  for (const field of doc.fields) {
    if (field.type === "section") inHiddenSection = false;
    else if (inHiddenSection) continue;
    if (field.showIfField) {
      const shown = visible.some((f) => f.id === field.showIfField);
      const value = answers[field.showIfField];
      const matches = Array.isArray(value)
        ? value.includes(field.showIfValue)
        : typeof value === "boolean"
          ? value
          : value === field.showIfValue;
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

function checkValue(field: Field, value: AnswerValue): string | null {
  if (field.type === "consent") return null;
  if (field.type === "checkboxes") {
    return (value as string[]).every((v) => field.options.includes(v)) ? null : "Choose from the listed options.";
  }
  const text = value as string;
  if (text.length > (field.type === "long_text" ? 10_000 : 500)) return "This answer is too long.";
  switch (field.type) {
    case "email":
      return z.email().safeParse(text).success ? null : "Enter an email address like name@example.com.";
    case "phone":
      return /^\+?[\d\s().-]{7,20}$/.test(text) ? null : "Enter a phone number, digits only.";
    case "url":
      return z.url({ protocol: /^https?$/ }).safeParse(text).success ? null : "Enter a full link starting with https://";
    case "number":
      return Number.isFinite(Number(text)) ? null : "Enter a number.";
    case "date":
      return z.iso.date().safeParse(text).success ? null : "Enter a valid date.";
    case "select":
    case "radio":
      return field.options.includes(text) ? null : "Choose one of the listed options.";
    case "github_star":
      return isGithubUsername(text) ? null : "Enter a GitHub username, without the @.";
    case "referral_code":
      return isReferralCode(text) ? null : "This code isn't valid. Check it, or leave it empty.";
    default:
      return null;
  }
}

/** Runs in the browser for quick feedback and again on the server, which is the one that counts. */
export function validateAnswers(doc: FormDoc, raw: Record<string, unknown>) {
  const answers: Answers = {};
  for (const field of doc.fields) {
    const value = raw[field.id];
    if (field.type === "consent") answers[field.id] = value === true;
    else if (field.type === "checkboxes") {
      answers[field.id] = Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string"))] : [];
    } else if (field.type === "github_star") {
      answers[field.id] = typeof value === "string" ? value.trim().replace(/^@/, "") : "";
    } else if (field.type === "referral_code") {
      answers[field.id] = typeof value === "string" ? cleanCode(value) : "";
    } else if (field.type !== "section") answers[field.id] = typeof value === "string" ? value.trim() : "";
  }

  const errors: Record<string, string> = {};
  const stored: StoredAnswer[] = [];
  for (const field of visibleFields(doc, answers)) {
    if (field.type === "section") continue;
    const value = answers[field.id];
    const empty = value === "" || value === false || (Array.isArray(value) && value.length === 0);
    if (empty) {
      if (field.required) {
        errors[field.id] =
          field.type === "consent" ? "You need to agree to this to continue." : hasOptions(field.type) ? "Choose an option." : "This is required.";
      }
    } else {
      const problem = checkValue(field, value);
      if (problem) errors[field.id] = problem;
    }
    stored.push({ id: field.id, label: field.label, type: field.type, value });
  }
  return { errors, stored };
}

export function displayAnswer(value: AnswerValue | undefined): string {
  if (value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return value;
}
