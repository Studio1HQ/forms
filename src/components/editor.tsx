"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type MouseEvent } from "react";
import { api } from "@/lib/client";
import { designOf, type Design } from "@/lib/design";
import { newField, normalizeDoc, type Field, type FieldType, type FormDoc } from "@/lib/form";
import { planOf } from "@/lib/plans";
import { Banner } from "./art";
import { DeleteDialog } from "./delete-dialog";
import { DesignPanel } from "./design-panel";
import { DonePanel } from "./done-panel";
import { FieldCard } from "./field-card";
import { FormBar } from "./form-bar";
import { FormStage } from "./form-stage";
import { FormView } from "./form-view";
import { Popup } from "./popup";
import type { FormStatus } from "./status-label";

type Props = {
  id: string;
  slug: string;
  initialDoc: FormDoc;
  initialStatus: FormStatus;
  initialSuggestions: string[];
  githubSignIn: boolean;
  plan: string;
};

const SAVE_DELAY = 900;
const newId = (type: FieldType) => `${type}_${Math.random().toString(36).slice(2, 8)}`;

export function Editor({ id, slug, initialDoc, initialStatus, initialSuggestions, githubSignIn, plan }: Props) {
  const router = useRouter();
  const url = `/api/forms/${id}`;
  const [doc, setDoc] = useState(initialDoc);
  const [savedDoc, setSavedDoc] = useState(initialDoc);
  const [rejectedDoc, setRejectedDoc] = useState<FormDoc | null>(null);
  const [status, setStatus] = useState(initialStatus);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"edit" | "design">("edit");
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [instruction, setInstruction] = useState("");
  const [beforeAi, setBeforeAi] = useState<FormDoc | null>(null);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [aiError, setAiError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [settings, setSettings] = useState(false);
  const unsaved = useRef<FormDoc | null>(null);
  const dirty = doc !== savedDoc;

  async function save(sent: FormDoc, nextStatus?: FormStatus) {
    setSaving(true);
    setError("");
    const res = await api<{ status: FormStatus }>(url, "PATCH", { doc: sent, status: nextStatus });
    setSaving(false);
    if (res.ok) {
      setStatus(res.data.status);
      setSavedDoc(sent);
    } else {
      setRejectedDoc(sent);
      setError(res.error);
    }
  }

  // Save shortly after typing stops. A rejected version waits for the next edit.
  useEffect(() => {
    if (!dirty || saving || doc === rejectedDoc) return;
    const timer = setTimeout(() => save(doc), SAVE_DELAY);
    return () => clearTimeout(timer);
  });

  useEffect(() => {
    unsaved.current = dirty ? doc : null;
  }, [dirty, doc]);

  useEffect(() => {
    // Leaving for another page in the app: send the last edits on the way out.
    return () => {
      if (!unsaved.current) return;
      fetch(url, {
        method: "PATCH",
        keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ doc: unsaved.current }),
      }).catch(() => {});
    };
  }, [url]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** The preview shows what is saved, so the last edits go first. The tab opens right away, or browsers block it. */
  async function openPreview(event: MouseEvent<HTMLAnchorElement>) {
    if (!dirty) return;
    event.preventDefault();
    const href = event.currentTarget.href;
    const tab = window.open("", "_blank");
    await save(doc);
    if (tab) tab.location.replace(href);
    else window.location.assign(href);
  }

  async function askAi(request: string) {
    if (asking || !request.trim()) return;
    setAsking(true);
    setAiError("");
    const res = await api<{ doc: FormDoc; suggestions: string[] }>(`${url}/ai`, "POST", { instruction: request, doc });
    setAsking(false);
    if (!res.ok) return setAiError(res.error);
    setBeforeAi(doc);
    setDoc(res.data.doc);
    setSuggestions(res.data.suggestions);
    setInstruction("");
    // Shows the credit that was used.
    router.refresh();
  }

  const setFields = (fields: Field[]) => setDoc({ ...doc, fields });

  function updateField(next: Field) {
    const before = doc.fields.find((f) => f.id === next.id)!;
    // Renaming an option carries over to the questions that depend on it.
    const renames = new Map(
      before.options.length === next.options.length
        ? before.options.flatMap((o, i) => (o && o !== next.options[i] ? [[o, next.options[i]] as const] : []))
        : [],
    );
    setFields(
      doc.fields.map((f) =>
        f.id === next.id
          ? next
          : f.showIfField === next.id && renames.has(f.showIfValue)
            ? { ...f, showIfValue: renames.get(f.showIfValue)! }
            : f,
      ),
    );
  }

  function insertAfter(index: number, field: Field) {
    setFields([...doc.fields.slice(0, index + 1), field, ...doc.fields.slice(index + 1)]);
    setSelected(field.id);
  }

  /** Adds below the selected card, or at the end. */
  function add(type: FieldType) {
    const at = doc.fields.findIndex((f) => f.id === selected);
    insertAfter(at === -1 ? doc.fields.length - 1 : at, newField(type, newId(type)));
  }

  function move(index: number, by: number) {
    const fields = [...doc.fields];
    const [field] = fields.splice(index, 1);
    fields.splice(index + by, 0, field);
    setFields(fields);
  }

  function afterDelete() {
    unsaved.current = null;
    setSavedDoc(doc);
    router.push("/dashboard");
    router.refresh();
  }

  const text = (key: Exclude<keyof FormDoc, "fields" | "design" | "doneLink">, maxLength: number) => ({
    value: doc[key],
    maxLength,
    onChange: (e: { target: { value: string } }) => setDoc({ ...doc, [key]: e.target.value }),
  });
  const has = (type: FieldType) => doc.fields.some((f) => f.type === type);
  const preview = normalizeDoc(doc);
  const design = designOf(doc);
  const setDesign = (change: Partial<Design>) => setDoc((now) => ({ ...now, design: { ...designOf(now), ...change } }));

  // Under the question being edited, or floating at the bottom when none is open.
  const isOpen = doc.fields.some((f) => f.id === selected);
  const addBar = (
    <div className={`mx-auto flex w-fit flex-wrap justify-center gap-2 rounded-3xl border border-line bg-surface p-2 ${isOpen ? "" : "sticky bottom-4 shadow-lg"}`}>
      <button type="button" className="pill pill-solid" onClick={() => add("short_text")}>
        Add question
      </button>
      <button type="button" className="pill" onClick={() => add("section")}>
        Add section
      </button>
      {!has("github_star") && (
        <button type="button" className="pill" onClick={() => add("github_star")}>
          Add GitHub star check
        </button>
      )}
      {!has("referral_code") && (
        <button type="button" className="pill" onClick={() => add("referral_code")}>
          Add referral code
        </button>
      )}
    </div>
  );

  return (
    <>
      <FormBar id={id} title={preview.title} status={status} tab="questions">
        <span role="status" className="mr-2 text-sm text-dim">
          {saving ? "Saving…" : !dirty ? "Saved" : doc === rejectedDoc ? "Not saved" : ""}
        </span>
        <button type="button" className={`pill ${view === "design" ? "pill-solid" : ""}`} aria-pressed={view === "design"} onClick={() => setView(view === "design" ? "edit" : "design")}>
          Design
        </button>
        <a href={`/forms/${id}/preview`} target="_blank" className="pill" onClick={openPreview}>
          Preview
        </a>
        <button type="button" className="pill" aria-haspopup="dialog" disabled={asking} onClick={() => setSettings(true)}>
          Settings
        </button>
        {status === "live" ? (
          <a href={`/f/${slug}`} target="_blank" rel="noreferrer" className="pill">
            Open form
          </a>
        ) : (
          <button type="button" className="pill pill-solid" disabled={saving || asking} onClick={() => save(doc, "live")}>
            {status === "draft" ? "Publish" : "Reopen"}
          </button>
        )}
      </FormBar>
      <p role="alert" className="border-b border-hair px-5 py-3 text-sm text-bad empty:hidden sm:px-8">
        {error}
      </p>

      {view === "design" ? (
        <div className="flex flex-1 flex-col lg:flex-row">
          <div className="border-b border-hair lg:w-72 lg:flex-none lg:border-r lg:border-b-0">
            <DesignPanel formId={id} design={design} onChange={setDesign} />
          </div>
          <div className="m-3 flex min-w-0 flex-1 overflow-clip rounded-2xl border border-hair">
            <FormStage design={design} branded={!planOf(plan).unbranded}>
              <FormView doc={preview} slug={null} headingLevel="h2" github={{ signIn: githubSignIn, login: null }} />
            </FormStage>
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[44rem] flex-1 px-5 py-8">
          <h1 className="sr-only">Edit {preview.title}</h1>
          <section className="mb-8">
            <form
              className="flex items-end gap-2 rounded-2xl border border-line bg-panel p-3 focus-within:border-ink"
              onSubmit={(e) => {
                e.preventDefault();
                askAi(instruction);
              }}
            >
              <label htmlFor="instruction" className="sr-only">
                Change this form with AI
              </label>
              <textarea
                id="instruction"
                rows={2}
                maxLength={4000}
                placeholder="Ask AI to change this form"
                className="block w-full resize-none bg-transparent px-1 text-base placeholder:text-muted sm:text-sm focus:outline-none"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    askAi(instruction);
                  }
                }}
              />
              <button className="pill pill-solid" disabled={!instruction.trim() || asking}>
                {asking ? "Updating…" : "Update"}
              </button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {beforeAi && (
                <button
                  type="button"
                  className="pill pill-solid"
                  disabled={asking}
                  onClick={() => {
                    setDoc(beforeAi);
                    setBeforeAi(null);
                  }}
                >
                  Undo AI change
                </button>
              )}
              {suggestions.map((s) => (
                <button key={s} type="button" className="pill h-auto text-left whitespace-normal" disabled={asking} onClick={() => askAi(s)}>
                  {s}
                </button>
              ))}
            </div>
            <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
              {aiError}
            </p>
          </section>

          {/* Locked while the AI works, because its result replaces the whole form. */}
          <fieldset disabled={asking} className="min-w-0 space-y-3">
            {design.banner && (
              <div className="overflow-hidden rounded-xl">
                <Banner id={design.banner} />
              </div>
            )}
            <div className="rounded-xl border border-line bg-panel p-5">
              <textarea
                aria-label="Form title"
                rows={1}
                className="block field-sizing-content w-full resize-none border-b border-transparent bg-transparent pb-2 font-headline text-3xl font-medium tracking-tight hover:border-line focus:border-ink focus:outline-none"
                {...text("title", 200)}
                onChange={(e) => setDoc({ ...doc, title: e.target.value.replace(/\n/g, " ") })}
              />
              <textarea
                aria-label="Introduction"
                rows={3}
                placeholder="Introduction"
                className="mt-3 block field-sizing-content w-full resize-none border-b border-transparent bg-transparent pb-2 text-base sm:text-sm placeholder:text-muted hover:border-line focus:border-ink focus:outline-none"
                {...text("intro", 3000)}
              />
            </div>

            {doc.fields.map((field, i) => (
              <Fragment key={field.id}>
                <FieldCard
                  field={field}
                  earlier={doc.fields.slice(0, i)}
                  open={selected === field.id}
                  onOpen={() => setSelected(field.id)}
                  onClose={() => setSelected(null)}
                  onChange={updateField}
                  onMoveUp={i > 0 ? () => move(i, -1) : undefined}
                  onMoveDown={i < doc.fields.length - 1 ? () => move(i, 1) : undefined}
                  onDuplicate={() => insertAfter(i, { ...field, id: newId(field.type) })}
                  onRemove={() => setFields(doc.fields.filter((f) => f.id !== field.id))}
                />
                {selected === field.id && addBar}
              </Fragment>
            ))}

            {!isOpen && addBar}
          </fieldset>
        </div>
      )}

      {settings && (
        <Popup title="Settings" onClose={() => setSettings(false)}>
          <label className="block">
            <span className="mb-2 block font-medium">Note above the button</span>
            <input className="control" {...text("note", 500)} />
          </label>
          <label className="block">
            <span className="mb-2 block font-medium">Button text</span>
            <input className="control" {...text("submitLabel", 60)} />
          </label>
          <label className="block">
            <span className="mb-2 block font-medium">Heading after submitting</span>
            <input className="control" {...text("successTitle", 200)} />
          </label>
          <label className="block">
            <span className="mb-2 block font-medium">Message after submitting</span>
            <textarea rows={3} className="control" {...text("successMessage", 1000)} />
          </label>
          <DonePanel link={doc.doneLink} included={planOf(plan).doneLink} onChange={(doneLink) => setDoc((now) => ({ ...now, doneLink }))} />
          <p role="alert" className="text-bad empty:hidden">
            {error}
          </p>
          <div className="flex flex-wrap gap-2 border-t border-hair pt-5">
            {status === "live" && (
              <button type="button" className="pill" disabled={saving} onClick={() => save(doc, "closed")}>
                Stop taking responses
              </button>
            )}
            <button
              type="button"
              className="pill text-bad"
              onClick={() => {
                setSettings(false);
                setDeleting(true);
              }}
            >
              Delete form
            </button>
          </div>
        </Popup>
      )}
      {deleting && <DeleteDialog form={{ id, title: preview.title }} onClose={() => setDeleting(false)} onDeleted={afterDelete} />}
    </>
  );
}
