import { newField, type Field, type FormDoc } from "./form";

export type Template = { doc: FormDoc; suggestions: string[] };
type Extra = Partial<Field>;

export const f = (type: Field["type"], id: string, label: string, extra: Extra = {}): Field => ({ ...newField(type, id), label, ...extra });
export const optional = { required: false };
export const half = { half: true };

/** The id is made from the label, such as "Start date" to "start_date". */
const q = (type: Field["type"], label: string, extra: Extra = {}) =>
  f(type, label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40).replace(/_+$/, ""), label, extra);
export const short = (label: string, extra?: Extra) => q("short_text", label, extra);
export const long = (label: string, extra?: Extra) => q("long_text", label, extra);
export const link = (label: string, extra?: Extra) => q("url", label, extra);
export const num = (label: string, extra?: Extra) => q("number", label, extra);
export const day = (label: string, extra?: Extra) => q("date", label, extra);
export const time = (label: string, extra?: Extra) => q("time", label, extra);
export const agree = (label: string) => q("consent", label);
export const part = (label: string) => q("section", label);
export const stars = (label: string, extra?: Extra) => q("rating", label, extra);
export const scale = (label: string, minLabel: string, maxLabel: string, extra?: Extra) => q("scale", label, { min: 1, max: 5, minLabel, maxLabel, ...extra });
/** A list for more than four options, buttons for fewer. */
export const pick = (label: string, options: string[], extra?: Extra) => q(options.length > 4 ? "select" : "radio", label, { options, ...extra });
export const many = (label: string, options: string[], extra?: Extra) => q("checkboxes", label, { options, ...extra });
export const grid = (label: string, rows: string[], options: string[], extra?: Extra) => q("grid_radio", label, { rows, options, ...extra });
/** Shows a question only after this answer to an earlier one. */
export const when = (showIfField: string, showIfValue: string) => ({ showIfField, showIfValue });

export const names = () => [f("short_text", "first_name", "First name", half), f("short_text", "last_name", "Last name", half)];
export const email = (label = "Email") => f("email", "email", label);
export const phone = (extra: Extra = optional) => f("phone", "phone", "Phone number", extra);
export const person = () => [...names(), email()];
/** For forms inside a company. */
export const colleague = () => [f("short_text", "name", "Name", half), short("Department", half), email("Work email")];

/** "done" is the title and message people see after sending the form. "suggestions" are changes the AI can make next. */
export const make = (title: string, intro: string, submitLabel: string, done: [string, string], suggestions: string[], fields: Field[], extra: Partial<FormDoc> = {}): Template => ({
  doc: { title, intro, note: "", submitLabel, successTitle: done[0], successMessage: done[1], fields, ...extra },
  suggestions,
});

/** The same with the usual ending. */
export const form = (title: string, intro: string, submitLabel: string, done: string | [string, string], fields: Field[], extra?: Partial<FormDoc>) =>
  make(title, intro, submitLabel, typeof done === "string" ? [done, ""] : done, ["Split this into sections", "Make this form shorter", "Ask how they want to be contacted"], fields, extra);
