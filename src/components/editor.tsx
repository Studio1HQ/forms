"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { api } from "@/lib/client";
import { bannerKey, designOf, needsCover, type Design } from "@/lib/design";
import { MAX_FIELDS, newField, normalizeDoc, statusNow, type Field, type FieldType, type FormDoc } from "@/lib/form";
import { makeCover } from "@/lib/picture";
import { planOf } from "@/lib/plans";
import { useHistory } from "@/lib/use-history";
import { useReorder } from "@/lib/use-reorder";
import { AddBar } from "./add-bar";
import { Banner } from "./art";
import { ClosingPanel } from "./closing-panel";
import { ConnectionsPanel } from "./connections-panel";
import { DeleteDialog } from "./delete-dialog";
import { DesignPanel } from "./design-panel";
import { DonePanel } from "./done-panel";
import { EmailPanel } from "./email-panel";
import styles from "./editor.module.css";
import { FieldCard } from "./field-card";
import { FormBar, type EditorTab, type FormStatus } from "./form-bar";
import { FormContext } from "./form-context";
import { FormStage } from "./form-stage";
import { FormView } from "./form-view";
import { IconButton } from "./icon-button";
import { ImportQuestions } from "./import-questions";
import { Popup } from "./popup";
import type { IconName } from "./silver";
import { styledBox, StyledSetting, TextTools } from "./text-tools";

type Props = {
  id: string;
  slug: string;
  initialTab: EditorTab;
  initialDoc: FormDoc;
  initialStatus: FormStatus;
  initialVersion: number;
  canDelete: boolean;
  initialSuggestions: string[];
  githubSignIn: boolean;
  plan: string;
};

const ADDERS: { type: FieldType | "import"; name: string; icon: IconName; tone: string }[] = [
  { type: "short_text", name: "Add question", icon: "add", tone: "#6741d9" },
  { type: "import", name: "Import questions", icon: "import", tone: "#1c7ed6" },
  { type: "text", name: "Add title and description", icon: "text", tone: "#e8590c" },
  { type: "image", name: "Add image", icon: "image", tone: "#099268" },
  { type: "video", name: "Add video", icon: "video", tone: "#e03131" },
  { type: "section", name: "Add section", icon: "section", tone: "#ae3ec9" },
];

/** True when only words changed, not which questions there are. */
const sameFields = (a: FormDoc, b: FormDoc) => a.fields.length === b.fields.length && a.fields.every((f, i) => f.id === b.fields[i].id && f.type === b.fields[i].type);

/** Stands for the title card among the questions' ids. */
const TITLE = "";

const SAVE_DELAY = 900;
const COVER_DELAY = 700;
const newId = (type: FieldType) => `${type}_${Math.random().toString(36).slice(2, 8)}`;

export function Editor({ id, slug, initialTab, initialDoc, initialStatus, initialVersion, initialSuggestions, githubSignIn, plan, canDelete }: Props) {
  const router = useRouter();
  const url = `/api/forms/${id}`;
  const { now: doc, change: setDoc, amend, undo, redo, canUndo, canRedo } = useHistory(initialDoc, sameFields);
  const [savedDoc, setSavedDoc] = useState(initialDoc);
  const [rejectedDoc, setRejectedDoc] = useState<FormDoc | null>(null);
  const [status, setStatus] = useState(initialStatus);
  const [selected, setSelected] = useState<string | null>(TITLE);
  const [view, setView] = useState<"questions" | "design">(initialTab === "design" ? "design" : "questions");
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [instruction, setInstruction] = useState("");
  const [beforeAi, setBeforeAi] = useState<FormDoc | null>(null);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [aiError, setAiError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [settings, setSettings] = useState(initialTab === "settings");
  const unsaved = useRef<FormDoc | null>(null);
  /** The version on the server that these edits build on. */
  const version = useRef(initialVersion);
  const [conflict, setConflict] = useState(false);
  const leaving = useRef(false);
  const introBox = useRef<HTMLDivElement>(null);
  const dirty = doc !== savedDoc;
  const responses = use(FormContext)?.responses ?? 0;

  async function save(sent: FormDoc, nextStatus?: FormStatus) {
    setSaving(true);
    setError("");
    const res = await api<{ status: FormStatus; version: number }>(url, "PATCH", { doc: sent, status: nextStatus, version: version.current });
    setSaving(false);
    if (res.ok) {
      version.current = res.data.version;
      setStatus(res.data.status);
      setSavedDoc(sent);
      // The sidebar shows the name and whether the form is published.
      if (nextStatus || sent.title !== savedDoc.title) router.refresh();
    } else {
      setRejectedDoc(sent);
      setError(res.error);
      setConflict(res.status === 409);
    }
  }

  // Save shortly after typing stops. A rejected version waits for the next edit.
  useEffect(() => {
    if (!dirty || saving || conflict || doc === rejectedDoc) return;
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
        body: JSON.stringify({ doc: unsaved.current, version: version.current }),
      }).catch(() => {});
    };
  }, [url]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    // Text fields have their own undo.
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || asking || (e.target as HTMLElement).closest("input, textarea, select, dialog")) return;
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      e.preventDefault();
      if (key === "y" || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /** Reloading comes back to the same tab. Settings opens over the page. */
  function openTab(tab: EditorTab) {
    if (tab === "settings") return setSettings(true);
    setView(tab);
    window.history.replaceState(null, "", `/forms/${id}${tab === "design" ? "?view=design" : ""}`);
  }

  function closeSettings() {
    setSettings(false);
    openTab(view);
  }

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
    const renames = new Map(before.options.length === next.options.length ? before.options.flatMap((o, i) => (o && o !== next.options[i] ? [[o, next.options[i]] as const] : [])) : []);
    setFields(doc.fields.map((f) => (f.id === next.id ? next : f.showIfField === next.id && renames.has(f.showIfValue) ? { ...f, showIfValue: renames.get(f.showIfValue)! } : f)));
  }

  /** Puts them below the selected card and opens the last one. Below the title means first. */
  function insert(added: Field[], after = doc.fields.findIndex((f) => f.id === selected)) {
    if (doc.fields.length + added.length > MAX_FIELDS) return setError(`A form can have up to ${MAX_FIELDS} questions and sections.`);
    const at = after + 1;
    const last = added[added.length - 1];
    setFields([...doc.fields.slice(0, at), ...added, ...doc.fields.slice(at)]);
    setSelected(last.id);
    requestAnimationFrame(() => document.querySelector("[data-card][data-open]")?.scrollIntoView({ block: "nearest" }));
  }
  const copyOf = (field: Field): Field => ({ ...field, id: newId(field.type) });

  const place = (fieldId: string, to: number) =>
    setDoc((now) => {
      const from = now.fields.findIndex((f) => f.id === fieldId);
      return { ...now, fields: now.fields.toSpliced(from, 1).toSpliced(to, 0, now.fields[from]) };
    });

  /** An open card can be taller than the window, so it is dragged closed and opens again where it lands. */
  const reopen = useRef(false);
  const { list, grip, glide } = useReorder<HTMLFieldSetElement>({
    onLift: (fieldId) => {
      reopen.current = selected === fieldId;
      if (reopen.current) setSelected(null);
    },
    onDrop: (fieldId, to) => {
      if (to !== null) place(fieldId, to);
      if (reopen.current) setSelected(fieldId);
    },
    onPress: setSelected,
  });

  /** One step up or down, with the buttons or the arrow keys. The page follows the card. */
  function step(fieldId: string, to: number) {
    glide(fieldId, () => {
      flushSync(() => place(fieldId, to));
      list.current?.querySelector(`[data-sort="${CSS.escape(fieldId)}"]`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  }

  function afterDelete() {
    unsaved.current = null;
    setSavedDoc(doc);
    router.push("/dashboard");
    router.refresh();
  }

  const text = (key: Exclude<keyof FormDoc, "fields" | "design" | "doneLink" | "emails" | "closes">, maxLength: number) => ({
    value: doc[key],
    maxLength,
    onChange: (e: { target: { value: string } }) => setDoc({ ...doc, [key]: e.target.value }),
  });
  const preview = normalizeDoc(doc);
  const design = designOf(doc);
  const setDesign = (change: Partial<Design>) => setDoc((now) => ({ ...now, design: { ...designOf(now), ...change } }));

  // The picture for the form's link follows the banner. Just opening a form doesn't change it, so nobody else's edits are held up.
  const banner = bannerKey(design);
  const [firstBanner] = useState(banner);
  const covers = useRef(new Map<string, Promise<string | null>>());
  const coverDue = needsCover(design) && (view === "design" || banner !== firstBanner);
  useEffect(() => {
    if (!coverDue) return;
    // Waits until a banner that is being dragged stays put.
    const timer = setTimeout(async () => {
      const made = covers.current.get(banner) ?? makeCover(id, design);
      covers.current.set(banner, made);
      const cover = await made;
      if (!cover) return void covers.current.delete(banner);
      amend((now) => {
        const current = designOf(now);
        return needsCover(current) && bannerKey(current) === banner ? { ...now, design: { ...current, cover, coverOf: banner } } : now;
      });
    }, COVER_DELAY);
    return () => clearTimeout(timer);
    // The rest of the design doesn't change the picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverDue, banner]);

  // Questions before the first section are a page of their own.
  const pages = doc.fields.filter((f) => f.type === "section").length;
  const lead = pages > 0 && doc.fields[0].type !== "section" ? 1 : 0;
  const tabOf = (index: number) =>
    doc.fields[index].type === "section" && pages + lead > 1 ? `Section ${lead + doc.fields.slice(0, index + 1).filter((f) => f.type === "section").length} of ${pages + lead}` : undefined;

  const adders = (
    <AddBar>
      {ADDERS.map(({ type, name, icon, tone }) => (
        <IconButton key={type} icon={icon} name={name} tone={tone} side="left" disabled={asking} onClick={() => (type === "import" ? setImporting(true) : insert([newField(type, newId(type))]))} />
      ))}
    </AddBar>
  );

  return (
    <>
      <FormBar
        id={id}
        slug={slug}
        title={doc.title}
        status={statusNow({ status, doc, responses })}
        tab={settings ? "settings" : view}
        editor={{
          saved: saving ? "saving" : !dirty ? "saved" : conflict || doc === rejectedDoc ? "failed" : "pending",
          busy: asking || saving,
          locked: asking,
          undo: canUndo && !asking ? undo : undefined,
          redo: canRedo && !asking ? redo : undefined,
          onRename: (title) => setDoc({ ...doc, title }),
          onTab: openTab,
          onPreview: openPreview,
          onStatus: (next) => save(doc, next),
        }}
      />
      <p role="alert" className="border-b border-hair px-5 py-3 text-sm text-bad empty:hidden sm:px-8">
        {error}
        {error && conflict && (
          <button
            type="button"
            className="pill ml-3 text-ink"
            onClick={() => {
              leaving.current = true;
              window.location.reload();
            }}
          >
            Reload
          </button>
        )}
      </p>

      {view === "design" ? (
        <div className="flex flex-1 flex-col lg:flex-row">
          <div className="border-b border-hair lg:w-72 lg:flex-none lg:border-r lg:border-b-0">
            <DesignPanel formId={id} title={preview.title} design={design} onChange={setDesign} />
          </div>
          <div className="m-3 flex min-w-0 flex-1 overflow-clip rounded-2xl border border-hair">
            <FormStage design={design} branded={!planOf(plan).unbranded}>
              <FormView doc={preview} slug={null} headingLevel="h2" github={{ signIn: githubSignIn, login: null }} />
            </FormStage>
          </div>
        </div>
      ) : (
        <div
          data-theme="light"
          className={styles.canvas}
          onMouseDown={(e) => {
            // The grey around the cards closes the open one.
            if (!(e.target as HTMLElement).closest("[data-card], [data-keep]")) setSelected(null);
          }}
        >
          <div className={styles.layout}>
            <h1 className="sr-only">Edit {preview.title}</h1>
            <section className="mb-6" data-keep>
              <form
                className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-3 focus-within:border-ink"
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
            <fieldset ref={list} disabled={asking} className={styles.cards}>
              {design.banner && (
                <div className="overflow-hidden rounded-xl">
                  <Banner design={design} />
                </div>
              )}
              <div className={styles.item} onFocus={() => setSelected(TITLE)}>
                <div data-card data-open={selected === TITLE || undefined} className={styles.card} onClick={() => setSelected(TITLE)}>
                  <textarea
                    aria-label="Form title"
                    rows={1}
                    className={`${styles.plain} font-headline text-3xl font-medium tracking-tight`}
                    {...text("title", 200)}
                    onChange={(e) => setDoc({ ...doc, title: e.target.value.replace(/\n/g, " ") })}
                  />
                  <div ref={introBox} className="mt-4 flex items-end gap-2">
                    <textarea aria-label="Introduction" rows={1} placeholder="Description" className={`${styles.plain} text-base sm:text-sm`} {...text("intro", 3000)} {...styledBox} />
                    {selected === TITLE && <TextTools within={introBox} lists />}
                  </div>
                </div>
                {selected === TITLE && adders}
              </div>

              {doc.fields.map((field, i) => (
                <FieldCard
                  key={field.id}
                  formId={id}
                  field={field}
                  earlier={doc.fields.slice(0, i)}
                  tab={tabOf(i)}
                  place={`${i + 1} of ${doc.fields.length}`}
                  grip={grip(field.id)}
                  open={selected === field.id}
                  onOpen={() => setSelected(field.id)}
                  onChange={updateField}
                  onMoveUp={i > 0 ? () => step(field.id, i - 1) : undefined}
                  onMoveDown={i < doc.fields.length - 1 ? () => step(field.id, i + 1) : undefined}
                  adders={adders}
                  githubSignIn={githubSignIn}
                  onDuplicate={() => insert([copyOf(field)], i)}
                  onRemove={() => {
                    setFields(doc.fields.filter((f) => f.id !== field.id));
                    setSelected(doc.fields[i - 1]?.id ?? TITLE);
                  }}
                />
              ))}
            </fieldset>
          </div>
        </div>
      )}

      {importing && (
        // Conditions point at questions that stay behind, so they aren't copied.
        <ImportQuestions formId={id} onClose={() => setImporting(false)} onImport={(questions) => insert(questions.map((q) => ({ ...copyOf(q), showIfField: "", showIfValue: "" })))} />
      )}
      {settings && (
        <Popup title="Settings" onClose={closeSettings}>
          <StyledSetting label="Note above the button">{(box) => <input id={box} className="control" {...text("note", 500)} {...styledBox} />}</StyledSetting>
          <label className="block">
            <span className="mb-2 block font-medium">Button text</span>
            <input className="control" {...text("submitLabel", 60)} />
          </label>
          <label className="block">
            <span className="mb-2 block font-medium">Heading after submitting</span>
            <input className="control" {...text("successTitle", 200)} />
          </label>
          <StyledSetting label="Message after submitting" lists>{(box) => <textarea id={box} rows={3} className="control" {...text("successMessage", 1000)} {...styledBox} />}</StyledSetting>
          <DonePanel link={doc.doneLink} included={planOf(plan).doneLink} onChange={(doneLink) => setDoc((now) => ({ ...now, doneLink }))} />
          <ClosingPanel doc={doc} responses={responses} onChange={(closes) => setDoc((now) => ({ ...now, closes }))} />
          <EmailPanel formId={id} plan={planOf(plan)} doc={doc} onChange={(emails) => setDoc((now) => ({ ...now, emails }))} />
          <ConnectionsPanel formId={id} />
          <p role="alert" className="text-bad empty:hidden">
            {error}
          </p>
          {canDelete && (
            <div className="flex flex-wrap gap-2 border-t border-hair pt-5">
            <button
              type="button"
              className="pill text-bad"
              onClick={() => {
                closeSettings();
                setDeleting(true);
              }}
            >
              Delete form
            </button>
            </div>
          )}
        </Popup>
      )}
      {deleting && <DeleteDialog form={{ id, title: preview.title }} onClose={() => setDeleting(false)} onDeleted={afterDelete} />}
    </>
  );
}
