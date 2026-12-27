import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { coverPicture, designOf } from "@/lib/design";
import { endedBy, statusNow } from "@/lib/form";
import { findReferral, getFormBySlug, ownerPlan } from "@/lib/forms";
import { githubSignInEnabled, provenGithubLogin } from "@/lib/github";
import { plainBlocks } from "@/lib/links";
import styles from "./form.module.css";
import { FormSheet } from "./form-sheet";
import { FormView } from "./form-view";
import { ViewBeacon } from "./view-beacon";

type Query = Record<string, string | string[] | undefined>;

export async function formMetadata(slug: string): Promise<Metadata> {
  const form = await getFormBySlug(slug);
  if (!form || form.status === "draft") return { title: "Form not found" };
  const title = form.doc.title;
  const description = plainBlocks(form.doc.intro).slice(0, 200) || undefined;
  const picture = coverPicture(designOf(form.doc));
  return { title: { absolute: title }, description, openGraph: { title, description, ...(picture && { images: [{ ...picture, alt: title }] }) }, robots: { index: false } };
}

/** A published form, on its own page or inside another site. */
export async function PublicForm({ slug, query, embed = false }: { slug: string; query: Query; embed?: boolean }) {
  const form = await getFormBySlug(slug);
  if (!form || form.status === "draft") notFound();

  const { unbranded, doneLink } = await ownerPlan(form.ownerId);
  if (statusNow(form) === "closed") {
    return (
      <FormSheet design={designOf(form.doc)} embed={embed} branded={!unbranded}>
        <div className={styles.done}>
          <h1 className={styles.title}>{form.doc.title}</h1>
          <p>{endedBy(form) === "limit" ? "This form is full and no longer takes responses." : "This form has closed and no longer takes responses."}</p>
        </div>
      </FormSheet>
    );
  }

  const referral = typeof query.ref === "string" ? await findReferral(form.id, query.ref) : null;
  return (
    <>
      <ViewBeacon slug={form.slug} embed={embed} />
      <FormView
        doc={form.doc}
        slug={form.slug}
        embed={embed}
        branded={!unbranded}
        doneLink={doneLink}
        github={{ signIn: githubSignInEnabled(), login: await provenGithubLogin() }}
        referral={referral?.code}
        notice={query.github === "failed" ? "GitHub sign-in didn't finish. Try again." : undefined}
      />
    </>
  );
}
