import { getAuth } from "@/lib/auth";

/** Signs people in to One Forms. The route above this one checks who is answering a form. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  url.pathname = "/api/auth/callback/github";
  return (await getAuth()).handler(new Request(url, { headers: request.headers }));
}
