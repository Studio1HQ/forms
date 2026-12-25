/** The query never reached the database, so sending it again is always safe. */
const NOT_SENT = new Set(["CONNECT_TIMEOUT", "ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH", "57P03", "53300"]);
/** The connection broke at some point. A write may already have happened, so only reads are sent again. */
const DROPPED = new Set(["CONNECTION_CLOSED", "CONNECTION_ENDED", "CONNECTION_DESTROYED", "ECONNRESET", "ETIMEDOUT", "EPIPE", "57P01"]);

const isRead = (query: string) => /^\s*select\b/i.test(query);
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry<T>(query: string, send: () => PromiseLike<T>, waits = [150, 600, 1500]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (error) {
      const code = (error as { code?: string })?.code ?? "";
      const again = NOT_SENT.has(code) || (DROPPED.has(code) && isRead(query));
      if (!again || attempt >= waits.length) {
        if (code) console.error(`Database query failed (${code}) after ${attempt + 1} ${attempt ? "tries" : "try"}.`);
        throw error;
      }
      await pause(waits[attempt]);
    }
  }
}

type Pending = PromiseLike<unknown> & { values(): PromiseLike<unknown> };
type Client = { unsafe(query: string, ...rest: never[]): Pending };

/** Wraps a postgres client so that a dropped connection is retried instead of becoming an error page. */
export function retrying<C extends object>(client: C): C {
  return new Proxy(client, {
    get(target, key) {
      if (key !== "unsafe") return Reflect.get(target, key);
      return (query: string, ...rest: never[]) => {
        const start = () => (target as unknown as Client).unsafe(query, ...rest);
        return {
          values: () => withRetry(query, () => start().values()),
          then: (...handlers: Parameters<Promise<unknown>["then"]>) => withRetry(query, start).then(...handlers),
        };
      };
    },
  });
}
