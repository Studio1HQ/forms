"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Tells embed.js how tall the form is, and when Escape is pressed. */
export const tellHost = (type: "height" | "close" | "submitted", height?: number) =>
  window.parent !== window && window.parent.postMessage({ source: "one-forms", type, height }, "*");

export function EmbedBridge({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => tellHost("height", entry.contentRect.height));
    observer.observe(box.current!);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && tellHost("close");
    window.addEventListener("keydown", onKey);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return <div ref={box}>{children}</div>;
}
