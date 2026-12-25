"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function JoinButton({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    setBusy(true);
    setError("");
    const res = await api<{ id: string }>("/api/join", "POST", { token });
    if (res.ok) return router.replace(`/forms/${res.data.id}/responses`);
    setBusy(false);
    setError(res.error);
  }

  return (
    <div className="mt-6 text-center">
      <button type="button" className="pill pill-solid" disabled={busy} onClick={join}>
        See responses
      </button>
      <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
        {error}
      </p>
    </div>
  );
}
