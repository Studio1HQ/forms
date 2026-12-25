import "server-only";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import { z } from "zod";
import { NOT_A_MEMBER, mayEnter } from "./access";

export const OPEN_LOGIN_PATH = "/open-login";

/** "npm run dev:local": pages that need an account log in a test user. Only with the embedded database, so never in real data. */
export const LOCAL_TEST_USER = process.env.NODE_ENV === "development" && process.env.LOCAL_TEST_USER === "1" && !process.env.DATABASE_URL;

/** While developing, any password gets in with an email that may enter. lib/auth.ts leaves this out of production builds. */
export const openLogin = {
  id: "open-login",
  endpoints: {
    openLogin: createAuthEndpoint(OPEN_LOGIN_PATH, { method: "POST", body: z.record(z.string(), z.unknown()) }, async (ctx) => {
      const text = (key: string) => String(ctx.body[key] ?? "").trim().slice(0, 200);
      const email = text("email").toLowerCase() || "guest";
      if (!mayEnter(email)) throw new APIError("FORBIDDEN", { message: NOT_A_MEMBER, fields: { email: NOT_A_MEMBER } });
      const db = ctx.context.internalAdapter;
      let user = (await db.findUserByEmail(email))?.user;
      if (!user) {
        user = await db.createUser({ name: text("name") || email.split("@")[0] || "Guest", email, emailVerified: false }, { method: "open-login" });
        const password = await ctx.context.password.hash(text("password"));
        await db.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password });
      }
      const session = await db.createSession(user.id);
      await setSessionCookie(ctx, { session, user });
      return ctx.json({ ok: true });
    }),
  },
} satisfies BetterAuthPlugin;
