"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { CopyButton } from "./copy-button";

type Request = { id: string; name: string; email: string; company: string; companySize: string; jobTitle: string; focus: string; purpose: string; invited: boolean; asked: string };

/** People who asked for an account. Inviting someone makes a link to send them. */
export function RequestList({ origin, initial }: { origin: string; initial: Request[] }) {
  const [requests, setRequests] = useState(initial);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function invite(id: string) {
    setBusy(true);
    setError("");
    const res = await api<{ code: string }>(`/api/access/${id}`, "POST");
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setLinks({ ...links, [id]: `${origin}/signup?invite=${res.data.code}` });
    setRequests(requests.map((r) => (r.id === id ? { ...r, invited: true } : r)));
  }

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
                <button type="button" className={`pill ${r.invited ? "" : "pill-solid"}`} disabled={busy} onClick={() => invite(r.id)}>
                  {r.invited ? "New link" : "Invite"}
                </button>
                <button type="button" className="pill text-bad" disabled={busy} onClick={() => remove(r.id)}>
                  {r.invited ? "Remove" : "Decline"}
                </button>
              </div>
            </div>
            {links[r.id] ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3 pl-4">
                <p className="min-w-0 flex-1 basis-48 break-all">{links[r.id]}</p>
                <CopyButton text={links[r.id]} label="Copy link" />
                <p className="basis-full text-dim">Send this to {r.name}. It works only with {r.email}, and is shown only now.</p>
              </div>
            ) : (
              r.invited && <p className="mt-2 text-good">Invited</p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
