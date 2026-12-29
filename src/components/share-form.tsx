"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/client";
import { useSubmitType } from "@/lib/use-ready";
import { CopyButton } from "./copy-button";
import { EmbedForm } from "./embed-form";

/** Loaded when it is first opened. */
const QrDialog = dynamic(() => import("./qr-dialog").then((m) => m.QrDialog), { ssr: false });

type Code = { name: string; code: string };
type Props = { formId: string; origin: string; slug: string; title: string; label: string; live: boolean; codes: Code[]; /** Opens with the box for a new code. */ adding?: boolean; /** Shown under the link and the code. */ children: ReactNode };

export function ShareForm({ formId, origin, slug, title, label, live, codes: known, adding: open = false, children }: Props) {
  const submitType = useSubmitType();
  const [codes, setCodes] = useState(known);
  const [ref, setRef] = useState("");
  const [qr, setQr] = useState(false);
  const router = useRouter();
  const [adding, setAdding] = useState(open);
  // "Referral link" in the Share menu asks for the box, also when this page is already open.
  const [asked, setAsked] = useState(open);
  if (asked !== open) {
    setAsked(open);
    if (open) setAdding(true);
  }
  /** Closes the box. The address stops asking for it, so that the menu can open it again. */
  function closeBox() {
    setAdding(false);
    setProblem("");
    if (open) router.replace(`/forms/${formId}/share`, { scroll: false });
  }
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [made, setMade] = useState<Code | null>(null);
  const link = `${origin}/f/${slug}${ref && `?ref=${ref}`}`;

  /** Makes a code for one more person or community, and puts it on the link below. */
  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    const res = await api<Code>(`/api/forms/${formId}/referrals`, "POST", { name, code: "" });
    setBusy(false);
    if (!res.ok) return setProblem(res.fields.name || res.fields.code || res.error);
    const code = { name: res.data.name, code: res.data.code };
    setCodes((now) => [...now, code]);
    setRef(code.code);
    setMade(code);
    setName("");
    closeBox();
  }

  return (
    <div className="mt-6 space-y-10">
      {!live && <p className="rounded-xl bg-raised px-4 py-3 text-sm">Publish this form first. Until then, the link and the code show that it isn&apos;t available.</p>}

      <div className="max-w-xl text-sm">
        {/* Without codes there is no list to label, only the button, which says what it does. */}
        {codes.length > 0 ? (
          <label htmlFor="share-for" className="mb-2 block font-medium">
            Count responses for
          </label>
        ) : (
          <p className="mb-2 font-medium">Count responses for</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {codes.length > 0 && (
            <select
              id="share-for"
              className="control min-w-0 flex-1 basis-56"
              value={ref}
              onChange={(e) => {
                setRef(e.target.value);
                setMade(null);
              }}
            >
              <option value="">No one in particular</option>
              {codes.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          )}
          {!adding && (
            <button
              type="button"
              className="pill min-h-10"
              onClick={() => {
                setAdding(true);
                setMade(null);
              }}
            >
              New code
            </button>
          )}
        </div>
        {adding && (
          <form onSubmit={create} noValidate className="mt-3 flex flex-wrap items-center gap-3">
            <input
              className="control min-w-0 flex-1 basis-56"
              maxLength={80}
              placeholder="Person or community"
              aria-label="Person or community the new code is for"
              aria-invalid={Boolean(problem)}
              aria-describedby="share-for-said"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button type={submitType} className="pill pill-solid min-h-10" disabled={busy || !name.trim()}>
              Create code
            </button>
            <button type="button" className="pill min-h-10" onClick={closeBox}>
              Cancel
            </button>
          </form>
        )}
        <p id="share-for-said" role="status" className={`mt-2 empty:hidden ${problem ? "text-bad" : "text-dim"}`}>
          {problem || (made ? `${made.code} is ready. The link, QR code and embed code below now count for ${made.name}.` : !codes.length && !adding ? "Give a person or community a link of their own, and see how many responses it brings." : "")}
        </p>
      </div>

      <section>
        <h2 className="text-lg font-medium">Link for responders</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3 pl-4">
          <p className="min-w-0 flex-1 basis-48 truncate text-sm max-sm:basis-full" title={link}>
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
