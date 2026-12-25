import "server-only";
import { after } from "next/server";
import type { Email } from "./email-templates";
import { deliver } from "./resend";
import { CONTACT } from "./site";

/** Its domain has to be verified in Resend. */
const from = () => process.env.EMAIL_FROM || "One Forms <forms@studio1hq.com>";

export const emailReady = () => Boolean(process.env.RESEND_API_KEY);

/** Whether to offer things that arrive by email. While developing, the terminal shows them. */
export const offersEmail = () => process.env.NODE_ENV === "development" || emailReady();

type Options = {
  /** Where replies go. Studio1, unless someone else sent it. */
  replyTo?: string;
  /** Shown as the sender instead of "One Forms". */
  sender?: string;
  /** Someone is waiting for the answer, so try only once. */
  once?: boolean;
};

/** Keeps the address and changes the name in front of it. */
const named = (name: string) => {
  const clean = name.replace(/[^\p{L}\p{N}\s&'().,!-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return clean ? `"${clean}" <${from().match(/<(.+)>/)?.[1] ?? from()}>` : from();
};

/** Says whether Resend took the email. Never throws: an email that fails must not break what someone just did. */
export async function sendEmail(to: string, { kind, ...email }: Email, { replyTo = CONTACT, sender, once }: Options = {}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // While developing, the terminal shows it, so its links can be followed.
    if (process.env.NODE_ENV === "development") console.info(`Email not sent, because RESEND_API_KEY is empty.\nTo: ${to}\nSubject: ${email.subject}\n\n${email.text}\n`);
    else console.error(`Email not sent (${kind}): RESEND_API_KEY is empty.`);
    return false;
  }
  const payload = { from: sender ? named(sender) : from(), to, reply_to: replyTo, ...email, tags: [{ name: "kind", value: kind }] };
  const problem = await deliver(key, payload, once ? { waits: [] } : undefined);
  if (problem) console.error(`Email not sent (${kind}): ${problem}`);
  return !problem;
}

/** Sends it once the answer is on its way, so nobody waits for it. */
export const emailLater = (...email: Parameters<typeof sendEmail>) => after(() => sendEmail(...email));
