import { z } from "zod";
import { typedOther, type AnswerValue, type Field, type FormDoc, type StoredAnswer } from "./form";
import { inviteAddress } from "./invites";
import { plainText } from "./links";
import { personOf } from "./responses";

/** The longest subject and message of a blast. */
export const BLAST_TEXT = { subject: 150, message: 5000 };

/** Who gets a blast: everyone who responded, or those who gave one answer to one question, came by one referral code, or both. "" is not set. */
export const audienceSchema = z.object({ question: z.string().max(60), answer: z.string().max(200), referral: z.string().max(60) });
export type Audience = z.infer<typeof audienceSchema>;
export const EVERYONE: Audience = { question: "", answer: "", referral: "" };

export const wordsSchema = z.object({
  subject: z.string().trim().min(1).max(BLAST_TEXT.subject),
  message: z.string().trim().min(1).max(BLAST_TEXT.message),
});

const AGREED = "Agreed";
const DECLINED = "Didn't agree";

/** The answers to a question that people can be chosen by. Empty for questions without fixed answers. */
export function choicesOf(field: Field): string[] {
  if (field.type === "consent") return [AGREED, DECLINED];
  return field.type === "radio" || field.type === "checkboxes" || field.type === "select" ? [...field.options, field.other ?? ""].filter(Boolean) : [];
}

/** The questions whose answers divide people into groups. */
export const groupQuestions = (doc: FormDoc) => doc.fields.filter((field) => choicesOf(field).length > 0).map((field) => ({ id: field.id, label: plainText(field.label) || "Untitled question", choices: choicesOf(field) }));

/** Whether an answer is this choice. Whatever they typed for the extra choice, it is that choice. */
function chose(field: Field, value: AnswerValue | undefined, choice: string) {
  if (field.type === "consent") return (value === true) === (choice === AGREED);
  if (value === undefined || typeof value === "boolean") return false;
  return [value].flat().some((given) => given === choice || (field.other === choice && typedOther(field, given) !== null));
}

/** The addresses in these responses, each once and in small letters. With a question, only of people who gave that answer to it. */
export function addressesOf(responses: { answers: StoredAnswer[] }[], group?: { field: Field; choice: string }): string[] {
  const emails = new Set<string>();
  for (const { answers } of responses) {
    const given = group && answers.find((a) => a.id === group.field.id);
    // Someone who was never asked the question gave no answer to it.
    if (group && (!given || !chose(group.field, given.value, group.choice))) continue;
    const { success, data } = inviteAddress.safeParse(personOf(answers).email);
    if (success) emails.add(data);
  }
  return [...emails].sort();
}

/** Who a blast is for, in words. */
export function audienceName({ question, choice, referral }: { question?: string; choice?: string; referral?: string }): string {
  const parts = [question && `answered “${choice}” to “${question}”`, referral && `came from ${referral}`].filter(Boolean);
  return parts.length ? `People who ${parts.join(" and ")}` : "Everyone who responded";
}

/** The most blast emails in a day for all accounts together. Without a number in BLASTS_MAX_DAY it is 2,000, and 0 turns blasts off. */
export const mostADay = (set = process.env.BLASTS_MAX_DAY) => (set?.trim() ? Math.max(0, Math.floor(Number(set)) || 0) : 2000);
