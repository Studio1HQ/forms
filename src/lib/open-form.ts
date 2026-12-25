import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "./auth";
import { accessTo, loadForm } from "./forms";

/** For a form's pages: it doesn't exist for people who may not see it. Both lookups run at once. */
export async function openForm(id: string) {
  const [user, row] = await Promise.all([requireUser(), loadForm(id)]);
  const access = accessTo(row, user.id);
  if (!access) notFound();
  return { user, ...access };
}

/** For pages that a form's admins, who only see responses, can't open. */
export async function openEditableForm(id: string) {
  const found = await openForm(id);
  if (!found.canEdit) notFound();
  return found;
}
