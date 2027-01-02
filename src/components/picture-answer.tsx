"use client";

import { Check, FileUp, ImageUp, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { FILE_ACCEPT, FILE_NAMES } from "@/lib/file-kind";
import { FILE_BYTES, UPLOAD_DAYS } from "@/lib/form";
import { fileProblem, NOT_A_PICTURE, showAnswer, uploadAnswer } from "@/lib/picture";
import { PicturePopup } from "./picture-popup";
import styles from "./form.module.css";

type Props = {
  fieldId: string;
  /** The question, to say what the button is for. */
  name: string;
  value: string;
  onChange: (value: string) => void;
  slug: string | null;
  /** Takes a file and keeps it as it is, instead of a picture that is made smaller and deleted later. */
  original?: boolean;
  inputProps: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };
};

/** Stands for a picture while the form is being previewed, where nothing is stored. */
const PREVIEW_ID = "00000000-0000-4000-8000-000000000000";

/** The answer to an upload question: one picture or file, sent as soon as it is chosen. The answer is its id. */
export function PictureAnswer({ fieldId, name, value, onChange, slug, original = false, inputProps }: Props) {
  const thing = original ? "file" : "picture";
  const Upload = original ? FileUp : ImageUp;
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<{ id: string; picture: string; name: string } | null>(null);
  const current = shown?.id === value ? shown : null;

  async function upload(file: File) {
    setError("");
    if (!slug) {
      const problem = original && fileProblem(file);
      if (problem) return setError(problem);
      const picture = await showAnswer(file, original);
      if (picture === null) return setError(NOT_A_PICTURE);
      setShown({ id: PREVIEW_ID, picture, name: file.name });
      return onChange(PREVIEW_ID);
    }
    setUploading(true);
    const result = await uploadAnswer(slug, fieldId, file, original);
    setUploading(false);
    if (result.error !== undefined) return setError(result.error);
    setShown({ id: result.id, picture: result.shown, name: file.name });
    onChange(result.id);
  }

  return (
    <div className={styles.task} data-result={value && !uploading ? "starred" : undefined}>
      {uploading ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : value ? <Check size={18} aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}
      <p aria-live="polite">
        {uploading
          ? "Uploading…"
          : value
            ? `${current?.name || `Your ${thing}`} is added.`
            : original
              ? `Add one file: ${FILE_NAMES}, up to ${FILE_BYTES / 1_000_000} MB. It is kept as it is, for as long as your response.`
              : `Add one picture: JPG, PNG or WebP. It is deleted ${UPLOAD_DAYS} days after you send this form.`}
      </p>
      {current?.picture && !uploading && (
        <span className={styles.added}>
          <PicturePopup src={current.picture} title={current.name} label={`See ${current.name} larger`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- held in the page */}
            <img src={current.picture} alt="" />
          </PicturePopup>
        </span>
      )}
      <div className={styles.taskActions}>
        {/* Named by what it says, then by the question: the question's label alone would hide what the button does. */}
        <button
          {...inputProps}
          type="button"
          aria-label={`${value ? "Choose another" : `Choose a ${thing}`} for ${name}`}
          className={value ? "pill" : "pill pill-solid"}
          disabled={uploading}
          onClick={() => input.current?.click()}
        >
          {value ? "Choose another" : `Choose a ${thing}`}
        </button>
        {value && !uploading && (
          <button type="button" className="pill" onClick={() => onChange("")}>
            Remove
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={original ? FILE_ACCEPT : "image/*"}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      {error && (
        <p role="alert" className={styles.uploadError}>
          {error}
        </p>
      )}
    </div>
  );
}
