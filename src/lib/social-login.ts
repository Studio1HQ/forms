import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { mayJoin } from "./access";
import { startSession } from "./auth";
import { appOrigin } from "./github";
import { nextPath } from "./next-path";

/** Google and GitHub sign-in. People's browsers only ever visit One Forms and the provider. */
export const PROVIDERS = ["google", "github"] as const;
export type Provider = (typeof PROVIDERS)[number];
type Person = { id: string; name: string; email: string; verified: boolean };

const SETUP = {
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
    callback: "/api/auth/callback/google",
    column: "googleId",
  },
  github: {
    authorize: "https://github.com/login/oauth/authorize",
    token: "https://github.com/login/oauth/access_token",
    scope: "read:user user:email",
    // Under /api/github/callback, so the GitHub app that checks respondents works here too.
    callback: "/api/github/callback/login",
    column: "githubId",
  },
} as const;

const COOKIE = "signin";
const keys = (provider: Provider) => ({
  id: process.env[`${provider.toUpperCase()}_CLIENT_ID`],
  secret: process.env[`${provider.toUpperCase()}_CLIENT_SECRET`],
});

export const isReady = (provider: Provider) => Boolean(keys(provider).id && keys(provider).secret);

/** Buttons to show. While developing, both, so the login screen looks finished before the keys are in. */
export const shownProviders = () => PROVIDERS.filter((provider) => process.env.NODE_ENV === "development" || isReady(provider));

/** Remembers this attempt in a cookie, and returns the provider's sign-in page. */
export async function startSignIn(provider: Provider, request: Request, next = "") {
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  (await cookies()).set(COOKIE, [provider, state, verifier, next].join("."), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api",
    maxAge: 600,
  });
  const { authorize, scope, callback } = SETUP[provider];
  return `${authorize}?${new URLSearchParams({
    client_id: keys(provider).id!,
    redirect_uri: appOrigin(request) + callback,
    response_type: "code",
    scope,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  })}`;
}

async function getJson<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json() as Promise<T>;
}

async function fetchPerson(provider: Provider, code: string, verifier: string, request: Request): Promise<Person> {
  const { token: tokenUrl, callback } = SETUP[provider];
  const { access_token: token, error } = await getJson<{ access_token?: string; error?: string }>(tokenUrl, {
    method: "POST",
    headers: { accept: "application/json" },
    body: new URLSearchParams({
      client_id: keys(provider).id!,
      client_secret: keys(provider).secret!,
      code,
      code_verifier: verifier,
      grant_type: "authorization_code",
      redirect_uri: appOrigin(request) + callback,
    }),
  });
  if (!token) throw new Error(`No access token: ${error}`);
  const headers = { authorization: `Bearer ${token}`, "user-agent": "one-forms" };

  if (provider === "google") {
    const me = await getJson<{ sub: string; name?: string; email?: string; email_verified?: boolean }>(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers },
    );
    return { id: me.sub, name: me.name ?? "", email: me.email ?? "", verified: me.email_verified === true };
  }
  const [me, emails] = await Promise.all([
    getJson<{ id: number; login: string; name: string | null }>("https://api.github.com/user", { headers }),
    getJson<{ email: string; primary: boolean; verified: boolean }[]>("https://api.github.com/user/emails", { headers }),
  ]);
  const main = emails.find((item) => item.primary);
  return { id: String(me.id), name: me.name || me.login, email: main?.email ?? "", verified: main?.verified === true };
}

class NotInvited extends Error {}

/** The One Forms account for this person, created the first time. */
async function findOrCreate(provider: Provider, person: Person): Promise<string> {
  const db = await getDb();
  const t = schema.users;
  const { column } = SETUP[provider];
  const email = person.email.trim().toLowerCase();
  const [existing] = await db.select({ id: t.id }).from(t).where(or(eq(t[column], person.id), eq(t.email, email)));
  if (!existing && !(await mayJoin(email))) throw new NotInvited();
  return db.transaction(async (tx) => {
    const [known] = await tx.select({ id: t.id }).from(t).where(eq(t[column], person.id));
    if (known) return known.id;

    const [created] = await tx
      .insert(t)
      .values({ name: person.name.trim().slice(0, 100) || email.split("@")[0], email, [column]: person.id })
      .onConflictDoNothing()
      .returning({ id: t.id });
    if (created) return created.id;

    const [account] = await tx.select().from(t).where(eq(t.email, email)).for("update");
    const proven = Boolean(account.googleId || account.githubId);
    await tx.update(t).set({ [column]: person.id, ...(!proven && { passwordHash: null }) }).where(eq(t.id, account.id));
    if (!proven) {
      // This email was signed up with a password, which never proved who owns it. The provider just did,
      // so take away everything that lets whoever chose that password back in.
      await tx.delete(schema.sessions).where(eq(schema.sessions.userId, account.id));
      await tx.delete(schema.apiKeys).where(eq(schema.apiKeys.userId, account.id));
    }
    return account.id;
  });
}

/** Handles the return from Google or GitHub. Always ends on a One Forms page. */
export async function finishSignIn(provider: Provider, request: Request): Promise<never> {
  const query = new URL(request.url).searchParams;
  const jar = await cookies();
  const [startedWith, state, verifier, next] = (jar.get(COOKIE)?.value ?? "").split(".");
  jar.delete({ name: COOKIE, path: "/api" });
  const code = query.get("code");

  let problem = "social";
  if (code && state && startedWith === provider && state === query.get("state") && isReady(provider)) {
    try {
      const person = await fetchPerson(provider, code, verifier, request);
      if (person.id && person.email && person.verified) {
        await startSession(await findOrCreate(provider, person));
        problem = "";
      } else problem = "unverified";
    } catch (error) {
      if (error instanceof NotInvited) problem = "invite";
      else {
        console.error(`${provider} sign-in failed:`, error);
        problem = "unavailable";
      }
    }
  }
  redirect(problem ? `/login?problem=${problem}${next ? `&next=${next}` : ""}` : nextPath(next));
}
