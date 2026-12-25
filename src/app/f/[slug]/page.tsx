import { notFound } from "next/navigation";
import { FormStage } from "@/components/form-stage";
import { PublicForm, formMetadata } from "@/components/public-form";
import { designOf } from "@/lib/design";
import { getFormBySlug, ownerPlan } from "@/lib/forms";

export const generateMetadata = async ({ params }: PageProps<"/f/[slug]">) => formMetadata((await params).slug);

export default async function FormPage({ params, searchParams }: PageProps<"/f/[slug]">) {
  const { slug } = await params;
  const form = await getFormBySlug(slug);
  if (!form) notFound();
  return (
    <FormStage design={designOf(form.doc)} page branded={!(await ownerPlan(form.ownerId)).unbranded}>
      <main className="m-auto w-full">
        <PublicForm slug={slug} query={await searchParams} />
      </main>
    </FormStage>
  );
}
