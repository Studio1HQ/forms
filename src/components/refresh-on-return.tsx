"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const PAUSE = 10_000;

/** Coming back to the browser tab brings the numbers up to date. */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const onReturn = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < PAUSE) return;
      last = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", onReturn);
    return () => document.removeEventListener("visibilitychange", onReturn);
  }, [router]);
  return null;
}
