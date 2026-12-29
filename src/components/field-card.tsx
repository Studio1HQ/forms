"use client";

import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { canBeHalf, FIELD_LABELS, FIELD_TYPES, hasOptions, isGithubProfile, isGrid, isQuestion, cleanLink, MAX_REPOS, newField, PROFILE_SITE_IDS, PROFILE_SITES, reposOf, scaleOf, siteOf, FILE_BYTES, UPLOAD_DAYS, type Field, type FieldType, type ProfileSite } from "@/lib/form";
import { FILE_NAMES } from "@/lib/file-kind";
import { plainText } from "@/lib/links";
import { videoPlayer } from "@/lib/video";
import { AnswerGhost } from "./answer-ghost";
import styles from "./editor.module.css";
import { IconButton } from "./icon-button";
import { LineBox } from "./line-box";
import { Styled } from "./linked";
import { PictureButton } from "./picture-button";
import { SilverIcon } from "./silver";
import { styledBox, styledText, TextTools } from "./text-tools";
import { TYPE_ICONS } from "./type-icons";

type Props = {
  formId: string;
  field: Field;
  earlier: Field[];
  /** On sections, once a form has more than one: "Section 2 of 3". */
  tab?: string;
  /** Its place among the others: "3 of 8". */
  place: string;
  /** What makes the handle at the top of the card drag it. */
  grip: ComponentProps<"button">;
  open: boolean;
  /** What has to change here before the form can be published. */
  problem?: string;
  onOpen: () => void;
  onChange: (field: Field) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  /** The ways to add something below, beside the open card. */
  adders: ReactNode;
  /** Whether this site can sign people in to GitHub, so a star check can ask for it. */
  githubSignIn: boolean;
};

const QUESTION_TYPES = FIELD_TYPES.filter(isQuestion);
const UNTITLED: Partial<Record<FieldType, string>> = { section: "Untitled section", text: "Untitled title", image: "", video: "" };
const TITLES: Partial<Record<FieldType, string>> = { section: "Section title", text: "Title", image: "Image title", video: "Video title" };

/**
 * Saved when you leave the box, so half-typed names aren't looked up on GitHub.
 * Clicking the grey around the card closes it and removes the box before the browser says it was left, so that saves too.
 */
function RepoBox({ repo, label, onSave }: { repo: string; label?: string; onSave: (repo: string) => void }) {
  const box = useRef<HTMLInputElement>(null);
  const saved = useRef(repo);
  const save = useRef(onSave);
  useEffect(() => {
    save.current = onSave;
  });
  const keep = (value: string) => {
    if (value === saved.current) return;
    saved.current = value;
    save.current(value);
  };
  useEffect(() => {
    const input = box.current;
    return () => {
      if (input) keep(input.value);
    };
  }, []);
  return <input ref={box} data-repo className="control" maxLength={200} placeholder="owner/repository" aria-label={label} defaultValue={repo} onBlur={(e) => keep(e.target.value)} />;
}

/** One question, section, text, picture or video. Click to edit it in place. */
export function FieldCard({ formId, field, earlier, tab, place, grip, open, problem, onOpen, onChange, onMoveUp, onMoveDown, onDuplicate, onRemove, adders, githubSignIn }: Props) {
  const set = (patch: Partial<Field>) => onChange({ ...field, ...patch });
  const { type } = field;
  const question = isQuestion(type);
  const heading = type === "section" || type === "text";
  const sources = earlier.filter((f) => hasOptions(f.type) || f.type === "consent");
  const source = sources.find((f) => f.id === field.showIfField);
  /** The question that already asks for the GitHub account a star check needs. */
  const givenBy = earlier.find(isGithubProfile);
  const box = useRef<HTMLDivElement>(null);
  const [asksIf, setAsksIf] = useState(false);
  const [ownLinks, setOwnLinks] = useState(Boolean(field.repoLinks?.some(Boolean)));
  const pictured = Boolean(field.repoPictures?.some(Boolean));
  /** Sets the link or picture of one repository. "place" counts the first repository as 0. */
  const setOwn = (key: "repoLinks" | "repoPictures", place: number, next: string) => {
    const list = field[key] ?? [];
    set({ [key]: Array.from({ length: Math.max(place + 1, list.length) }, (_, i) => (i === place ? next : (list[i] ?? ""))) });
  };
  const pictureBox = (place: number) => {
    const picture = field.repoPictures?.[place];
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded */}
        {picture && <img src={`/api/banners/${picture}`} alt="" className={styles.media} />}
        <div className="flex flex-wrap items-center gap-2">
          <PictureButton formId={formId} label={picture ? "Change picture" : "Add a picture"} name={`Picture for repository ${place + 1}`} onUpload={(id) => setOwn("repoPictures", place, id)} />
          {picture && (
            <button type="button" className="pill" onClick={() => setOwn("repoPictures", place, "")}>
              Remove picture
            </button>
          )}
        </div>
      </>
    );
  };
  /** The box for a repository's own link. */
  const linkBox = (place: number) => {
    const value = field.repoLinks?.[place] ?? "";
    const change = (next: string) => setOwn("repoLinks", place, next);
    return (
      ownLinks && (
        <>
          <input type="url" className="control" aria-label={`Link for repository ${place + 1}`} placeholder="https://" maxLength={300} value={value} onChange={(e) => change(e.target.value)} />
          {value.trim() && !cleanLink(value) && <p className="text-bad">Use a full link that starts with https://</p>}
        </>
      )
    );
  };
  const choices = (f: Field) => (f.type === "consent" ? ["Yes"] : [...f.options, f.other ?? ""].filter(Boolean));

  function changeType(next: FieldType) {
    const fresh = newField(next, field.id);
    set({
      type: next,
      ...(next === "profile" && !field.label && { label: `${PROFILE_SITES[siteOf(field)].name} profile` }),
      options: hasOptions(next) || isGrid(next) ? (field.options.some(Boolean) ? field.options : fresh.options) : field.options,
      rows: isGrid(next) ? (field.rows ?? fresh.rows) : undefined,
      min: fresh.min,
      max: fresh.max,
    });
  }

  const card = open ? (
    <div ref={box} data-card data-open data-problem={problem ? "" : undefined} className={`${styles.card} space-y-4 text-sm`}>
      {problem && <p className="font-medium text-bad">{problem}</p>}
      <div className={question ? "grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_14.5rem]" : ""}>
        {question ? (
          <LineBox {...styledBox} className="control resize-none field-sizing-content" autoFocus aria-label="Question" placeholder="Question" maxLength={300} value={field.label} onChange={(label) => set({ label })} />
        ) : (
          <LineBox
            {...styledBox}
            className={`${styles.plain} ${heading ? "text-xl font-medium tracking-tight" : "text-base"}`}
            autoFocus
            aria-label={TITLES[type]}
            placeholder={TITLES[type]}
            maxLength={300}
            value={field.label}
            onChange={(label) => set({ label })}
          />
        )}
        {question && (
          <div className={styles.types}>
            <SilverIcon name={TYPE_ICONS[type]} />
            {/* Browsers that draw their own list show the names without the icons. */}
            <select className="control" aria-label="Type" value={type} onChange={(e) => changeType(e.target.value as FieldType)}>
              {QUESTION_TYPES.map((t) => (
                <option key={t} value={t}>
                  <SilverIcon name={TYPE_ICONS[t]} />
                  {FIELD_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {type !== "image" && type !== "video" && (
        <div className="flex flex-wrap items-end justify-end gap-x-5 gap-y-2 sm:flex-nowrap">
          <textarea className={`${styles.plain} text-base sm:text-sm`} rows={1} aria-label="Description" placeholder="Description" maxLength={500} value={field.help} onChange={(e) => set({ help: e.target.value })} {...(heading ? styledText : styledBox)} />
          <TextTools within={box} lists={heading} />
        </div>
      )}

      {hasOptions(type) && <Options name="Option" type={type} options={field.options} onChange={(options) => set({ options })} other={field.other} onOther={(other, options = field.options) => set({ other, options })} />}
      {isGrid(type) && (
        <div className="grid gap-6 sm:grid-cols-2">
          <Options name="Row" options={field.rows ?? []} onChange={(rows) => set({ rows })} />
          <Options name="Column" type={type === "grid_radio" ? "radio" : "checkboxes"} options={field.options} onChange={(options) => set({ options })} />
        </div>
      )}
      {(type === "scale" || type === "rating") && <Range field={field} set={set} />}

      {type === "github_star" && (
        <div className="grid gap-2">
          <span>{field.repos?.length ? "Repositories people must star" : "Repository people must star"}</span>
          {[field.repo, ...(field.repos ?? [])].map((repo, place) => {
            // "i" is its place among the further repositories.
            const i = place - 1;
            const others = (change: (list: string[]) => string[]) => set({ repos: change([...(field.repos ?? [])]) });
            // A repository takes its own link and picture with it when it goes.
            const remove = () => set({ repos: (field.repos ?? []).toSpliced(i, 1), ...(field.repoLinks && { repoLinks: field.repoLinks.toSpliced(place, 1) }), ...(field.repoPictures && { repoPictures: field.repoPictures.toSpliced(place, 1) }) });
            return (
              // The place is part of the key, so an empty box that was just added keeps the cursor.
              // With links or pictures of their own, each repository is a box. With links, it says which line is checked and which is opened.
              <div key={place === 0 ? "first" : `${i} ${repo}`} className={ownLinks || pictured ? "border-hair grid gap-2 rounded border p-3" : "grid gap-2"}>
                {ownLinks && <span className="text-dim text-sm">Repository {place + 1}: its stars are checked on GitHub</span>}
                {place === 0 ? (
                  <RepoBox key={field.repo} repo={field.repo} label="Repository 1" onSave={(next) => set({ repo: next })} />
                ) : (
                  <div className="flex items-center gap-2">
                    <RepoBox repo={repo} label={`Repository ${place + 1}`} onSave={(next) => others((list) => list.with(i, next))} />
                    <IconButton icon="remove" name={`Remove repository ${place + 1}`} onClick={remove} />
                  </div>
                )}
                {ownLinks && <span className="text-dim text-sm">Link its “Star on GitHub” button opens. Leave it empty to open GitHub.</span>}
                {linkBox(place)}
                {repo && pictureBox(place)}
              </div>
            );
          })}
          {reposOf(field).length > 0 && (field.repos?.length ?? 0) < MAX_REPOS - 1 && !field.repos?.includes("") && (
            <button type="button" className="pill justify-self-start" onClick={() => set({ repos: [...(field.repos ?? []), ""] })}>
              Add another repository
            </button>
          )}
          {reposOf(field).length > 0 && !ownLinks && (
            <button type="button" className="pill justify-self-start" onClick={() => setOwnLinks(true)}>
              Use my own links for the buttons
            </button>
          )}
          {ownLinks && <p className="text-dim text-sm">People go to GitHub through your link, so you can count the clicks. The button says which site it opens.</p>}
        </div>
      )}
      {type === "profile" && (
        <label className="block">
          <span className="mb-2 block">Site</span>
          <select
            className="control"
            value={siteOf(field)}
            onChange={(e) => {
              const site = e.target.value as ProfileSite;
              // The label follows the site until it has been written by hand.
              const named = Object.values(PROFILE_SITES).some((s) => field.label === `${s.name} profile`);
              set({ site, ...((!field.label || named) && { label: `${PROFILE_SITES[site].name} profile` }) });
            }}
          >
            {PROFILE_SITE_IDS.map((site) => (
              <option key={site} value={site}>
                {PROFILE_SITES[site].name}
              </option>
            ))}
          </select>
          <span className="text-dim mt-2 block text-sm">People type their username after “{PROFILE_SITES[siteOf(field)].prefix}”. A link they paste is cut down to it.</span>
        </label>
      )}
      {type === "github_star" && !field.signIn && givenBy && (
        <p className="text-dim">
          The GitHub account comes from “{plainText(givenBy.label) || "Untitled question"}”, so people aren’t asked for it again. Those who left that empty get a box here, with the description above.
        </p>
      )}
      {type === "github_star" && githubSignIn && (
        <label className={styles.setting}>
          <span>
            Ask people to sign in to GitHub
            <span className="text-dim block text-sm">Proves the account is theirs. Without it they type their username, and its public stars are checked.</span>
          </span>
          <input type="checkbox" role="switch" className={styles.switch} checked={Boolean(field.signIn)} onChange={(e) => set({ signIn: e.target.checked })} />
        </label>
      )}
      {type === "referral_code" && <p className="text-dim">Create the codes under Share, in Referrals.</p>}
      {type === "upload" && (
        <label className={styles.setting}>
          <span>
            Keep the original file
            <span className="text-dim block text-sm">
              {field.original
                ? `For logos and documents: ${FILE_NAMES}, up to ${FILE_BYTES / 1_000_000} MB. You get the file exactly as it was sent, and it stays as long as the response.`
                : `Now people add one picture. It is made smaller, and deleted ${UPLOAD_DAYS} days after the response. Turn this on for logos and documents.`}
            </span>
          </span>
          <input type="checkbox" role="switch" className={styles.switch} checked={Boolean(field.original)} onChange={(e) => set({ original: e.target.checked })} />
        </label>
      )}

      {type === "image" && (
        <>
          <AnswerGhost field={field} />
          <div className="flex flex-wrap items-center gap-2">
            <PictureButton formId={formId} label={field.media ? "Change picture" : "Upload a picture"} name="Picture" onUpload={(media) => set({ media })} />
          </div>
        </>
      )}
      {type === "video" && (
        <>
          <input type="url" className="control" aria-label="Video link" placeholder="YouTube or Vimeo link" maxLength={500} value={field.media ?? ""} onChange={(e) => set({ media: e.target.value })} />
          {field.media && !videoPlayer(field.media) && <p className="text-bad">Use a link to a YouTube or Vimeo video.</p>}
          {videoPlayer(field.media ?? "") && <iframe className={styles.video} src={videoPlayer(field.media!)} title={plainText(field.label) || "Video"} loading="lazy" allowFullScreen />}
        </>
      )}

      {sources.length > 0 && (source || asksIf) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block">Show only if</span>
            <select
              className="control"
              value={source ? field.showIfField : ""}
              onChange={(e) => {
                const next = sources.find((f) => f.id === e.target.value);
                set({ showIfField: next?.id ?? "", showIfValue: next ? (choices(next)[0] ?? "") : "" });
              }}
            >
              <option value="">Always show</option>
              {sources.map((f) => (
                <option key={f.id} value={f.id}>
                  {plainText(f.label) || "Untitled question"}
                </option>
              ))}
            </select>
          </label>
          {source && (
            <label className="block">
              <span className="mb-2 block">Answer is</span>
              <select className="control" value={field.showIfValue} onChange={(e) => set({ showIfValue: e.target.value })}>
                {choices(source).map((o, i) => (
                  <option key={i}>{o}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <div className={styles.footer}>
        <IconButton icon="up" name="Move up" disabled={!onMoveUp} onClick={onMoveUp} />
        <IconButton icon="down" name="Move down" disabled={!onMoveDown} onClick={onMoveDown} />
        <span className="flex-1" />
        {sources.length > 0 && <IconButton icon="condition" name="Show only if" aria-pressed={Boolean(source) || asksIf} disabled={Boolean(source)} onClick={() => setAsksIf(!asksIf)} />}
        {canBeHalf(type) && <IconButton icon="half" name="Half width" aria-pressed={field.half} onClick={() => set({ half: !field.half })} />}
        <IconButton icon="copy" name="Duplicate" onClick={onDuplicate} />
        <IconButton icon="delete" name="Delete" onClick={onRemove} />
        {question && (
          <label className={styles.required}>
            Required
            <input type="checkbox" role="switch" className={styles.switch} checked={field.required} onChange={(e) => set({ required: e.target.checked })} />
          </label>
        )}
      </div>
    </div>
  ) : (
    <button type="button" data-card data-problem={problem ? "" : undefined} onClick={onOpen} className={styles.card}>
      {problem && <span className="mb-2 block text-sm font-medium text-bad">{problem}</span>}
      {(field.label || UNTITLED[type] !== "") && (
        <span className={`block ${heading ? "text-xl font-medium tracking-tight" : ""}`}>
          {field.label ? <Styled text={field.label} still /> : (UNTITLED[type] ?? "Untitled question")}
          {field.required && question && <span className={styles.star}> *</span>}
        </span>
      )}
      {!field.label && (type === "image" || type === "video") && <span className="sr-only">{FIELD_LABELS[type]}</span>}
      {field.help && <span className="mt-1 block text-sm whitespace-pre-line text-dim"><Styled text={field.help} still /></span>}
      <AnswerGhost field={field} />
      {source && (
        <span className="mt-3 flex items-center gap-2 text-sm text-dim">
          <SilverIcon name="condition" size={18} />
          Shown if “{plainText(source.label)}” is {field.showIfValue}
        </span>
      )}
      {!source && field.showIfField && (
        <span className="mt-3 flex items-center gap-2 text-sm text-bad">
          <SilverIcon name="condition" size={18} />
          Shown to everyone, because the choice it depends on is no longer above it
        </span>
      )}
    </button>
  );

  const onGripKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    (e.key === "ArrowUp" ? onMoveUp : onMoveDown)?.();
  };

  return (
    <div data-sort={field.id} className={`${styles.item} ${tab ? styles.tabbed : ""}`}>
      {tab && <span className={styles.tab}>{tab}</span>}
      <div className={styles.body}>
        <button
          type="button"
          data-keep
          className={styles.grip}
          aria-label={`Move “${plainText(field.label) || FIELD_LABELS[type]}”, ${place}. Drag it, or press the up and down arrow keys.`}
          onKeyDown={onGripKey}
          {...grip}
        />
        {card}
      </div>
      {open && adders}
    </div>
  );
}

/** The ends of a scale, or the number of stars. */
function Range({ field, set }: { field: Field; set: (patch: Partial<Field>) => void }) {
  const { min, max } = scaleOf(field);
  const pick = (name: string, value: number, from: number, to: number, onPick: (n: number) => void) => (
    <select className="control" aria-label={name} value={value} onChange={(e) => onPick(Number(e.target.value))}>
      {Array.from({ length: to - from + 1 }, (_, i) => (
        <option key={i}>{from + i}</option>
      ))}
    </select>
  );
  if (field.type === "rating") {
    return (
      <div className="flex items-center gap-3">
        <span className="flex-none">Stars</span>
        <div className="w-24 flex-none">{pick("Stars", max, 3, 10, (n) => set({ max: n }))}</div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-2 gap-y-3 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-x-3">
      {pick("Lowest number", min, 0, 1, (n) => set({ min: n }))}
      <input className="control" aria-label="Lowest label" placeholder="Label" maxLength={60} value={field.minLabel ?? ""} onChange={(e) => set({ minLabel: e.target.value })} />
      {pick("Highest number", max, 2, 10, (n) => set({ max: n }))}
      <input className="control" aria-label="Highest label" placeholder="Label" maxLength={60} value={field.maxLabel ?? ""} onChange={(e) => set({ maxLabel: e.target.value })} />
    </div>
  );
}

type OptionsProps = {
  name: "Option" | "Row" | "Column";
  type?: FieldType;
  options: string[];
  onChange: (options: string[]) => void;
  /** The words of the extra choice, where people type their own answer. Undefined when there is none. */
  other?: string;
  onOther?: (other: string | undefined, options?: string[]) => void;
};

/** An option that already means "none of these", which becomes the extra choice instead of standing beside it. */
const MEANS_OTHER = /^(?:others?|something else|none of (?:these|the above))\b/i;

function Options({ name, type, options, onChange, other, onOther }: OptionsProps) {
  const list = useRef<HTMLDivElement>(null);
  const mark = type === "radio" ? "radio" : type === "checkboxes" ? "checkbox" : null;
  // Wide enough for the longest number and its dot, so 20. or 100. stays on one line.
  const markWidth = mark ? "1.25rem" : `max(1.25rem, ${String(options.length).length}ch + 0.375rem)`;

  function addAt(index: number, values = [""]) {
    onChange([...options.slice(0, index), ...values, ...options.slice(index)]);
    requestAnimationFrame(() => list.current?.querySelectorAll("textarea")[index + values.length - 1]?.focus());
  }

  return (
    <fieldset className="min-w-0" style={{ "--mark": markWidth } as CSSProperties}>
      <legend className={name === "Option" ? "sr-only" : "mb-2"}>{name}s</legend>
      <div ref={list} className="space-y-1">
        {options.map((option, i) => (
          <div key={i} className={`${styles.option} text-base sm:text-sm`}>
            <span className={`grid w-(--mark) flex-none items-center whitespace-nowrap text-muted tabular-nums ${mark ? "justify-items-center" : "justify-items-end"}`} aria-hidden="true">
              {mark ? <SilverIcon name={mark} size={18} /> : `${i + 1}.`}
            </span>
            <LineBox
              className={styles.plain}
              aria-label={`${name} ${i + 1}`}
              placeholder={`${name} ${i + 1}`}
              maxLength={200}
              value={option}
              onChange={(text) => onChange(options.map((o, n) => (n === i ? text : o)))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) addAt(i + 1);
              }}
              onPaste={(e) => {
                const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                if (lines.length < 2) return;
                e.preventDefault();
                addAt(i + 1, lines);
              }}
            />
            <IconButton icon="remove" name={`Remove ${name.toLowerCase()} ${i + 1}`} disabled={options.length === 1} onClick={() => onChange(options.filter((_, n) => n !== i))} />
          </div>
        ))}
      </div>
      {other !== undefined && onOther && (
        <div className={`${styles.option} mt-1 text-base sm:text-sm`}>
          <span className="grid w-(--mark) flex-none items-center justify-items-center text-muted" aria-hidden="true">
            {mark ? <SilverIcon name={mark} size={18} /> : `${options.length + 1}.`}
          </span>
          {/* On phones the note goes under the words, which then have the whole line. */}
          <div className="min-w-0 flex-1 sm:contents">
            <LineBox className={styles.plain} aria-label="Choice with a text box" placeholder="Other" maxLength={60} value={other} onChange={onOther} onBlur={() => !other.trim() && onOther("Other")} />
            <span className="flex-none text-sm text-dim">with a text box</span>
          </div>
          <IconButton icon="remove" name="Remove the choice with a text box" onClick={() => onOther(undefined)} />
        </div>
      )}
      <div className="mt-2 ml-[calc(var(--mark)+0.625rem)] flex flex-wrap gap-x-5">
        <button type="button" className="py-1.5 text-dim hover:text-ink" onClick={() => addAt(options.length)}>
          Add {name.toLowerCase()}
        </button>
        {other === undefined && onOther && (
          <button
            type="button"
            className="py-1.5 text-dim hover:text-ink"
            onClick={() => {
              const had = options.findLastIndex((o) => MEANS_OTHER.test(o.trim()));
              onOther(had < 0 ? "Other" : options[had].trim(), options.length > 1 ? options.filter((_, i) => i !== had) : options);
            }}
          >
            Add “Other” with a text box
          </button>
        )}
      </div>
    </fieldset>
  );
}
