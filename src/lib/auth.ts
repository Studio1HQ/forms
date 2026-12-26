import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { and, eq, lt, notExists } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { NOT_A_MEMBER, mayEnter, teamCodeWorks } from "./access";
import { settleAccount } from "./billing";
import { emailLater } from "./email";
import { confirmEmail, passwordChanged, resetPassword, welcome } from "./email-templates";
import { allow, clearCounters, clientIp, isSameOrigin } from "./http";
import { claimInvites } from "./orgs";
import { LOCAL_TEST_USER, OPEN_LOGIN_PATH, openLogin } from "./open-login";
import { settled } from "./plans";
import { hashPassword, verifyPassword } from "./password-hash";
import { isReady, keysOf } from "./providers";

const DAY = 86_400;

/** This site's address. Google and GitHub send people back here. */
const origin = (
  process.env.APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : `http://localhost:${process.env.PORT || 3000}`)
).replace(/\/+$/, "");

const signup = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter an email address like name@example.com.")),
  password: z.string().min(10, "Use at least 10 characters.").max(200),
  invite: z.string().max(200).default(""),
});

/** Stops anyone whose email isn't allowed in, and says so beside the email box. */
function checkEmail(email: string) {
  if (!mayEnter(email)) throw new APIError("FORBIDDEN", { message: NOT_A_MEMBER, fields: { email: NOT_A_MEMBER } });
}

async function limit(name: string, subject: string, times: number, seconds: number) {
  if (await allow(name, subject, times, seconds)) return;
  throw new APIError("TOO_MANY_REQUESTS", { message: `Too many attempts. Try again in ${seconds === 3600 ? "an hour" : `${seconds / 60} minutes`}.` });
}

/** Removes an account left without a way to log in, because the connection dropped halfway through signing up. */
async function clearUnfinished(email: string) {
  const db = await getDb();
  const { users, accounts, forms } = schema;
  await db
    .delete(users)
    .where(
      and(
        eq(users.email, email),
        notExists(db.select({ id: accounts.id }).from(accounts).where(eq(accounts.userId, users.id))),
        notExists(db.select({ id: forms.id }).from(forms).where(eq(forms.ownerId, users.id))),
      ),
    );
}

/** Runs before Better Auth handles a request: attempt limits, field checks and who may enter. */
const before = createAuthMiddleware(async (ctx) => {
  const ip = ctx.request ? clientIp(ctx.request) : "server";
  if (ctx.path === "/sign-in/email") {
    const email = String(ctx.body?.email ?? "").trim().toLowerCase();
    await limit("login", `${ip}|${email}`, 10, 900);
    if (email) checkEmail(email);
    return { context: { body: { ...ctx.body, email } } };
  }
  // Anyone can ask for these two, so nobody's inbox can be filled. The same answer comes back whether or not there is an account.
  if (ctx.path === "/request-password-reset" || ctx.path === "/send-verification-email") {
    const parsed = signup.shape.email.safeParse(ctx.body?.email);
    if (!parsed.success) throw new APIError("BAD_REQUEST", { message: parsed.error.issues[0].message, fields: { email: parsed.error.issues[0].message } });
    checkEmail(parsed.data);
    await limit("account-email", ip, 20, 3600);
    await limit(ctx.path, parsed.data, 5, 3600);
    return { context: { body: { ...ctx.body, email: parsed.data } } };
  }
  if (ctx.path === "/reset-password") await limit("reset", ip, 20, 900);
  if (ctx.path === "/sign-in/social") await limit("social", ip, 60, 900);
  if (ctx.path === "/sign-up/email") {
    const parsed = signup.safeParse(ctx.body);
    if (!parsed.success) {
      throw new APIError("BAD_REQUEST", {
        message: "Check the highlighted fields.",
        fields: Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0], issue.message])),
      });
    }
    await limit("signup", ip, 10, 3600);
    const { invite, ...person } = parsed.data;
    checkEmail(person.email);
    if (!teamCodeWorks(invite)) {
      throw new APIError("FORBIDDEN", { message: "To sign up with a password, open your team's sign-up link. Or use Google or GitHub with your Studio1 email." });
    }
    await clearUnfinished(person.email);
    return { context: { body: person } };
  }
});

function create(db: Awaited<ReturnType<typeof getDb>>) {
  return betterAuth({
    appName: "One Forms",
    baseURL: origin,
    secret: process.env.APP_SECRET || undefined,
    trustedOrigins: (request) => (request && isSameOrigin(request) ? [request.headers.get("origin")!] : []),
    database: drizzleAdapter(db, {
      provider: "pg",
      // The hooks below run queries of their own. Inside a transaction those would need a second connection,
      // and enough sign-ups at once could leave every connection waiting for another.
      transaction: false,
      schema: { user: schema.users, session: schema.sessions, account: schema.accounts, verification: schema.verifications },
    }),
    user: {
      additionalFields: {
        credits: { type: "number", input: false, defaultValue: 30 },
        plan: { type: "string", input: false, defaultValue: "free" },
        planUntil: { type: "date", input: false, required: false },
        creditsResetAt: { type: "date", input: false, required: false },
      },
    },
    session: { expiresIn: 30 * DAY, disableSessionRefresh: true },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 200,
      password: { hash: hashPassword, verify: verifyPassword },
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => emailLater(user.email, resetPassword({ url: `${origin}/reset-password?token=${encodeURIComponent(token)}` })),
      onPasswordReset: async ({ user }) => {
        if (!user.emailVerified) {
          // The link in the email proved who owns the address. Someone else may have signed up with it, so their keys go,
          // like in the account hook below. Their password and sessions are gone already.
          await db.delete(schema.apiKeys).where(eq(schema.apiKeys.userId, user.id));
          await db.update(schema.users).set({ emailVerified: true }).where(eq(schema.users.id, user.id));
          await claimInvites(user.id);
        }
        emailLater(user.email, passwordChanged({ url: `${origin}/forgot-password` }));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      expiresIn: DAY,
      sendVerificationEmail: async ({ user, token }) => emailLater(user.email, confirmEmail({ name: user.name, url: `${origin}/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent("/settings?confirmed=1")}` })),
      // Anyone can sign up with someone else's address, and its owner may open the link all the same. So the link only
      // counts in a browser that is logged in to the account. An owner who can't log in resets the password, which
      // removes the stranger's and confirms the address too.
      beforeEmailVerification: async (user, request) => {
        const session = request && (await (await getAuth()).api.getSession({ headers: request.headers }));
        if (session?.user.id !== user.id) throw new APIError("FOUND", undefined, { location: "/login?error=confirm" });
      },
      // Invites wait until the email is proven.
      afterEmailVerification: async (user) => claimInvites(user.id),
    },
    socialProviders: {
      ...(isReady("google") && { google: { ...keysOf("google"), prompt: "select_account" as const } }),
      ...(isReady("github") && {
        // Under /api/github/callback, so the GitHub app that checks respondents works here too.
        github: { ...keysOf("github"), redirectURI: `${origin}/api/github/callback/login` },
      }),
    },
    account: {
      updateAccountOnSignIn: false,
      // Safe because of the account hook below.
      accountLinking: { requireLocalEmailVerified: false },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => {
            // The other two ways in have their own checks.
            if (ctx?.path === "/sign-up/email" || ctx?.path === OPEN_LOGIN_PATH) return;
            if (!user.emailVerified) throw new APIError("FORBIDDEN", { code: "unverified" });
            if (!mayEnter(user.email)) throw new APIError("FORBIDDEN", { code: "invite" });
            return { data: { ...user, image: null, name: user.name.trim().slice(0, 100) || user.email.split("@")[0] } };
          },
          // People who sign up with a password get the email that confirms their address instead.
          after: async (user) => {
            if (user.emailVerified) emailLater(user.email, welcome({ name: user.name, url: `${origin}/dashboard` }));
          },
        },
      },
      session: {
        create: {
          after: async ({ userId }) => {
            await claimInvites(userId).catch((error) => console.error("Joining organizations failed:", error));
            // Every login clears out what has expired. The privacy policy promises this.
            const now = new Date();
            await Promise.all([
              db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, now)),
              db.delete(schema.verifications).where(lt(schema.verifications.expiresAt, now)),
              clearCounters(),
            ]).catch((error) => console.error("Clearing expired records failed:", error));
          },
        },
      },
      account: {
        create: {
          before: async (account) => {
            if (account.providerId === "credential") return;
            const { users, accounts, sessions, apiKeys } = schema;
            const [owner] = await db.select({ proven: users.emailVerified }).from(users).where(eq(users.id, account.userId));
            if (owner && !owner.proven) {
              // This email was signed up with a password, which never proved who owns it. The provider just did,
              // so take away everything that lets whoever chose that password back in.
              await db.delete(accounts).where(and(eq(accounts.userId, account.userId), eq(accounts.providerId, "credential")));
              await db.delete(sessions).where(eq(sessions.userId, account.userId));
              await db.delete(apiKeys).where(eq(apiKeys.userId, account.userId));
            }
            // Nothing here calls Google or GitHub again, so their tokens aren't kept.
            return { data: { ...account, accessToken: null, refreshToken: null, idToken: null } };
          },
        },
      },
    },
    hooks: { before },
    // Limits are counted above, in the table the rest of the site uses.
    rateLimit: { enabled: false },
    disabledPaths: ["/update-user", "/change-email", "/delete-user", "/link-social", "/unlink-account"],
    onAPIError: { errorURL: `${origin}/login` },
    advanced: { cookiePrefix: "one-forms", database: { generateId: "uuid" } },
    telemetry: { enabled: false },
    // nextCookies has to come last.
    plugins: [...(process.env.NODE_ENV === "development" ? [openLogin] : []), nextCookies()],
  });
}

const instances = new WeakMap<object, ReturnType<typeof create>>();

/**
 * Better Auth, on the same Drizzle connection as the rest of the site.
 * One per connection: on Cloudflare every request has its own, elsewhere there is only one.
 */
export async function getAuth() {
  const db = await getDb();
  let auth = instances.get(db);
  if (!auth) {
    auth = create(db);
    instances.set(db, auth);
  }
  return auth;
}

export const getUser = cache(async () => {
  const requestHeaders = await headers();
  if (!requestHeaders.get("cookie")?.includes("one-forms")) return null;
  const session = await (await getAuth()).api.getSession({ headers: requestHeaders });
  if (!session || !mayEnter(session.user.email)) return null;
  const { id, name, email, emailVerified } = session.user;
  const date = (value: unknown) => (value ? new Date(value as string | Date) : null);
  const state = { plan: session.user.plan, credits: session.user.credits, planUntil: date(session.user.planUntil), creditsResetAt: date(session.user.creditsResetAt) };
  // A plan that ran out, or a new month of credits. Almost always nothing is due, and then this asks the database nothing.
  const now = (settled(state) && (await settleAccount(id))) || state;
  return { id, name, email, emailVerified, credits: now.credits, plan: now.plan, planUntil: now.planUntil, creditsResetAt: now.creditsResetAt };
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect(LOCAL_TEST_USER ? "/api/local-login" : "/login");
  return user;
}

export async function hasPassword(userId: string) {
  const t = schema.accounts;
  const rows = await (await getDb()).select({ id: t.id }).from(t).where(and(eq(t.userId, userId), eq(t.providerId, "credential")));
  return rows.length > 0;
}
