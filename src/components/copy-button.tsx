"use client";

import { useState } from "react";

export function CopyButton({ path, text, label }: { path?: string; text?: string; label: string }) {
  const [state, setState] = useState("");
  return (
    <button
      type="button"
      className="pill"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(path ? `${window.location.origin}${path}` : (text ?? ""));
          setState("Copied");
        } catch {
          setState("Couldn't copy");
        }
        setTimeout(() => setState(""), 2000);
      }}
    >
      <span aria-live="polite">{state || label}</span>
    </button>
  );
}
