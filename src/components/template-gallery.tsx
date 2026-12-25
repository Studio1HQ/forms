"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Banner } from "./art";
import styles from "./templates.module.css";

export type TemplateCard = { id: string; name: string; about: string; banner: string };

/** Ready-made forms. Pressing one makes a copy and opens it in the editor. */
export function TemplateGallery({ templates }: { templates: TemplateCard[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(template: string) {
    setBusy(true);
    setError("");
    const res = await api<{ id: string }>("/api/forms", "POST", { template });
    if (res.ok) return router.push(`/forms/${res.data.id}`);
    setBusy(false);
    setError(res.error);
  }

  return (
    <section className={styles.gallery} aria-labelledby="templates">
      <h2 id="templates">Start from a template</h2>
      <p role="alert" className="text-sm text-bad empty:hidden">
        {error}
      </p>
      <div>
        {templates.map((t) => (
          <button key={t.id} type="button" disabled={busy} onClick={() => create(t.id)}>
            <span className={styles.page} aria-hidden="true">
              <Banner id={t.banner} />
              <i />
              <i />
              <i />
            </span>
            <strong>{t.name}</strong>
            <span>{t.about}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
