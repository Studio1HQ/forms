"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { cleanCode } from "@/lib/form";

type Props = {
  value: string;
  onChange: (value: string) => void;
  slug: string | null;
  inputProps: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };
};

export function ReferralCode({ value, onChange, slug, inputProps }: Props) {
  const [checking, setChecking] = useState(false);
  const [outcome, setOutcome] = useState<{ good: boolean; text: string; code: string } | null>(null);
  const code = cleanCode(value);
  const current = outcome?.code === code ? outcome : null;

  async function check() {
    if (!slug) return setOutcome({ good: true, code, text: "Codes are checked on the published form." });
    setChecking(true);
    const res = await api<{ valid: boolean; name: string | null }>(`/api/f/${slug}/referral`, "POST", { code });
    setChecking(false);
    if (!res.ok) return setOutcome({ good: false, code, text: res.error });
    setOutcome({ good: res.data.valid, code, text: res.data.valid ? `Code from ${res.data.name} accepted.` : "This code isn't valid." });
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <input
          {...inputProps}
          className="control"
          maxLength={40}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <button type="button" className="pill min-h-10" onClick={check} disabled={!code || checking}>
          {checking ? "Checking…" : "Check code"}
        </button>
      </div>
      <p role="status" className={`text-sm empty:hidden ${current?.good ? "text-good" : "text-bad"}`}>
        {current?.text}
      </p>
    </div>
  );
}
