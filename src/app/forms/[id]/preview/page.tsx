import type { Metadata } from "next";
import { FormStage } from "@/components/form-stage";
import { FormView } from "@/components/form-view";
import { designOf } from "@/lib/design";
import { ownerPlan } from "@/lib/forms";
import { githubSignInEnabled } from "@/lib/github";
import { openEditableForm } from "@/lib/open-form";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

/** The form as respondents see it, before or after it is published. Nothing is sent. */
export default async function Preview({ params }: PageProps<"/forms/[id]/preview">) {
  const { form } = await openEditableForm((await params).id);
  const { unbranded, doneLink } = await ownerPlan(form.ownerId);
  return (
    <FormStage design={designOf(form.doc)} page branded={!unbranded}>
      <main className="m-auto w-full">
        <FormView doc={form.doc} slug={null} doneLink={doneLink} github={{ signIn: githubSignInEnabled(), login: null }} />
      </main>
    </FormStage>
  );
}
