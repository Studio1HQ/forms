"use client";

import { useRef } from "react";
import { FIELD_LABELS, FIELD_TYPES, hasOptions, newField, type Field, type FieldType } from "@/lib/form";

type Props = {
  field: Field;
  earlier: Field[];
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onChange: (field: Field) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
};

const FULL_WIDTH: FieldType[] = ["section", "long_text", "github_star", "consent", "checkboxes"];
const QUESTION_TYPES = FIELD_TYPES.filter((t) => t !== "section");

/** One question or section. Click to edit it in place. */
export function FieldCard({ field, earlier, open, onOpen, onClose, onChange, onMoveUp, onMoveDown, onDuplicate, onRemove }: Props) {
  const set = (patch: Partial<Field>) => onChange({ ...field, ...patch });
  const isSection = field.type === "section";
  const sources = earlier.filter((f) => hasOptions(f.type) || f.type === "consent");
  const source = sources.find((f) => f.id === field.showIfField);
  const choices = (f: Field) => (f.type === "consent" ? ["Yes"] : f.options.filter(Boolean));

  if (!open) {
    const details = [
      isSection ? "" : FIELD_LABELS[field.type],
      isSection ? field.help : "",
      field.options.filter(Boolean).join(", "),
      field.type === "github_star" ? field.repo || "No repository chosen" : "",
      source ? `Shown if "${source.label}" is ${field.showIfValue}` : "",
    ].filter(Boolean);
    return (
      <button
        type="button"
        onClick={onOpen}
        className={`block w-full text-left ${isSection ? "border-b border-line px-1 pt-10 pb-3 hover:border-ink" : "rounded-xl border border-hair p-5 hover:border-line"}`}
      >
        <span className={`block break-words ${isSection ? "text-xl font-medium tracking-tight" : ""}`}>
          {field.label || (isSection ? "Untitled section" : "Untitled question")}
          {field.required && !isSection && " *"}
        </span>
        {details.length > 0 && <span className="mt-1 line-clamp-2 block text-sm text-dim">{details.join(". ")}</span>}
      </button>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-ink bg-panel p-5 text-sm">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <label className={isSection ? "block sm:col-span-2" : "block"}>
          <span className="mb-2 block">{isSection ? "Section title" : "Question"}</span>
          <input className="control" autoFocus maxLength={300} value={field.label} onChange={(e) => set({ label: e.target.value })} />
        </label>
        {!isSection && (
          <label className="block">
            <span className="mb-2 block">Type</span>
            <select
              className="control"
              value={field.type}
              onChange={(e) => {
                const type = e.target.value as FieldType;
                set({ type, options: field.options.length ? field.options : newField(type, "").options });
              }}
            >
              {QUESTION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {FIELD_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {hasOptions(field.type) && <Options options={field.options} onChange={(options) => set({ options })} />}

      {field.type === "github_star" && (
        <label className="block">
          <span className="mb-2 block">Repository people must star</span>
          {/* Saved when you leave the box, so half-typed names aren't looked up on GitHub. */}
          <input
            key={field.repo}
            className="control"
            maxLength={200}
            placeholder="owner/repository"
            defaultValue={field.repo}
            onBlur={(e) => e.target.value !== field.repo && set({ repo: e.target.value })}
          />
        </label>
      )}
      {field.type === "referral_code" && <p className="text-dim">Create the codes on the Referrals tab.</p>}

      <label className="block">
        <span className="mb-2 block">{isSection ? "Description" : "Help text"}</span>
        <input className="control" maxLength={500} value={field.help} onChange={(e) => set({ help: e.target.value })} />
      </label>

      {sources.length > 0 && (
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
                  {f.label || "Untitled question"}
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

      {!isSection && (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex gap-2">
            <input type="checkbox" className="tick" checked={field.required} onChange={(e) => set({ required: e.target.checked })} />
            Required
          </label>
          {!FULL_WIDTH.includes(field.type) && (
            <label className="flex gap-2">
              <input type="checkbox" className="tick" checked={field.half} onChange={(e) => set({ half: e.target.checked })} />
              Half width
            </label>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-t border-hair pt-4">
        <button type="button" className="pill" disabled={!onMoveUp} onClick={onMoveUp}>
          Move up
        </button>
        <button type="button" className="pill" disabled={!onMoveDown} onClick={onMoveDown}>
          Move down
        </button>
        <button type="button" className="pill" onClick={onDuplicate}>
          Duplicate
        </button>
        <button type="button" className="pill text-bad" onClick={onRemove}>
          Remove
        </button>
        <button type="button" className="pill pill-solid ml-auto" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

function Options({ options, onChange }: { options: string[]; onChange: (options: string[]) => void }) {
  const list = useRef<HTMLDivElement>(null);

  function addAt(index: number, values = [""]) {
    onChange([...options.slice(0, index), ...values, ...options.slice(index)]);
    requestAnimationFrame(() => list.current?.querySelectorAll("input")[index + values.length - 1]?.focus());
  }

  return (
    <fieldset>
      <legend className="mb-2">Options</legend>
      <div ref={list} className="space-y-2">
        {options.map((option, i) => (
          <div key={i} className="flex gap-2">
            <input
              className="control"
              aria-label={`Option ${i + 1}`}
              maxLength={200}
              value={option}
              onChange={(e) => onChange(options.map((o, n) => (n === i ? e.target.value : o)))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  addAt(i + 1);
                }
              }}
              onPaste={(e) => {
                const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                if (lines.length < 2) return;
                e.preventDefault();
                addAt(i + 1, lines);
              }}
            />
            <button
              type="button"
              className="pill min-h-10"
              aria-label={`Remove option ${i + 1}`}
              disabled={options.length === 1}
              onClick={() => onChange(options.filter((_, n) => n !== i))}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="pill mt-3" onClick={() => addAt(options.length)}>
        Add option
      </button>
    </fieldset>
  );
}
