import type { Metadata } from "next";
import { DashboardFrame } from "@/components/dashboard-frame";
import styles from "@/components/dashboard.module.css";
import { PromptBox } from "@/components/prompt-box";
import { StartCards } from "@/components/start-cards";
import { TemplateGallery } from "@/components/template-gallery";
import { requireUser } from "@/lib/auth";
import { designOf } from "@/lib/design";
import { TEMPLATES } from "@/lib/templates";

export const metadata: Metadata = { title: "Your forms" };

// The first two already have cards above.
const templates = Object.entries(TEMPLATES)
  .slice(2)
  .map(([id, { name, about, doc }]) => ({ id, name, about, banner: designOf(doc).banner }));

export default async function Dashboard() {
  const user = await requireUser();
  return (
    <DashboardFrame user={user}>
      <h1>
        Hi {user.name.split(/\s+/)[0]}!
        <br />
        What do you need to ask?
      </h1>
      <div className={styles.prompt}>
        <PromptBox signedIn suggestions />
      </div>
      <StartCards />
      <TemplateGallery templates={templates} />
    </DashboardFrame>
  );
}
