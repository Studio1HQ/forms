"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { STATUSES, kindLabel, type RequestStatus } from "@/lib/requests";
import styles from "./dashboard.module.css";

type Item = { id: string; kind: string; details: string; status: RequestStatus; reply: string; name: string; email: string; plan: string; asked: string };

function Request({ item }: { item: Item }) {
  const [status, setStatus] = useState(item.status);
  const [reply, setReply] = useState(item.reply);
  const [saved, setSaved] = useState(item.reply);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(next: RequestStatus) {
    setBusy(true);
    setNote("");
    const res = await api(`/api/requests/${item.id}`, "PATCH", { status: next, reply });
    setBusy(false);
    if (!res.ok) return setNote(res.error);
    setStatus(next);
    setSaved(reply);
    setNote("Saved");
  }

  return (
    <li>
      <div className={styles.requestTop}>
        <h2>{kindLabel(item.kind)}</h2>
        <span>{item.plan}</span>
      </div>
      <p className="text-dim">
        {item.name} · <a href={`mailto:${item.email}`}>{item.email}</a> · {item.asked}
      </p>
      <p className={styles.details}>{item.details}</p>
      <textarea className="control" rows={2} maxLength={4000} aria-label={`Reply to ${item.name}`} placeholder="Write a reply" value={reply} onChange={(e) => setReply(e.target.value)} />
      <div className={styles.sendRow}>
        <select className="control" aria-label="Status" value={status} disabled={busy} onChange={(e) => save(e.target.value as RequestStatus)}>
          {Object.entries(STATUSES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <button type="button" className="pill pill-solid" disabled={busy || reply === saved} onClick={() => save(status)}>
          Send reply
        </button>
        <p role="status">{note}</p>
      </div>
    </li>
  );
}

/** What customers asked Studio1 for. */
export function CustomerRequests({ items }: { items: Item[] }) {
  if (!items.length) return <p className="mt-4 text-dim">No one has asked for anything yet.</p>;
  return (
    <ul className={styles.requests}>
      {items.map((item) => (
        <Request key={item.id} item={item} />
      ))}
    </ul>
  );
}
