import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Editor } from "@/components/editor";
import { ownerPlan } from "@/lib/forms";
import { githubSignInEnabled } from "@/lib/github";
import { hasPublished } from "@/lib/onboarding";
import { openForm } from "@/lib/open-form";

export const metadata: Metadata = { title: "Edit form" };

export default async function EditForm({ params, searchParams }: PageProps<"/forms/[id]">) {
  const { user, form, own, canEdit, canDelete } = await openForm((await params).id);
  if (!canEdit) redirect(`/forms/${form.id}/responses`);
  const { view } = await searchParams;
  const [plan, published] = await Promise.all([own ? user.plan : ownerPlan(form.ownerId).then((owner) => owner.id), hasPublished(user.id)]);
  return (
    <Editor
      id={form.id}
      slug={form.slug}
      initialTab={view === "design" || view === "settings" ? view : "questions"}
      initialDoc={form.doc}
      initialStatus={form.status}
      initialSuggestions={form.suggestions}
      initialVersion={form.version}
      canDelete={canDelete}
      // The plan of whoever made the form decides what it can do.
      plan={plan}
      tips={!published}
      fix={view === "fix"}
      githubSignIn={githubSignInEnabled()}
    />
  );
}
