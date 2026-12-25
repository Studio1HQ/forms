"use client";

import { useEffect } from "react";

const AGAIN = 30 * 60_000;
const sent = new Set<string>();

/** Counts a view of a live form, once per browser tab every half hour, when the page is actually on screen. */
export function ViewBeacon({ slug, embed = false }: { slug: string; embed?: boolean }) {
  useEffect(() => {
    const send = () => {
      if (sent.has(slug)) return;
      sent.add(slug);
      const key = `one-forms:viewed:${slug}`;
      try {
        // Coming back from GitHub sign-in, or reloading, isn't a new visit.
        if (Date.now() - Number(sessionStorage.getItem(key)) < AGAIN) return;
        sessionStorage.setItem(key, String(Date.now()));
      } catch {
        // Some browsers block storage inside another site. The view still counts.
      }
      const query = new URLSearchParams(window.location.search);
      const body = JSON.stringify({
        referrer: document.referrer,
        ref: query.get("ref") ?? "",
        utmSource: query.get("utm_source") ?? "",
        utmMedium: query.get("utm_medium") ?? "",
        utmCampaign: query.get("utm_campaign") ?? "",
        embed,
      });
      fetch(`/api/f/${encodeURIComponent(slug)}/view`, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    };
    if (document.visibilityState === "visible") return send();
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", onShow);
      send();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [slug, embed]);
  return null;
}
