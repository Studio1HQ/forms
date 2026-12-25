import { eq } from "drizzle-orm";
import { DashboardFrame } from "@/components/dashboard-frame";
import { FormInfo } from "@/components/form-info";
import { schema } from "@/db";
import { isUuid } from "@/lib/forms";
import { openForm } from "@/lib/open-form";
import { countResponses } from "@/lib/response-rows";

/** The sidebar around a form's tabs. It stays in place when changing tabs, so only the tab itself loads. */
export default async function FormLayout({ params, children }: LayoutProps<"/forms/[id]">) {
  const { id } = await params;
  const [{ user, form, canEdit }, responses] = await Promise.all([openForm(id), isUuid(id) ? countResponses(eq(schema.submissions.formId, id)) : 0]);
  return (
    <DashboardFrame user={user} flush>
      <FormInfo value={{ id: form.id, slug: form.slug, title: form.doc.title, status: form.status, canEdit, responses }}>{children}</FormInfo>
    </DashboardFrame>
  );
}
