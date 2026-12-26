"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { embedCode, type EmbedKind } from "@/lib/embed-code";
import { CopyButton } from "./copy-button";

/** Loaded when it is first opened. */
const QrDialog = dynamic(() => import("./qr-dialog").then((m) => m.QrDialog), { ssr: false });

type Props = { origin: string; slug: string; title: string; label: string; live: boolean; codes: { name: string; code: string }[]; /** Shown under the link. */ children: ReactNode };

const KINDS: { kind: EmbedKind; label: string; about: string }[] = [
  { kind: "popup", label: "Popup", about: "A button that opens the form over your page. Style the button however you like." },
  { kind: "inline", label: "Inline", about: "The form sits inside your page and grows with its questions." },
];

export function ShareForm({ origin, slug, title, label, live, codes, children }: Props) {
  const [kind, setKind] = useState<EmbedKind>("popup");
  const [ref, setRef] = useState("");
  const [qr, setQr] = useState(false);
  const link = `${origin}/f/${slug}${ref && `?ref=${ref}`}`;
  const code = embedCode(kind, { origin, slug, label, ref });

  // The same script other sites load, so "Try it" shows exactly what visitors get.
  useEffect(() => {
    if (document.querySelector("script[data-one-forms]")) return;
    const script = document.createElement("script");
    script.src = "/embed.js";
    script.dataset.oneForms = "";
    document.body.append(script);
  }, []);

  return (
    <div className="mt-6 space-y-10">
      {!live && <p className="rounded-xl bg-raised px-4 py-3 text-sm">Publish this form first. Until then, the link and the code show that it isn&apos;t available.</p>}

      {codes.length > 0 && (
        <label className="block max-w-sm text-sm">
          <span className="mb-2 block font-medium">Count responses for</span>
          <select className="control" value={ref} onChange={(e) => setRef(e.target.value)}>
            <option value="">No community</option>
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

      {children}

      <section>
        <h2 className="text-lg font-medium">Add it to your website</h2>
        <div role="group" aria-label="How it appears" className="mt-3 flex gap-2">
          {KINDS.map((k) => (
            <button key={k.kind} type="button" aria-pressed={kind === k.kind} className={`pill ${kind === k.kind ? "pill-solid" : ""}`} onClick={() => setKind(k.kind)}>
              {k.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-dim">{KINDS.find((k) => k.kind === kind)!.about}</p>
        <div className="mt-3 rounded-2xl border border-line">
          <pre tabIndex={0} className="overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
            {code}
          </pre>
          <div className="flex flex-wrap justify-end gap-2 border-t border-hair p-3">
            {live && kind === "popup" && (
              <button type="button" className="pill" data-one-form={slug} data-ref={ref || undefined} data-title={label}>
                Try it
              </button>
            )}
            <CopyButton text={code} label="Copy code" />
          </div>
        </div>
      </section>
    </div>
  );
}
