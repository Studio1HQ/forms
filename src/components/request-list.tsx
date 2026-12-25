"use client";

import { useState } from "react";
import { api } from "@/lib/client";

type Request = { id: string; name: string; email: string; company: string; companySize: string; jobTitle: string; focus: string; purpose: string; asked: string };

/** People who asked for an account. */
export function RequestList({ initial }: { initial: Request[] }) {
  const [requests, setRequests] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove(id: string) {
    setBusy(true);
    setError("");
    const res = await api(`/api/access/${id}`, "DELETE");
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setRequests(requests.filter((r) => r.id !== id));
  }

  if (requests.length === 0) return <p className="mt-4 text-dim">No one has asked for access yet.</p>;
  return (
    <>
      <p role="alert" className="mt-4 text-sm text-bad empty:hidden">
        {error}
      </p>
      <ul className="mt-6 border-t border-hair text-sm">
        {requests.map((r) => (
          <li key={r.id} className="border-b border-hair py-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1 basis-56 [overflow-wrap:anywhere]">
                <p className="font-medium">{r.name}</p>
                <p className="text-dim">{[r.email, r.asked].join(" · ")}</p>
                <p className="text-dim">{[r.jobTitle, r.company, r.companySize && `${r.companySize} people`, r.focus].filter(Boolean).join(" · ")}</p>
                {r.purpose && <p className="mt-2 whitespace-pre-line">{r.purpose}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <a className="pill pill-solid" href={`mailto:${r.email}`}>
                  Email
                </a>
                <button type="button" className="pill text-bad" disabled={busy} onClick={() => remove(r.id)}>
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
