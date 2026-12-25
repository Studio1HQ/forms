import { getAuth } from "@/lib/auth";
import { LOCAL_TEST_USER, OPEN_LOGIN_PATH } from "@/lib/open-login";

/** Logs in the test user of "npm run dev:local". Anywhere else this address doesn't exist. */
export async function GET(request: Request) {
  if (!LOCAL_TEST_USER) return new Response(null, { status: 404 });
  const { origin } = new URL(request.url);
  const login = await (await getAuth()).handler(
    new Request(`${origin}/api/auth${OPEN_LOGIN_PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, host: new URL(origin).host },
      body: JSON.stringify({ name: "Test User", email: "local-test@studio1hq.com", password: "local-test-user" }),
    }),
  );
  if (!login.ok) return login;
  const response = new Response(null, { status: 307, headers: { location: "/dashboard", "cache-control": "no-store" } });
  for (const cookie of login.headers.getSetCookie()) response.headers.append("set-cookie", cookie);
  return response;
}
