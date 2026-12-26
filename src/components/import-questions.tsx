"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { FIELD_LABELS, type Field } from "@/lib/form";
import { plainText } from "@/lib/links";
import styles from "./editor.module.css";
import { Popup } from "./popup";

type Source = { id: string; title: string; questions: Field[] };

/** Copies questions from the person's other forms. */
export function ImportQuestions({ formId, onImport, onClose }: { formId: string; onImport: (questions: Field[]) => void; onClose: () => void }) {
  const [forms, setForms] = useState<Source[] | null>(null);
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);

  useEffect(() => {
    let left = false;
    api<Source[]>("/api/forms", "GET").then((res) => {
      if (left) return;
      if (!res.ok) return setError(res.error);
      const others = res.data.filter((f) => f.id !== formId && f.questions.length > 0);
      setForms(others);
      setFrom(others[0]?.id ?? "");
    });
    return () => {
      left = true;
    };
  }, [formId]);

  const questions = forms?.find((f) => f.id === from)?.questions ?? [];
  const picked = questions.filter((q) => chosen.includes(q.id));

  return (
    <Popup title="Import questions" onClose={onClose}>
      {!forms && !error && <p className="text-dim">Loading…</p>}
      <p role="alert" className="text-bad empty:hidden">
        {error}
      </p>
      {forms?.length === 0 && <p className="text-dim">You have no other forms with questions.</p>}
      {forms && forms.length > 0 && (
        <>
          <label className="block">
            <span className="mb-2 block font-medium">From</span>
            <select
              className="control"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setChosen([]);
              }}
            >
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="-mx-3">
            <legend className="sr-only">Questions</legend>
            {questions.map((q) => (
              <label key={q.id} className={styles.source}>
                <input type="checkbox" className="tick" checked={chosen.includes(q.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, q.id] : chosen.filter((id) => id !== q.id))} />
                <span className="min-w-0 break-words">
                  {plainText(q.label) || "Untitled question"}
                  <span className="block text-dim">{FIELD_LABELS[q.type]}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="pill pill-solid"
            disabled={!picked.length}
            onClick={() => {
              onImport(picked);
              onClose();
            }}
          >
            {picked.length > 1 ? `Import ${picked.length} questions` : "Import question"}
          </button>
        </>
      )}
    </Popup>
  );
}
