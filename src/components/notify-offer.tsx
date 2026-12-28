"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { useRemembered } from "@/lib/use-remembered";
import { SilverIcon } from "./silver";

/** Once the first response is in, offers an email for each new one. "Not now" is remembered on this device. */
export function NotifyOffer({ formId }: { formId: string }) {
  const router = useRouter();
  const [closed, close] = useRemembered(`notify-offer:${formId}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (closed) return null;

  async function turnOn() {
    setBusy(true);
    const res = await api(`/api/forms/${formId}`, "PATCH", { notify: true });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.refresh();
  }

  return (
    <section aria-label="New response emails" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line px-5 py-4 text-sm">
      <SilverIcon name="email" tone="#1c7ed6" />
      <p className="min-w-0 flex-1 basis-56">
        <strong className="font-medium">Get an email for each new response?</strong>
        <span role="alert" className="block text-bad empty:hidden">
          {error}
        </span>
      </p>
      <div className="flex gap-2">
        <button type="button" className="pill pill-solid" disabled={busy} onClick={turnOn}>
          Turn on
        </button>
        <button type="button" className="pill" disabled={busy} onClick={close}>
          Not now
        </button>
      </div>
    </section>
  );
}
