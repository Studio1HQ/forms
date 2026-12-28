import { allow, fail, readBytes } from "@/lib/http";
import { enterOrg, type OrgContext } from "@/lib/org-request";
import { setIcon } from "@/lib/orgs";

const MAX_BYTES = 100_000;

/** Stores the organization's icon. The browser has already made it a small square JPEG. */
export async function POST(request: Request, context: OrgContext) {
  const { stop, org, user } = await enterOrg(request, context, "manageOrg");
  if (stop) return stop;
  if (!(await allow("org-icon", user.id, 30, 3600))) return fail(429, "Too many uploads. Try again later.");
  const bytes = await readBytes(request, MAX_BYTES);
  if (!bytes) return fail(413, "This picture is too large.");
  if (bytes.subarray(0, 3).toString("hex") !== "ffd8ff") return fail(400, "Choose a JPG, PNG, WebP or SVG picture.");
  await setIcon(org.id, bytes);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request, context: OrgContext) {
  const { stop, org } = await enterOrg(request, context, "manageOrg");
  if (stop) return stop;
  await setIcon(org.id, null);
  return Response.json({ ok: true });
}
