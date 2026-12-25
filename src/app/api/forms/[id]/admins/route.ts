import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { addAdmin, listAdmins, removeAdmin, renewAdminLink } from "@/lib/admins";
import { getUser } from "@/lib/auth";
import { emailLater } from "@/lib/email";
import { viewerAdded } from "@/lib/email-templates";
import { getEditableForm } from "@/lib/forms";
import { allow, fail, isSameOrigin, readJson } from "@/lib/http";
import { siteOrigin } from "@/lib/origin";

type Context = { params: Promise<{ id: string }> };

/** A form's viewers, which the code calls admins, can't manage who else is one. */
async function editable(request: Request, { params }: Context) {
  if (!isSameOrigin(request)) return { stop: fail(403, "Request blocked.") };
  const user = await getUser();
  if (!user) return { stop: fail(401, "Your session has ended. Log in again.") };
  const form = await getEditableForm((await params).id, user.id);
  return form ? { form, user } : { stop: fail(404, "This form doesn't exist.") };
}

const person = z.object({ email: z.string().trim().toLowerCase().pipe(z.email("Enter an email address like name@example.com.")) });

/** Adds someone who already has an account. Everyone else uses the link. */
export async function POST(request: Request, context: Context) {
  const { stop, form, user } = await editable(request, context);
  if (stop) return stop;
  const parsed = person.safeParse(await readJson(request));
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  const { email } = parsed.data;
  if (email === user.email) return fail(400, "You can open this form already.");
  if (!(await allow("admins", user.id, 60, 3600))) return fail(429, "Too many attempts. Try again in an hour.");
  const [found] = await (await getDb()).select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (!found) return fail(404, "No account uses this email yet. Send them the viewer link instead.");
  if (await getEditableForm(form.id, found.id)) return fail(400, "This person can open the form already.");
  const problem = await addAdmin(form.id, found.id);
  if (problem) return fail(422, problem);
  // Someone could be added and removed over and over.
  if (await allow("viewer-email", `${form.id}|${email}`, 3, 86_400)) {
    emailLater(email, viewerAdded({ form: form.doc.title, design: form.doc.design, by: user.name, url: `${await siteOrigin()}/forms/${form.id}/responses` }), { replyTo: user.email });
  }
  return Response.json({ admins: await listAdmins(form.id) });
}

/** Makes a new link. */
export async function PUT(request: Request, context: Context) {
  const { stop, form } = await editable(request, context);
  return stop ?? Response.json({ token: await renewAdminLink(form.id) });
}

export async function DELETE(request: Request, context: Context) {
  const { stop, form } = await editable(request, context);
  if (stop) return stop;
  const parsed = z.object({ userId: z.uuid() }).safeParse(await readJson(request));
  if (!parsed.success) return fail(400, "Choose who to remove.");
  return Response.json({ token: await removeAdmin(form.id, parsed.data.userId) });
}
