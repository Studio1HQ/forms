import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DashboardFrame } from "@/components/dashboard-frame";
import { Editor } from "@/components/editor";
import { requireUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/forms";
import { githubSignInEnabled } from "@/lib/github";

export const metadata: Metadata = { title: "Edit form" };

export default async function EditForm({ params }: PageProps<"/forms/[id]">) {
  const user = await requireUser();
  const form = await getOwnedForm((await params).id, user.id);
  if (!form) notFound();
  return (
    <DashboardFrame user={user} flush>
      <Editor
        id={form.id}
        slug={form.slug}
        initialDoc={form.doc}
        initialStatus={form.status}
        initialSuggestions={form.suggestions}
        githubSignIn={githubSignInEnabled()}
      />
    </DashboardFrame>
  );
}
