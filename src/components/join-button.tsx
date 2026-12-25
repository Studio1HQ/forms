"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function JoinButton({ token, label }: { token: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    setBusy(true);
    setError("");
    const res = await api<{ url: string }>("/api/join", "POST", { token });
    if (res.ok) return router.replace(res.data.url);
    setBusy(false);
    setError(res.error);
  }

  return (
    <div className="mt-6 text-center">
      <button type="button" className="pill pill-solid" disabled={busy} onClick={join}>
        {label}
      </button>
      <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
        {error}
      </p>
    </div>
  );
}
