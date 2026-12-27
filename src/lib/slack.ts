import { displayAnswer, type StoredAnswer } from "./form";
import { webUrl } from "./links";
import { personOf } from "./responses";

/** The most messages one form sends to Slack in an hour. Slack asks for no more than one a second. */
export const MOST_SLACK = 200;

const NOT_A_LINK = "Paste the whole Webhook URL from Slack. It starts with https://hooks.slack.com/services/";

/**
 * The address messages are sent to, from what someone pasted. It is put together again from its checked parts, so the
 * server can't be made to call any other address.
 */
export function slackAddress(input: string): { address: string } | { problem: string } {
  const [, path] = input.trim().match(/^https:\/\/hooks\.slack\.com\/services\/(T[A-Za-z0-9]{1,30}\/B[A-Za-z0-9]{1,30}\/[A-Za-z0-9]{8,80})\/?$/) ?? [];
  return path ? { address: `https://hooks.slack.com/services/${path}` } : { problem: NOT_A_LINK };
}

/** All that people see of the address, which is a secret. */
export const slackHint = (address: string) => `Link ending in ${address.slice(-4)}`;

/** Slack reads these three characters as links and mentions, so nobody can ping a channel or fake a link with an answer. */
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Never ends in half an emoji, which Slack would refuse. */
const clip = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).replace(/[\uD800-\uDBFF]$/, "").trimEnd()}…` : text);
const oneLine = (text: string, most: number) => clip(text.replace(/\s+/g, " ").trim(), most);
/** An address, as Slack writes links. It shows as itself, so it can't pretend to be another. */
const linked = (address: string) => `<${escape(address).replace(/\|/g, "%7C")}>`;

/** "verbatim" keeps Slack from turning a typed "@channel" into a mention. */
const section = (text: string) => ({ type: "section", text: { type: "mrkdwn", text, verbatim: true } });

/** Slack takes 50 blocks in a message and 3,000 characters in each. Escaping makes a character at most five. */
const MOST_ANSWERS = 20;
const MOST_LABEL = 100;
const MOST_ANSWER = 450;
/** All answers together, so the message isn't refused as too long. */
const MOST_TEXT = 12_000;

export type SlackMessage = { text: string; blocks: object[] };

/** One response, as a message: the form, who sent it, their answers and a link to the rest. */
export function slackMessage({ form, answers, url }: { form: string; answers: StoredAnswer[]; url: string }): SlackMessage {
  const { name, email } = personOf(answers);
  const from = [name, email].filter(Boolean).map((text) => escape(oneLine(text, 200))).join(", ");
  const title = `New response: ${oneLine(form, 120)}`;

  const given = answers.filter(({ value }) => displayAnswer(value).trim() && value !== false);
  const shown: string[] = [];
  let length = 0;
  for (const { type, label, value } of given.slice(0, MOST_ANSWERS)) {
    const text = displayAnswer(value).trim();
    const address = (type === "url" || type === "profile") && text.length <= MOST_ANSWER ? webUrl(text) : "";
    // A file's answer is its id, which says nothing. People open it from the response, where they are logged in.
    const answer = type === "upload" ? `<${escape(url)}|See the file>` : address ? linked(address) : escape(clip(text, MOST_ANSWER));
    const block = `*${escape(oneLine(label, MOST_LABEL)) || "Question"}*\n${answer}`;
    length += block.length;
    if (length > MOST_TEXT) break;
    shown.push(block);
  }
  const rest = given.length - shown.length;
  return {
    // Shown in notifications, where there are no blocks.
    text: escape(from ? `${title}, from ${name || email}` : title),
    blocks: [
      section(`*${escape(title)}*\n${from ? `From ${from}` : "No name or email given"}`),
      ...shown.map(section),
      section(`${rest ? `And ${rest} more ${rest === 1 ? "answer" : "answers"}. ` : ""}<${escape(url)}|See the response>`),
    ],
  };
}

/** What arrives when the channel is connected, and as a test. */
export const slackHello = (form: string, url: string, test = false): SlackMessage => {
  const text = `${test ? "This is a test. New" : "New"} responses to “${escape(oneLine(form, 120))}” arrive in this channel.`;
  return { text, blocks: [section(`${text} <${escape(url)}|See the form’s responses>`)] };
};

const NO_LINK = "This Slack link doesn't work any more. Make a new one.";
const PROBLEMS: Record<string, string> = {
  no_service: NO_LINK,
  no_service_id: NO_LINK,
  no_active_hooks: NO_LINK,
  no_team: NO_LINK,
  invalid_token: NO_LINK,
  team_disabled: "This Slack workspace is no longer active.",
  channel_is_archived: "The Slack channel was archived. Connect another one.",
  channel_not_found: "The Slack channel is gone. Connect another one.",
  posting_to_general_channel_denied: "Slack doesn't let this link post in #general. Choose another channel.",
  action_prohibited: "Slack doesn't let this link post there. Ask an admin of the workspace.",
};

type Options = { fetcher?: typeof fetch; waits?: number[] };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Posts a message. Returns what went wrong in words for the form's people, or nothing once Slack has it.
 * https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/
 */
export async function postToSlack(address: string, message: SlackMessage, { fetcher = fetch, waits = [1000, 3000] }: Options = {}): Promise<string | undefined> {
  for (let attempt = 0; ; attempt++) {
    let wait = waits[attempt];
    let reason: string;
    try {
      const res = await fetcher(address, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(message),
        // Slack never sends us on to another address. Cloudflare doesn't know "error" here, so a redirect counts as a failure below.
        redirect: "manual",
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return;
      const code = (await res.text().catch(() => "")).trim().slice(0, 100);
      reason = `${res.status} ${code}`;
      if (res.status !== 429 && res.status < 500) {
        console.error(`Slack refused a message: ${reason}`);
        return PROBLEMS[code] ?? (res.status === 403 || res.status === 404 || res.status === 410 ? NO_LINK : "Slack refused the message.");
      }
      const asked = Number(res.headers.get("retry-after"));
      // Cloudflare stops work that goes on for more than 30 seconds after the answer.
      if (asked > 5) return "Slack is getting too many messages right now, so a response wasn't posted.";
      if (asked > 0) wait = Math.max(wait, asked * 1000);
    } catch (error) {
      reason = error instanceof Error ? error.message : "No answer";
    }
    if (attempt >= waits.length) {
      console.error(`Slack didn't take a message: ${reason}`);
      return "Slack didn't answer, so a response wasn't posted.";
    }
    await pause(wait);
  }
}
