import { z } from "zod";
import { getUser } from "@/lib/auth";
import { addToSheet, connectSheet, connectSlack, disconnect, listConnections, testSlack } from "@/lib/connections";
import { getEditableForm } from "@/lib/forms";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";

type Context = { params: Promise<{ id: string }> };

const kind = z.enum(["slack", "sheets"]);

/** The form, for someone who can change it. */
async function open({ params }: Context) {
  const user = await getUser();
  if (!user) return fail(401, "Your session has ended. Log in again.");
  const form = await getEditableForm((await params).id, user.id);
  return form ? { form, user } : fail(404, "This form doesn't exist.");
}

/** What is asked about it: which connection, and the link of a new one. */
async function change<T extends z.ZodType>(request: Request, context: Context, body: T) {
  if (!isSameOrigin(request)) return fail(403, "Request blocked.");
  const found = await open(context);
  if (found instanceof Response) return found;
  const parsed = body.safeParse(await readJson(request, 5000));
  return parsed.success ? { ...found, asked: parsed.data } : fail(400, "Check the link, then try again.");
}

const show = async (formId: string) => Response.json(await listConnections(formId), { headers: { "cache-control": "private, no-store" } });

export async function GET(_request: Request, context: Context) {
  const found = await open(context);
  return found instanceof Response ? found : show(found.form.id);
}

/** Connects a Slack channel or a spreadsheet, instead of the one before. */
export async function PUT(request: Request, context: Context) {
  const found = await change(request, context, z.object({ kind, link: z.string().max(2000) }));
  if (found instanceof Response) return found;
  const { form, user, asked } = found;
  if (!(await allow("connect", user.id, 30, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const origin = await siteOrigin();
  const result = asked.kind === "slack" ? await connectSlack(form, user.id, asked.link, origin) : await connectSheet(form, user.id, asked.link);
  if ("problem" in result) return fail(422, result.problem);
  // The responses so far. What doesn't fit in the time is added when the page asks for more.
  if (asked.kind === "sheets") await addToSheet(form, origin);
  return show(form.id);
}

/** Posts a test to the Slack channel, or adds the responses that aren't in the spreadsheet yet. */
export async function POST(request: Request, context: Context) {
  const found = await change(request, context, z.object({ kind }));
  if (found instanceof Response) return found;
  const { form, user, asked } = found;
  const slack = asked.kind === "slack";
  if (!(await allow(slack ? "slack-test" : "sheet-sync", user.id, slack ? 10 : 200, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  // What went wrong, if anything, is kept with the connection, and shown.
  await (slack ? testSlack : addToSheet)(form, await siteOrigin());
  return show(form.id);
}

export async function DELETE(request: Request, context: Context) {
  const found = await change(request, context, z.object({ kind }));
  if (found instanceof Response) return found;
  await disconnect(found.form.id, found.asked.kind);
  return show(found.form.id);
}
