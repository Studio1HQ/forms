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
  /** Names these letters. Resend sends the same ones only once in a day, also when it is asked again later. */
  id?: string;
};

/** Keeps the address and changes the name in front of it. */
const named = (name: string) => {
  const clean = name.replace(/[^\p{L}\p{N}\s&'().,!-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return clean ? `"${clean}" <${from().match(/<(.+)>/)?.[1] ?? from()}>` : from();
};

const payloadOf = (to: string, { kind, ...email }: Email, { replyTo = CONTACT, sender }: Options) => ({
  from: sender ? named(sender) : from(),
  to,
  reply_to: replyTo,
  ...email,
  tags: [{ name: "kind", value: kind }],
});

/** While developing, the terminal shows emails, so their links can be followed. */
const print = (to: string, { subject, text }: Email, { sender }: Options) =>
  console.info(`Email not sent, because RESEND_API_KEY is empty.\n${sender ? `From: ${named(sender)}\n` : ""}To: ${to}\nSubject: ${subject}\n\n${text}\n`);

/** Says whether Resend took the email. Never throws: an email that fails must not break what someone just did. */
export async function sendEmail(to: string, email: Email, options: Options = {}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "development") print(to, email, options);
    else console.error(`Email not sent (${email.kind}): RESEND_API_KEY is empty.`);
    return false;
  }
  const problem = await deliver(key, payloadOf(to, email, options), options.once ? { waits: [] } : undefined);
  if (problem) console.error(`Email not sent (${email.kind}): ${problem}`);
  return !problem;
}

/** Up to 100 emails, each to one person who doesn't see the others. Resend takes all of them or none. While developing, printing them counts as sent. */
export const sendEmails = async (letters: { to: string; email: Email }[], options: Options = {}) => !(await emailProblem(letters, options));

/** Sends them as well, and says what went wrong, or nothing. */
export async function emailProblem(letters: { to: string; email: Email }[], options: Options = {}): Promise<string | undefined> {
  const key = process.env.RESEND_API_KEY;
  if (!key && process.env.NODE_ENV === "development") {
    for (const { to, email } of letters) print(to, email, options);
    return;
  }
  const problem = key ? await deliver(key, letters.map(({ to, email }) => payloadOf(to, email, options)), { waits: [1000], id: options.id }) : "RESEND_API_KEY is empty.";
  if (problem) console.error(`${letters.length} emails not sent (${letters[0].email.kind}): ${problem}`);
  return problem;
}

/** Sends it once the answer is on its way, so nobody waits for it. */
export const emailLater = (...email: Parameters<typeof sendEmail>) => after(() => sendEmail(...email));
