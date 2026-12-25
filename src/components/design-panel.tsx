"use client";

import { ImageUp } from "lucide-react";
import { useRef, useState } from "react";
import { ARTS, isImageId, type Design } from "@/lib/design";
import { Art, Banner } from "./art";
import styles from "./form.module.css";

const WIDTH = 1600;
const MAX_BYTES = 400_000;

/** Crops to the banner's 4:1 shape and shrinks it here, so big photos upload fast. */
async function toBanner(file: File): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const width = Math.min(WIDTH, image.width);
  const height = Math.max(1, Math.round(width / 4));
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d")!;
  const scale = Math.max(width / image.width, height / image.height);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
  for (const quality of [0.88, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  return null;
}

type Props = { formId: string; design: Design; onChange: (change: Partial<Design>) => void };

/** Light or dark, background and banner. The typeface is the same on every form. */
export function DesignPanel({ formId, design, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const custom = design.background.startsWith("#");

  async function upload(file: File) {
    setUploading(true);
    setError("");
    const blob = await toBanner(file);
    if (!blob) setError("This file can't be used as a banner. Choose a JPG, PNG or WebP picture.");
    else {
      const res = await fetch(`/api/forms/${formId}/banner`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (res?.ok) onChange({ banner: data.id });
      else setError(data?.error ?? "The picture didn't upload. Check your connection and try again.");
    }
    setUploading(false);
  }

  const swatch = (chosen: boolean) =>
    `relative isolate block overflow-hidden rounded-lg outline-offset-2 ${chosen ? "outline-2 outline-ink" : "outline outline-line hover:outline-muted"}`;

  return (
    <div className="space-y-8 p-5 text-sm">
      <h1 className="font-headline text-2xl font-medium tracking-tight">Design</h1>

      <fieldset>
        <legend className="mb-3 font-medium">Theme</legend>
        <div className="flex gap-2">
          {(["dark", "light"] as const).map((theme) => (
            <button key={theme} type="button" aria-pressed={design.theme === theme} className={`pill flex-1 ${design.theme === theme ? "pill-solid" : ""}`} onClick={() => onChange({ theme })}>
              {theme === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-medium">Background</legend>
        <div className="grid grid-cols-3 gap-3">
          {ARTS.map((art) => (
            <button key={art.id} type="button" aria-label={art.name} title={art.name} aria-pressed={design.background === art.id} className={`h-14 ${swatch(design.background === art.id)}`} onClick={() => onChange({ background: art.id })}>
              <Art id={art.id} fit />
            </button>
          ))}
          <button type="button" aria-pressed={design.background === "plain"} className={`h-14 bg-raised ${swatch(design.background === "plain")}`} onClick={() => onChange({ background: "plain" })}>
            Plain
          </button>
          <label className={`grid h-14 place-items-center focus-within:outline-2 ${swatch(custom)}`} style={custom ? { background: design.background } : undefined}>
            <span className={custom ? "rounded-full bg-surface px-2" : ""}>Colour</span>
            <input
              type="color"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              value={custom ? design.background : "#2f6bf2"}
              onChange={(e) => onChange({ background: e.target.value })}
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-medium">Banner</legend>
        <div className="grid grid-cols-2 gap-3">
          {ARTS.map((art) => (
            <button key={art.id} type="button" aria-label={`${art.name} banner`} title={art.name} aria-pressed={design.banner === art.id} className={swatch(design.banner === art.id)} onClick={() => onChange({ banner: art.id })}>
              <Banner id={art.id} />
            </button>
          ))}
        </div>
        {isImageId(design.banner) && (
          <div className={`mt-3 ${swatch(true)}`}>
            <Banner id={design.banner} />
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={`pill ${styles.upload}`} disabled={uploading} onClick={() => input.current?.click()}>
            <ImageUp size={16} aria-hidden="true" />
            {uploading ? "Uploading…" : "Upload a picture"}
          </button>
          {design.banner && (
            <button type="button" className="pill" onClick={() => onChange({ banner: "" })}>
              Remove
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          aria-label="Banner picture"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file);
          }}
        />
        <p className="mt-3 text-dim">Pictures are cropped to a wide strip. 1600 × 400 works best.</p>
        <p role="alert" className="mt-2 text-bad empty:hidden">
          {error}
        </p>
      </fieldset>
    </div>
  );
}
