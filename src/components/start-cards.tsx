"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AGENTS } from "@/lib/agents";
import { api } from "@/lib/client";
import styles from "./dashboard.module.css";

/** Three ways to begin without writing a prompt. */
export function StartCards() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(template: "hackathon" | "blank") {
    setBusy(true);
    setError("");
    const res = await api<{ id: string }>("/api/forms", "POST", { template });
    if (res.ok) return router.push(`/forms/${res.data.id}`);
    setBusy(false);
    setError(res.error);
  }

  return (
    <>
      <div className={styles.cards}>
        <button type="button" disabled={busy} onClick={() => create("hackathon")}>
          <span className={styles.art} aria-hidden="true">
            <span className={styles.sheet}>
              <b>Your team</b>
              <i />
              <i />
              <span className={styles.check}>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m2.500 6.500 2.300 2.300 4.700-5.300" />
                </svg>
                Repository starred
              </span>
            </span>
          </span>
          <strong>Hackathon registration</strong>
          <span>Sections, a GitHub star check and referral codes, ready to edit.</span>
        </button>
        <button type="button" disabled={busy} onClick={() => create("blank")}>
          <span className={styles.art} aria-hidden="true">
            <span className={styles.sheet}>
              <b>Untitled form</b>
              <i />
              <span className={styles.add}>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                  <path d="M6 2v8M2 6h8" />
                </svg>
                Add question
              </span>
            </span>
          </span>
          <strong>Blank form</strong>
          <span>Add your own questions one at a time.</span>
        </button>
        <button type="button" onClick={() => router.push("/mcp")}>
          <span className={styles.art} aria-hidden="true">
            <span className={styles.tiles}>
              {AGENTS.map((agent) => (
                <span key={agent.id}>
                  <Image src={`/agents/${agent.id}.svg`} alt="" width={22} height={22} unoptimized />
                </span>
              ))}
            </span>
          </span>
          <strong>Connect a coding agent</strong>
          <span>Make and publish forms from the agent you already use.</span>
        </button>
      </div>
      <p role="alert" className={styles.problem}>
        {error}
      </p>
    </>
  );
}
