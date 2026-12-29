"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { api } from "@/lib/client";
import { bannerKey, designOf, needsCover, type Design } from "@/lib/design";
import { isQuestion, MAX_FIELDS, newField, normalizeDoc, offersAgain, publishIssues, reposOf, statusNow, type Field, type FieldType, type FormDoc } from "@/lib/form";
import { plainText } from "@/lib/links";
import { makeCover } from "@/lib/picture";
import { planOf } from "@/lib/plans";
import { isCovered } from "@/lib/questions";
import { useHistory } from "@/lib/use-history";
import { useCopyForm } from "@/lib/use-copy-form";
import { useReorder } from "@/lib/use-reorder";
import { AddBar } from "./add-bar";
import { Banner } from "./art";
import { ClosingPanel } from "./closing-panel";
import { ConfirmDialog } from "./confirm-dialog";
import { ConnectionsPanel } from "./connections-panel";
import { DeleteDialog } from "./delete-dialog";
import { DesignPanel } from "./design-panel";
import { DonePanel } from "./done-panel";
import { EmailPanel } from "./email-panel";
import styles from "./editor.module.css";
import { EditorTips } from "./editor-tips";
import { FieldCard } from "./field-card";
import { FormBar, type EditorTab, type FormStatus } from "./form-bar";
import { LineBox } from "./line-box";
import { FormContext } from "./form-context";
import { FormStage } from "./form-stage";
import { FormView } from "./form-view";
import { IconButton } from "./icon-button";
import { ImportQuestions } from "./import-questions";
import { Popup } from "./popup";
import type { IconName } from "./silver";
import { styledBox, StyledSetting, styledText, TextTools } from "./text-tools";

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
  /** They haven't published a form yet, so a few tips help. */
  tips: boolean;
  /** Opens with what has to change before the form can be published. */
  fix: boolean;
};

const ADDERS: { type: FieldType | "import"; name: string; icon: IconName; tone: string }[] = [
  { type: "short_text", name: "Add question", icon: "add", tone: "#1c7ed6" },
  { type: "import", name: "Import questions", icon: "import", tone: "#0c8599" },
  { type: "text", name: "Add title and description", icon: "text", tone: "#e8590c" },
  { type: "image", name: "Add image", icon: "image", tone: "#099268" },
  { type: "video", name: "Add video", icon: "video", tone: "#e03131" },
  { type: "section", name: "Add section", icon: "section", tone: "#d17a00" },
];

/** True when only words changed, not which questions there are. */
const sameFields = (a: FormDoc, b: FormDoc) => a.fields.length === b.fields.length && a.fields.every((f, i) => f.id === b.fields[i].id && f.type === b.fields[i].type);

/** Stands for the title card among the questions' ids. */
const TITLE = "";

const SAVE_DELAY = 900;
/** After a save that didn't get through, such as without internet. */
const RETRY_DELAY = 5000;
const COVER_DELAY = 700;
const newId = (type: FieldType) => `${type}_${Math.random().toString(36).slice(2, 8)}`;

/**
 * Each form as this browser tab last had it: "doc" with the last edits, and "saved" as the server has it. Going back
 * shows a page as it first loaded, and without this the next edit would save that old copy over everything since.
 * Only the browser fills it in.
 */
const kept = new Map<string, { doc: FormDoc; saved: FormDoc; version: number }>();
/** The last save of each form that was sent while its page closed. */
const parting = new Map<string, Promise<unknown>>();

export function Editor({ id, slug, initialTab, initialDoc, initialStatus, initialVersion, initialSuggestions, githubSignIn, plan, canDelete, tips, fix }: Props) {
  const router = useRouter();
  const url = `/api/forms/${id}`;
  const [start] = useState(() => {
    const last = kept.get(id);
    return last && last.version >= initialVersion ? last : { doc: initialDoc, saved: initialDoc, version: initialVersion };
  });
  const { now: doc, change: setDoc, amend, undo, redo, canUndo, canRedo } = useHistory(start.doc, sameFields);
  const [savedDoc, setSavedDoc] = useState(start.saved);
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
  /** The last save didn't reach the server, so it is sent again. */
  const [retrying, setRetrying] = useState(false);
  /** After pressing Publish, the questions in the way say so. */
  const [checked, setChecked] = useState(() => fix && publishIssues(normalizeDoc(start.doc)).length > 0);
  /** What only the server could find out, such as a repository that isn't public. */
  const [found, setFound] = useState<{ id: string; text: string } | null>(null);
  const [checklist, setChecklist] = useState(checked);
  const [removing, setRemoving] = useState<Field | null>(null);
  const [making, setMaking] = useState(false);
  const [aiError, setAiError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);
  const { copy, copying, problem: copyProblem } = useCopyForm();
  const [settings, setSettings] = useState(initialTab === "settings");
  const unsaved = useRef<{ doc: FormDoc; saved: FormDoc } | null>(null);
  /** The version on the server that these edits build on. */
  const version = useRef(start.version);
  const [conflict, setConflict] = useState(false);
  const leaving = useRef(false);
  const introBox = useRef<HTMLDivElement>(null);
  const dirty = doc !== savedDoc;
  const responses = use(FormContext)?.responses ?? 0;

  async function save(sent: FormDoc, nextStatus?: FormStatus): Promise<boolean> {
    setSaving(true);
    if (nextStatus) {
      setError("");
      setFound(null);
    }
    // On a slow connection it could still be on its way, and would undo this save if it got there last.
    await parting.get(id);
    const res = await api<{ status: FormStatus; version: number }>(url, "PATCH", { doc: sent, status: nextStatus, version: version.current });
    setSaving(false);
    if (res.ok) {
      version.current = res.data.version;
      kept.set(id, { doc: sent, saved: sent, version: version.current });
      setStatus(res.data.status);
      setSavedDoc(sent);
      setRejectedDoc(null);
      setError("");
      setRetrying(false);
      setFound(null);
      if (nextStatus === "live") setChecked(false);
      // The sidebar shows the name and whether the form is published.
      if (nextStatus || sent.title !== savedDoc.title) router.refresh();
      return true;
    }
    // No connection, or the server is having trouble: nothing is wrong with the edits, so they are sent again.
    const missed = res.status === 0 || res.status === 429 || res.status >= 500;
    setRetrying(missed);
    setConflict(res.status === 409);
    if (missed) {
      setError(nextStatus ? res.error : "Your last edits aren't saved yet. Keep this page open, and they will be saved once you're connected.");
      return false;
    }
    setRejectedDoc(sent);
    setError(res.error);
    const about = sent.fields.find((f) => reposOf(f).some((repo) => repo && res.error.includes(repo)));
    if (about) {
      setFound({ id: about.id, text: res.error });
      if (nextStatus) show(about.id);
    }
    return false;
  }

  // Save shortly after typing stops. A rejected version waits for the next edit.
  useEffect(() => {
    if (!dirty || saving || conflict || doc === rejectedDoc) return;
    const timer = setTimeout(() => save(doc), retrying ? RETRY_DELAY : SAVE_DELAY);
    const now = () => save(doc);
    if (retrying) window.addEventListener("online", now);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", now);
    };
  });

  useEffect(() => {
    unsaved.current = dirty ? { doc, saved: savedDoc } : null;
  }, [dirty, doc, savedDoc]);

  useEffect(() => {
    // Leaving for another page in the app: send the last edits on the way out.
    return () => {
      if (!unsaved.current) return;
      const { doc: last } = unsaved.current;
      kept.set(id, { ...unsaved.current, version: version.current });
      const body = JSON.stringify({ doc: last, version: version.current });
      // Goes on after the tab is closed. Browsers refuse that for more than 64 KB.
      const keepalive = new Blob([body]).size < 60_000;
      const sending = fetch(url, { method: "PATCH", keepalive, headers: { "content-type": "application/json" }, body })
        .then(async (res) => {
          if (res.ok) kept.set(id, { doc: last, saved: last, version: (await res.json()).version });
        })
        .catch(() => {});
      parting.set(id, sending);
    };
  }, [id, url]);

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

  /** Opens a question and brings it into view, with the cursor where something is missing. */
  function show(fieldId: string) {
    if (view !== "questions") openTab("questions");
    flushSync(() => setSelected(fieldId));
    requestAnimationFrame(() => {
      const item = document.querySelector(`[data-sort="${CSS.escape(fieldId)}"]`);
      item?.scrollIntoView({ block: "center" });
      item?.querySelector<HTMLElement>("[data-repo]")?.focus({ preventScroll: true });
    });
  }

  /** Publishes the form, or shows what is in the way. */
  async function changeStatus(next: FormStatus) {
    if (next === "live" && issues.length) {
      setChecked(true);
      if (issues.length > 1) setChecklist(true);
      else if (issues[0].id) show(issues[0].id);
      setError(issues.length === 1 ? issues[0].text : "");
      return false;
    }
    return save(doc, next);
  }

  function remove(field: Field) {
    const at = doc.fields.findIndex((f) => f.id === field.id);
    setFields(doc.fields.filter((f) => f.id !== field.id));
    setSelected(doc.fields[at - 1]?.id ?? TITLE);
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

  const text = (key: Exclude<keyof FormDoc, "fields" | "design" | "doneLink" | "emails" | "closes" | "again">, maxLength: number) => ({
    value: doc[key],
    maxLength,
    onChange: (e: { target: { value: string } }) => setDoc({ ...doc, [key]: e.target.value }),
  });
  const preview = normalizeDoc(doc);
  const issues = publishIssues(preview);
  // Said before publishing. On a live form, only once an edit has been turned down.
  const problemOf = (fieldId: string) => (found?.id === fieldId ? found.text : checked || doc === rejectedDoc ? issues.find((issue) => issue.id === fieldId)?.text : undefined);
  const inTheWay = issues.find((issue) => issue.id);
  // Undoing the edit that couldn't be saved leaves nothing to say about it.
  const undone = !dirty && (retrying || (rejectedDoc !== null && doc !== rejectedDoc));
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
      setMaking(true);
      const cover = await made;
      setMaking(false);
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
          saved: retrying && dirty ? "failed" : saving ? "saving" : !dirty ? "saved" : conflict || doc === rejectedDoc ? "failed" : "pending",
          busy: asking || saving,
          locked: asking,
          undo: canUndo && !asking ? undo : undefined,
          redo: canRedo && !asking ? redo : undefined,
          onRename: (title) => setDoc({ ...doc, title }),
          onTab: openTab,
          onPreview: openPreview,
          onStatus: changeStatus,
          notice: error && !undone && (
            <>
              {error}
              {conflict && (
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
              {!conflict && !retrying && inTheWay && (
                <button type="button" className="text-link ml-2" onClick={() => show(inTheWay.id!)}>
                  Show the question
                </button>
              )}
            </>
          ),
        }}
      />
      {view === "design" ? (
        <div className="flex flex-1 flex-col lg:flex-row">
          <div className="border-b border-hair lg:w-72 lg:flex-none lg:border-r lg:border-b-0">
            <DesignPanel formId={id} title={preview.title} design={design} making={making} onChange={setDesign} />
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
            {tips && status === "draft" && <EditorTips />}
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
              <div className={styles.ideas}>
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
                {suggestions.filter((s) => !isCovered(s, doc)).map((s) => (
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
                  <LineBox aria-label="Form title" className={`${styles.plain} font-headline text-3xl font-medium tracking-tight`} maxLength={200} value={doc.title} onChange={(title) => setDoc({ ...doc, title })} />
                  <div ref={introBox} className="mt-4 flex flex-wrap items-end justify-end gap-x-5 gap-y-2 sm:flex-nowrap">
                    <textarea aria-label="Introduction" rows={1} placeholder="Description" className={`${styles.plain} text-base sm:text-sm`} {...text("intro", 3000)} {...styledText} />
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
                  problem={problemOf(field.id)}
                  onOpen={() => setSelected(field.id)}
                  onChange={updateField}
                  onMoveUp={i > 0 ? () => step(field.id, i - 1) : undefined}
                  onMoveDown={i < doc.fields.length - 1 ? () => step(field.id, i + 1) : undefined}
                  adders={adders}
                  githubSignIn={githubSignIn}
                  onDuplicate={() => insert([copyOf(field)], i)}
                  onRemove={() => (responses > 0 && isQuestion(field.type) && start.doc.fields.some((f) => f.id === field.id) ? setRemoving(field) : remove(field))}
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
          <StyledSetting label="Message after submitting" lists>{(box) => <textarea id={box} rows={3} className="control" {...text("successMessage", 1000)} {...styledText} />}</StyledSetting>
          {offersAgain({ ...doc, again: undefined }) && (
            <label className="flex items-start justify-between gap-4">
              Let people submit another response
              <input type="checkbox" role="switch" className={`${styles.switch} shrink-0`} checked={offersAgain(doc)} onChange={(e) => setDoc((now) => ({ ...now, again: e.target.checked ? undefined : false }))} />
            </label>
          )}
          <DonePanel link={doc.doneLink} included={planOf(plan).doneLink} onChange={(doneLink) => setDoc((now) => ({ ...now, doneLink }))} />
          <ClosingPanel doc={doc} responses={responses} onChange={(closes) => setDoc((now) => ({ ...now, closes }))} />
          <EmailPanel formId={id} plan={planOf(plan)} doc={doc} onChange={(emails) => setDoc((now) => ({ ...now, emails }))} />
          <ConnectionsPanel formId={id} />
          <p role="alert" className="text-bad empty:hidden">
            {error || copyProblem}
          </p>
          <div className="flex flex-wrap gap-2 border-t border-hair pt-5">
            <button type="button" className="pill" disabled={copying || saving} onClick={async () => (!dirty || (await save(doc))) && copy(id)}>
              {copying ? "Copying…" : "Make a copy"}
            </button>
            {canDelete && (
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
            )}
          </div>
        </Popup>
      )}
      {checklist && issues.length > 0 && (
        <Popup title="Before you publish" close="Close" onClose={() => setChecklist(false)}>
          <ul className="space-y-2">
            {issues.map(({ id: fieldId, text: problem }, i) => (
              <li key={i}>
                {fieldId ? (
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 rounded-xl border border-line px-4 py-3 text-left hover:bg-raised"
                    onClick={() => {
                      flushSync(() => setChecklist(false));
                      show(fieldId);
                    }}
                  >
                    {problem}
                    <span className="flex-none font-medium">Fix</span>
                  </button>
                ) : (
                  <p className="rounded-xl border border-line px-4 py-3">{problem}</p>
                )}
              </li>
            ))}
          </ul>
        </Popup>
      )}
      {removing && (
        <ConfirmDialog
          title={`Delete “${plainText(removing.label) || "this question"}”?`}
          text={`This form has ${responses.toLocaleString("en")} ${responses === 1 ? "response" : "responses"}. Answers already given stay in the table and in each response, but the summary no longer shows them. Undo brings the question back.`}
          action="Delete question"
          onConfirm={async () => void remove(removing)}
          onClose={() => setRemoving(null)}
          onDone={() => setRemoving(null)}
        />
      )}
      {deleting && <DeleteDialog form={{ id, title: preview.title }} onClose={() => setDeleting(false)} onDeleted={afterDelete} />}
    </>
  );
}
