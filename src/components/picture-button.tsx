"use client";

import { useRef, useState } from "react";
import { uploadPicture } from "@/lib/picture";
import { SilverIcon } from "./silver";

type Props = { formId: string; label: string; name: string; shape?: number; onUpload: (id: string) => void };

/** Chooses a picture and uploads it. */
export function PictureButton({ formId, label, name, shape, onUpload }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setUploading(true);
    const result = await uploadPicture(formId, file, shape);
    setUploading(false);
    setError(result.error ?? "");
    if (result.error === undefined) onUpload(result.id);
  }

  return (
    <>
      <button type="button" className="pill" disabled={uploading} onClick={() => input.current?.click()}>
        <SilverIcon name="image" size={18} />
        {uploading ? "Uploading…" : label}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={name}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <p role="alert" className="basis-full text-bad empty:hidden">
        {error}
      </p>
    </>
  );
}
