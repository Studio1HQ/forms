import { DashboardFrame } from "@/components/dashboard-frame";
import { FormInfo } from "@/components/form-info";
import { statusNow } from "@/lib/form";
import { openForm } from "@/lib/open-form";

/** The sidebar around a form's tabs. It stays in place when changing tabs, so only the tab itself loads. */
export default async function FormLayout({ params, children }: LayoutProps<"/forms/[id]">) {
  const { id } = await params;
  const { user, form, canEdit } = await openForm(id);
  return (
    <DashboardFrame user={user} flush>
      <FormInfo value={{ id: form.id, slug: form.slug, title: form.doc.title, status: statusNow(form), canEdit, responses: form.responses }}>{children}</FormInfo>
    </DashboardFrame>
  );
}
