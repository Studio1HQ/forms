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
 * Reads the user's public stars, newest first, and says for each repository whether it is among them.
 * Someone who has just starred a repository is found by the first request, so a check that follows
 * "not starred" reads only that one.
 */
export async function checkStars(username: string, repos: string[], newestOnly = false): Promise<StarResult[]> {
  const key = (repo: string) => `${username.toLowerCase()} ${repo.toLowerCase()}`;
  const results = new Map<string, StarResult>();
  const wanted = new Set<string>();
  for (const repo of repos) {
    if ((confirmed.get(key(repo)) ?? 0) > Date.now()) results.set(repo.toLowerCase(), "starred");
    else wanted.add(repo.toLowerCase());
  }
  /** Everything still looked for gets this answer. */
  const rest = (result: StarResult) => repos.map((repo) => results.get(repo.toLowerCase()) ?? result);
  try {
    for (const { size, page } of newestOnly ? REQUESTS.slice(0, 1) : REQUESTS) {
      if (!wanted.size) break;
      const res = await github(
        `/users/${encodeURIComponent(username)}/starred?sort=created&direction=desc&per_page=${size}&page=${page}`,
      );
      if (res.status === 404) return repos.map(() => "no_user");
      if (!res.ok) {
        refused(res);
        return rest("unavailable");
      }
      const stars = (await res.json()) as { full_name: string }[];
      for (const { full_name } of stars) {
        const name = full_name.toLowerCase();
        if (!wanted.delete(name)) continue;
        results.set(name, "starred");
        if (confirmed.size > 5000) confirmed.clear();
        confirmed.set(key(name), Date.now() + CONFIRMED_MS);
      }
      if (stars.length < size) break;
    }
    return rest("not_starred");
  } catch (error) {
    console.error("GitHub star check failed:", error);
    return rest("unavailable");
  }
}

export const checkStar = async (username: string, repo: string, newestOnly = false) => (await checkStars(username, [repo], newestOnly))[0];

/** One answer for a whole star check: what is wrong first, and "starred" only if every repository is. */
export function overall(results: StarResult[]): StarResult {
  return (["no_user", "not_starred", "unavailable"] as const).find((result) => results.includes(result)) ?? "starred";
}

const listed = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

/** What to tell the person. "results" and "repos" are in the same order. */
export function starsMessage(results: StarResult[], username: string, repos: string[]): string {
  const missing = repos.filter((_, i) => results[i] === "not_starred");
  switch (overall(results)) {
    case "starred":
      return `${username} has already starred ${repos.length === 1 ? repos[0] : repos.length === 2 ? "both repositories" : `all ${repos.length} repositories`}.`;
    case "not_starred":
      return missing.length === 1
        ? `${username} hasn't starred ${missing[0]} yet. Star it on GitHub, then come back: it is checked again for you.`
        : `${username} hasn't starred ${listed(missing)} yet. Star them on GitHub, then come back: they are checked again for you.`;
    case "no_user":
      return `There is no GitHub user called ${username}.`;
    case "unavailable":
      return "GitHub isn't answering right now. Wait a minute, then try again.";
  }
}

export const starMessage = (result: StarResult, username: string, repo: string) => starsMessage([result], username, [repo]);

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
