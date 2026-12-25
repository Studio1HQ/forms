"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import styles from "./dashboard.module.css";
import { AgentsArt, BlankArt, HackathonArt } from "./start-art";

/** Three ways to begin. */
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
          <HackathonArt />
          <strong>Hackathon registration</strong>
          <span>Sections, a GitHub star check and referral codes, ready to edit.</span>
        </button>
        <button type="button" disabled={busy} onClick={() => create("blank")}>
          <BlankArt />
          <strong>Blank form</strong>
          <span>Add your own questions one at a time.</span>
        </button>
        <button type="button" onClick={() => router.push("/mcp")}>
          <AgentsArt />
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
