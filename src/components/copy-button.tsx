"use client";

import { useState } from "react";
import { remember, SHARED } from "@/lib/use-remembered";
import { Phosphor, type PhosphorName } from "./phosphor";

export function CopyButton({ path, text, label, icon }: { path?: string; text?: string; label: string; icon?: PhosphorName }) {
  const [state, setState] = useState("");
  return (
    <button
      type="button"
      className="pill"
      onClick={async () => {
        try {
          const copied = path ? `${window.location.origin}${path}` : (text ?? "");
          await navigator.clipboard.writeText(copied);
          setState("Copied");
          // A form's link, or the code that puts it on a site.
          if (/\/(?:f|embed)\/|data-one-form/.test(copied)) remember(SHARED);
        } catch {
          setState("Couldn't copy");
        }
        setTimeout(() => setState(""), 2000);
      }}
    >
      {icon && <Phosphor name={icon} />}
      <span aria-live="polite">{state || label}</span>
    </button>
  );
}
