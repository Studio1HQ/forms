import { getFormBySlug } from "@/lib/forms";
import { allow, clientIp, readJson } from "@/lib/http";
import { isBot } from "@/lib/sources";
import { recordView } from "@/lib/views";

const done = () => new Response(null, { status: 204 });

/** Counts one view of a live form for its Insights page. ViewBeacon calls this, and it always answers the same. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  // Browsers say when another site sent the request. Only the form's own page counts views.
  const site = request.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || isBot(request.headers.get("user-agent") ?? "")) return done();

  const form = await getFormBySlug((await params).slug);
  const sent = await readJson(request, 4000);
  if (form?.status !== "live" || !sent || typeof sent !== "object") return done();
  // The address is used for this limit only. It isn't stored with the view. A campus or an event shares one address, so the limit is as wide as the one for responses.
  if (!(await allow("view", `${form.id}|${clientIp(request)}`, 300, 3600))) return done();

  try {
    await recordView(form.id, request, sent);
  } catch (error) {
    console.error("Couldn't record a view:", error);
  }
  return done();
}
