"use client";

import Image from "next/image";
import { useState } from "react";
import { AGENTS, lightLogo } from "@/lib/agents";
import { api } from "@/lib/client";
import { CopyButton } from "./copy-button";
import styles from "./agent-setup.module.css";

type Key = { id: string; hint: string; used: string };

export function AgentSetup({ url, initialKeys }: { url: string; initialKeys: Key[] }) {
  const [agent, setAgent] = useState(AGENTS[0]);
  const [keys, setKeys] = useState(initialKeys);
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const setup = agent.setup(url, secret || "YOUR_KEY");

  async function create() {
    setBusy(true);
    setError("");
    const res = await api<{ id: string; hint: string; key: string }>("/api/keys", "POST");
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setSecret(res.data.key);
    setKeys([{ id: res.data.id, hint: res.data.hint, used: "Not used yet" }, ...keys]);
  }

  async function remove(key: Key) {
    setError("");
    const res = await api(`/api/keys/${key.id}`, "DELETE");
    if (!res.ok) return setError(res.error);
    setKeys((now) => now.filter((k) => k.id !== key.id));
    if (secret.endsWith(key.hint)) setSecret("");
  }

  return (
    <div className={styles.setup}>
      <div className={styles.agents} role="group" aria-label="Your coding agent">
        {AGENTS.map((a) => (
          <button key={a.id} type="button" aria-pressed={a.id === agent.id} onClick={() => setAgent(a)}>
            <Image src={lightLogo(a)} alt="" width={20} height={20} data-mono={(a.mono && !a.color) || undefined} unoptimized />
            {a.name}
          </button>
        ))}
      </div>
      <div className={styles.box}>
        <pre tabIndex={0}>{setup}</pre>
        <div className={styles.boxFoot}>
          <p>{secret ? "Copy it now. The key won't be shown again." : agent.where}</p>
          {secret ? (
            <CopyButton text={setup} label="Copy setup" />
          ) : (
            <button type="button" className="pill pill-solid" disabled={busy} onClick={create}>
              Create key
            </button>
          )}
        </div>
      </div>
      <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
        {error}
      </p>
      {keys.length > 0 && (
        <ul className={styles.keys} aria-label="Your keys">
          {keys.map((key) => (
            <li key={key.id}>
              <span>Key ending in {key.hint}</span>
              <span className={styles.meta}>{key.used}</span>
              <button type="button" aria-label={`Delete key ending in ${key.hint}`} onClick={() => remove(key)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
