"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";

const PENDING = "pending-prompt";

const IDEAS = [
  {
    name: "Hackathon registration",
    prompt:
      "Registration for a weekend hackathon, in sections: about you, your team, your project. Collect name, email, college and experience level, check that each person has starred our GitHub repository, and ask for a referral code.",
  },
  { name: "Event sign-up", prompt: "Sign-up for a one-day community event. Collect name, email, company, role and dietary requirements." },
  { name: "Feedback survey", prompt: "A short feedback survey for people who attended our event. If someone rates it poorly, ask why." },
  { name: "Job application", prompt: "A job application for a software engineer. Collect contact details, experience, a portfolio link and availability." },
];

export function PromptBox({ signedIn, suggestions = false }: { signedIn: boolean; suggestions?: boolean }) {
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState<"" | "ai" | "blank">("");
  const [error, setError] = useState("");

  // Bring back what was typed on the home page before signing up.
  useEffect(() => {
    if (!signedIn) return;
    try {
      const pending = sessionStorage.getItem(PENDING);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage can't be read while server rendering
      if (pending) setPrompt((now) => now || pending);
    } catch {}
  }, [signedIn]);

  async function create(kind: "ai" | "blank") {
    if (busy || (kind === "ai" && !prompt.trim())) return;
    if (!signedIn) {
      try {
        sessionStorage.setItem(PENDING, prompt);
      } catch {}
      return router.push("/signup");
    }
    setBusy(kind);
    setError("");
    const res = await api<{ id: string }>("/api/forms", "POST", kind === "ai" ? { prompt } : { template: kind });
    if (!res.ok) {
      setBusy("");
      setError(res.error);
      return;
    }
    try {
      sessionStorage.removeItem(PENDING);
    } catch {}
    router.push(`/forms/${res.data.id}`);
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create("ai");
        }}
      >
        <label htmlFor="prompt" className="sr-only">
          Describe the form you need
        </label>
        <textarea
          ref={box}
          id="prompt"
          rows={3}
          maxLength={8000}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              create("ai");
            }
          }}
          placeholder="Describe the form you need"
          className="block w-full resize-none bg-transparent focus:outline-none"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <button
            type="button"
            data-plus
            aria-label="Start a blank form"
            title="Start a blank form"
            disabled={Boolean(busy)}
            onClick={() => create("blank")}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M9 3v12M3 9h12" />
            </svg>
          </button>
          <button
            className="pill pill-solid ml-auto"
            aria-label={busy ? undefined : "Create form"}
            data-empty={!prompt.trim() || undefined}
            disabled={!prompt.trim() || Boolean(busy)}
          >
            {busy === "ai" ? "Writing your form…" : prompt.trim() && "Create form"}
            {!busy && (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
              </svg>
            )}
          </button>
        </div>
      </form>
      <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
        {error}
      </p>
      {suggestions && (
        <>
          <div data-ideas className="mt-4 flex flex-wrap justify-center gap-2">
            {IDEAS.map((idea) => (
              <button
                key={idea.name}
                type="button"
                className="pill"
                onClick={() => {
                  setPrompt(idea.prompt);
                  box.current?.focus();
                }}
              >
                {idea.name}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
