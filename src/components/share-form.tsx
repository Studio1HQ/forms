"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { CopyButton } from "./copy-button";
import { EmbedForm } from "./embed-form";

/** Loaded when it is first opened. */
const QrDialog = dynamic(() => import("./qr-dialog").then((m) => m.QrDialog), { ssr: false });

type Props = { origin: string; slug: string; title: string; label: string; live: boolean; codes: { name: string; code: string }[]; /** Shown under the link and the code. */ children: ReactNode };

export function ShareForm({ origin, slug, title, label, live, codes, children }: Props) {
  const [ref, setRef] = useState("");
  const [qr, setQr] = useState(false);
  const link = `${origin}/f/${slug}${ref && `?ref=${ref}`}`;

  return (
    <div className="mt-6 space-y-10">
      {!live && <p className="rounded-xl bg-raised px-4 py-3 text-sm">Publish this form first. Until then, the link and the code show that it isn&apos;t available.</p>}

      {codes.length > 0 && (
        <label className="block max-w-sm text-sm">
          <span className="mb-2 block font-medium">Count responses for</span>
          <select className="control" value={ref} onChange={(e) => setRef(e.target.value)}>
            <option value="">No one in particular</option>
            {codes.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>
        </label>
      )}

      <section>
        <h2 className="text-lg font-medium">Link for responders</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3 pl-4">
          <p className="min-w-0 flex-1 basis-48 truncate text-sm" title={link}>
            {link.replace(/^https?:\/\//, "")}
          </p>
          <button type="button" className="pill" onClick={() => setQr(true)}>
            QR code
          </button>
          <CopyButton text={link} label="Copy form link" />
        </div>
        {qr && <QrDialog link={link} title={title} live={live} onClose={() => setQr(false)} />}
      </section>

      <EmbedForm origin={origin} slug={slug} title={title} label={label} live={live} code={ref} />

      {children}
    </div>
  );
}
