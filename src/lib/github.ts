import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export type StarResult = "starred" | "not_starred" | "no_user" | "unavailable";

/** A small first request, since a new star is at the top, then full pages for older stars. */
const REQUESTS = [{ size: 20, page: 1 }, ...Array.from({ length: 10 }, (_, i) => ({ size: 100, page: i + 1 }))];

/** Confirmed stars, so checking and then submitting asks GitHub once. */
const confirmed = new Map<string, number>();
const CONFIRMED_MS = 10 * 60_000;

function github(path: string) {
  const token = process.env.GITHUB_TOKEN;
  return fetch(`https://api.github.com${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "one-forms",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  });
}

/**
 * Says in the logs why GitHub refused. Without GITHUB_TOKEN it allows 60 requests an hour for each address,
 * and on Cloudflare that address is shared with other sites, so the allowance is usually already used up.
 */
function refused(res: Response) {
  const spent = res.headers.get("x-ratelimit-remaining") === "0" || res.status === 429;
  const why = spent ? (process.env.GITHUB_TOKEN ? "the token's hourly limit is used up" : "the hourly limit without a token is used up: set GITHUB_TOKEN") : "check GITHUB_TOKEN if it is 401";
  console.error(`GitHub refused a star check: HTTP ${res.status}, ${why}`);
}

/** Resolves a repository to its current name, following renames. */
export async function findRepo(repo: string): Promise<{ status: "ok"; name: string } | { status: "missing" | "unavailable" }> {
  try {
    const res = await github(`/repos/${repo}`);
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) {
      refused(res);
      return { status: "unavailable" };
    }
    const body = (await res.json()) as { full_name: string; private: boolean };
    return body.private ? { status: "missing" } : { status: "ok", name: body.full_name };
  } catch {
    return { status: "unavailable" };
  }
}

/**
 * Reads the user's public stars, newest first. Someone who has just starred the
 * repository is found by the first request, so a check that follows "not starred" reads only that one.
 */
export async function checkStar(username: string, repo: string, newestOnly = false): Promise<StarResult> {
  const wanted = repo.toLowerCase();
  const key = `${username.toLowerCase()} ${wanted}`;
  if ((confirmed.get(key) ?? 0) > Date.now()) return "starred";
  try {
    for (const { size, page } of newestOnly ? REQUESTS.slice(0, 1) : REQUESTS) {
      const res = await github(
        `/users/${encodeURIComponent(username)}/starred?sort=created&direction=desc&per_page=${size}&page=${page}`,
      );
      if (res.status === 404) return "no_user";
      if (!res.ok) {
        refused(res);
        return "unavailable";
      }
      const stars = (await res.json()) as { full_name: string }[];
      if (stars.some((r) => r.full_name.toLowerCase() === wanted)) {
        if (confirmed.size > 5000) confirmed.clear();
        confirmed.set(key, Date.now() + CONFIRMED_MS);
        return "starred";
      }
      if (stars.length < size) return "not_starred";
    }
    return "not_starred";
  } catch (error) {
    console.error("GitHub star check failed:", error);
    return "unavailable";
  }
}

export function starMessage(result: StarResult, username: string, repo: string): string {
  switch (result) {
    case "starred":
      return `${username} has already starred ${repo}.`;
    case "not_starred":
      return `${username} hasn't starred ${repo} yet. Star it on GitHub, then come back: it is checked again for you.`;
    case "no_user":
      return `There is no GitHub user called ${username}.`;
    case "unavailable":
      return "GitHub isn't answering right now. Wait a minute, then try again.";
  }
}

/* ---- Proving who the respondent is, when a GitHub OAuth app is configured ---- */

export const githubSignInEnabled = () =>
  Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && process.env.APP_SECRET);

const IDENTITY_COOKIE = "github_identity";
const IDENTITY_SECONDS = 2 * 3600;

const sign = (payload: string) => createHmac("sha256", process.env.APP_SECRET!).update(payload).digest("base64url");

/** Signed proof of who someone is on GitHub. Inside other sites browsers block our cookies, so the form carries it instead. */
export async function rememberGithubLogin(login: string) {
  const payload = `${login}.${Date.now() + IDENTITY_SECONDS * 1000}`;
  const proof = `${payload}.${sign(payload)}`;
  (await cookies()).set(IDENTITY_COOKIE, proof, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: IDENTITY_SECONDS,
  });
  return proof;
}

export async function provenGithubLogin(proof?: string): Promise<string | null> {
  if (!githubSignInEnabled()) return null;
  const [login, expires, signature] = (proof || (await cookies()).get(IDENTITY_COOKIE)?.value || "").split(".");
  if (!login || !expires || !signature) return null;
  const expected = Buffer.from(sign(`${login}.${expires}`));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return Number(expires) > Date.now() ? login : null;
}

export const appOrigin = (request: Request) => process.env.APP_URL?.replace(/\/+$/, "") || new URL(request.url).origin;
