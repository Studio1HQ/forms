import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appOrigin, githubSignInEnabled, rememberGithubLogin } from "@/lib/github";
import { fail } from "@/lib/http";

async function fetchLogin(code: string, redirectUri: string): Promise<string | null> {
  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: redirectUri,
      }),
    });
    const { access_token: token } = (await tokenRes.json()) as { access_token?: string };
    if (!token) return null;
    const userRes = await fetch("https://api.github.com/user", {
      headers: { authorization: `Bearer ${token}`, "user-agent": "one-forms" },
    });
    if (!userRes.ok) return null;
    return ((await userRes.json()) as { login: string }).login;
  } catch (error) {
    console.error("GitHub sign-in failed:", error);
    return null;
  }
}

/** Hands the result to the form that opened this window. Only our own pages can receive it. */
function closePopup(result: { source: string; login: string | null; proof: string }) {
  const message = JSON.stringify(result).replace(/</g, "\\u003c");
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>GitHub</title><p>You can close this window.</p><script>window.opener?.postMessage(${message}, location.origin);window.close()</script>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}

export async function GET(request: Request) {
  if (!githubSignInEnabled()) return fail(404, "GitHub sign-in isn't set up.");
  const query = new URL(request.url).searchParams;
  const jar = await cookies();
  const [state, slug, ref, popup] = (jar.get("github_state")?.value ?? "").split(".");
  jar.delete({ name: "github_state", path: "/api/github" });
  if (!state || !slug || state !== query.get("state")) {
    return fail(400, "This sign-in link has expired. Go back to the form and choose Continue with GitHub again.");
  }

  const code = query.get("code");
  const login = code ? await fetchLogin(code, `${appOrigin(request)}/api/github/callback`) : null;
  const proof = login ? await rememberGithubLogin(login) : "";
  if (popup) return closePopup({ source: "one-forms-github", login, proof });
  // Only the username is kept; the access token is discarded here.
  const back = new URLSearchParams({ ...(ref && { ref }), ...(!login && { github: "failed" }) });
  redirect(`/f/${slug}${back.size ? `?${back}` : ""}`);
}
