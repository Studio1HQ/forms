"use client";

import { useEffect, useRef, useState } from "react";

/** A code to take away, such as a coupon, with a button that copies it. */
export function CopyCode({ text }: { text: string }) {
  const code = useRef<HTMLElement>(null);
  const [state, setState] = useState("");
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => setState(""), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("Copied");
    } catch {
      // Inside another site the clipboard can be off limits. The older way still works there, and leaves the code selected if it doesn't.
      if (code.current) getSelection()?.selectAllChildren(code.current);
      setState(document.execCommand("copy") ? "Copied" : "Couldn’t copy");
    }
  }

  return (
    <span className="inline-flex max-w-full items-stretch overflow-hidden rounded border border-(--edge) align-middle text-(--ink)">
      <code ref={code} className="min-w-0 px-2.5 py-1 font-mono font-semibold wrap-anywhere">
        {text}
      </code>
      <button type="button" aria-label={`Copy ${text}`} onClick={copy} className="min-w-18 flex-none cursor-pointer border-l border-(--edge) bg-(--filled) px-3 text-sm font-medium -outline-offset-2 hover:underline">
        {state || "Copy"}
      </button>
      <span role="status" className="sr-only">
        {state}
      </span>
    </span>
  );
}
