import type { schema } from "@/db";
import { groupQuestions } from "@/lib/blast-people";
import { listBlasts } from "@/lib/blasts";
import { offersEmail } from "@/lib/email";
import { listReferrals, ownerPlan } from "@/lib/forms";
import { BlastPanel } from "./blast-panel";

type Props = { form: typeof schema.forms.$inferSelect; user: { name: string; email: string } };

/** Writing to the people who answered a form, for those who can change it. */
export async function BlastSection({ form, user }: Props) {
  if (!offersEmail()) return null;
  const [sent, codes, plan] = await Promise.all([listBlasts(form.id), listReferrals(form.id), ownerPlan(form.ownerId)]);
  return (
    <BlastPanel
      formId={form.id}
      about={{ form: form.doc.title, design: form.doc.design, branded: !plan.unbranded, by: user.name, from: user.email }}
      questions={groupQuestions(form.doc)}
      codes={codes.filter((code) => code.registrations > 0).map(({ id, name }) => ({ id, name }))}
      any={form.responses > 0}
      initial={sent}
    />
  );
}
