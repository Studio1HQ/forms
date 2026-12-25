import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DashboardFrame } from "@/components/dashboard-frame";
import { Editor } from "@/components/editor";
import { requireUser } from "@/lib/auth";
import { getReadableForm } from "@/lib/forms";
import { githubSignInEnabled } from "@/lib/github";

export const metadata: Metadata = { title: "Edit form" };

export default async function EditForm({ params }: PageProps<"/forms/[id]">) {
  const user = await requireUser();
  const found = await getReadableForm((await params).id, user.id);
  if (!found) notFound();
  const { form, owner } = found;
  if (!owner) redirect(`/forms/${form.id}/responses`);
  return (
    <DashboardFrame user={user} flush>
      <Editor
        id={form.id}
        slug={form.slug}
        initialDoc={form.doc}
        initialStatus={form.status}
        initialSuggestions={form.suggestions}
        plan={user.plan}
        githubSignIn={githubSignInEnabled()}
      />
    </DashboardFrame>
  );
}
