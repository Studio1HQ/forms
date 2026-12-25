import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormStage } from "@/components/form-stage";
import { FormView } from "@/components/form-view";
import { requireUser } from "@/lib/auth";
import { designOf } from "@/lib/design";
import { getOwnedForm } from "@/lib/forms";
import { githubSignInEnabled } from "@/lib/github";
import { planOf } from "@/lib/plans";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

/** The form as respondents see it, before or after it is published. Nothing is sent. */
export default async function Preview({ params }: PageProps<"/forms/[id]/preview">) {
  const user = await requireUser();
  const form = await getOwnedForm((await params).id, user.id);
  if (!form) notFound();
  const { unbranded, doneLink } = planOf(user.plan);
  return (
    <FormStage design={designOf(form.doc)} page branded={!unbranded}>
      <main className="m-auto w-full">
        <FormView doc={form.doc} slug={null} doneLink={doneLink} github={{ signIn: githubSignInEnabled(), login: null }} />
      </main>
    </FormStage>
  );
}
