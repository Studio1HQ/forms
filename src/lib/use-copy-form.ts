"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "./client";

/** Copies a form and opens the copy. "copying" lasts until the copy is on the screen. */
export function useCopyForm() {
  const router = useRouter();
  const [opening, open] = useTransition();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");

  async function copy(id: string) {
    setSending(true);
    setProblem("");
    const res = await api<{ id: string }>(`/api/forms/${id}/copy`, "POST");
    setSending(false);
    if (!res.ok) return setProblem(res.error);
    open(() => router.push(`/forms/${res.data.id}`));
  }
  return { copy, copying: sending || opening, problem, forget: () => setProblem("") };
}
