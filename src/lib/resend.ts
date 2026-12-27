/** One email, as Resend's API takes it. https://resend.com/docs/api-reference/emails/send-email */
export type Payload = { from: string; to: string; subject: string; html: string; text: string; reply_to?: string; headers?: Record<string, string>; tags?: { name: string; value: string }[] };

type Options = { fetcher?: typeof fetch; waits?: number[]; /** The key every try carries. */ id?: string };

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Busy or broken for a moment. A used-up quota is a 429 as well, but trying again won't help. */
const passes = (status: number, name: string) => status >= 500 || (status === 429 && !name.includes("quota")) || name === "concurrent_idempotent_requests";

/**
 * Hands an email to Resend, or up to 100 of them together. Returns a problem, or nothing once Resend has them.
 * Every try carries the same key, so an email whose answer got lost isn't sent twice.
 * https://resend.com/docs/api-reference/emails/send-batch-emails
 */
export async function deliver(key: string, payload: Payload | Payload[], { fetcher = fetch, waits = [1000, 3000], id = crypto.randomUUID() }: Options = {}): Promise<string | undefined> {
  for (let attempt = 0; ; attempt++) {
    let problem: string;
    let again = true;
    let wait = waits[attempt];
    try {
      const res = await fetcher(`https://api.resend.com/emails${Array.isArray(payload) ? "/batch" : ""}`, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "idempotency-key": id },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) return;
      const { name = "", message = "" } = ((await res.json().catch(() => null)) ?? {}) as { name?: string; message?: string };
      problem = `${res.status} ${name} ${message}`.trim();
      again = passes(res.status, name);
      // Cloudflare stops work that goes on for more than 30 seconds after the answer.
      const asked = Number(res.headers.get("retry-after"));
      if (asked > 0 && asked <= 5) wait = Math.max(wait, asked * 1000);
    } catch (error) {
      problem = error instanceof Error ? error.message : "No answer";
    }
    if (!again || attempt >= waits.length) return problem;
    await pause(wait);
  }
}
