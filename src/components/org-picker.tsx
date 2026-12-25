"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

type Props = { formId: string; current: string | null; orgs: { id: string; name: string }[] };

/** Which organization a form is in. Only the person who made the form sees this. */
export function OrgPicker({ formId, current, orgs }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function move(to: string) {
    setBusy(true);
    setError("");
    const res = await (to ? api(`/api/orgs/${to}/forms`, "POST", { formId }) : api(`/api/orgs/${current}/forms`, "DELETE", { formId }));
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.refresh();
  }

  return (
    <section>
      <h2 className="text-lg font-medium">Organization</h2>
      <p className="mt-1 text-sm text-dim">Everyone in it can see the form and its responses. Its editors, admins and owners can change and publish it.</p>
      {orgs.length > 0 ? (
        <select className="control mt-3 max-w-sm" aria-label="Organization" disabled={busy} value={current ?? ""} onChange={(e) => move(e.target.value)}>
          <option value="">None</option>
          {orgs.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      ) : (
        <Link href="/settings/organization" className="pill mt-3">
          Create an organization
        </Link>
      )}
      <p role="alert" className="mt-2 text-sm text-bad empty:hidden">
        {error}
      </p>
    </section>
  );
}
