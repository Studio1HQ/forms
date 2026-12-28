"use client";

import { useState } from "react";
import { ARTS, BANNER, bannerPixels, bannerPrompt, COVER, coverPicture, hasOwnCover, OWN_COVER, type Design } from "@/lib/design";
import { Banner } from "./art";
import { BannerFrame } from "./banner-frame";
import { CopyButton } from "./copy-button";
import { PictureButton } from "./picture-button";

/** Pictures at most this tall, in percent of their width, are shown whole. */
const WIDE = 50;

type Props = { formId: string; title: string; design: Design; /** While the link preview is made from the banner. */ making?: boolean; onChange: (change: Partial<Design>) => void };

/** Dark or light, a banner, and the picture for the form's link. The typeface is the same on every form. */
export function DesignPanel({ formId, title, design, making = false, onChange }: Props) {
  const [idea, setIdea] = useState("");
  const prompt = bannerPrompt(title, idea, design.theme, design.bannerHeight);
  const size = bannerPixels(design.bannerHeight);
  const cover = coverPicture(design);
  const own = hasOwnCover(design);
  const adjusted = design.bannerHeight !== undefined || design.bannerX !== undefined || design.bannerY !== undefined;
  /** A new picture starts centred. The banner takes the shape of a wide one, so all of it shows. */
  const choose = (banner: string, percent = 0) =>
    onChange({ banner, bannerX: undefined, bannerY: undefined, ...(percent >= BANNER.min && percent <= WIDE && { bannerHeight: percent }) });
  const swatch = (chosen: boolean) =>
    `relative isolate block overflow-hidden rounded-lg outline-offset-2 ${chosen ? "outline-2 outline-ink" : "outline outline-line hover:outline-muted"}`;

  return (
    <div className="space-y-8 p-5 text-sm">
      <h1 className="font-headline text-2xl font-medium tracking-tight">Design</h1>

      <fieldset>
        <legend className="mb-3 font-medium">Background</legend>
        <div className="grid grid-cols-2 gap-3">
          {(["dark", "light"] as const).map((theme) => (
            <button key={theme} type="button" aria-pressed={design.theme === theme} className={`h-14 ${theme === "dark" ? "bg-(--night) text-white" : "bg-white text-black"} ${swatch(design.theme === theme)}`} onClick={() => onChange({ theme })}>
              {theme === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-medium">Banner</legend>
        <div className="grid grid-cols-2 gap-3">
          {ARTS.map((art) => (
            <button key={art.id} type="button" aria-label={`${art.name} banner`} title={art.name} aria-pressed={design.banner === art.id} className={swatch(design.banner === art.id)} onClick={() => choose(art.id)}>
              <Banner design={{ banner: art.id }} />
            </button>
          ))}
        </div>
        {design.banner && <BannerFrame design={design} onChange={onChange} />}
        <div className="mt-4 flex flex-wrap gap-2">
          <PictureButton formId={formId} label="Upload a picture" name="Banner picture" onUpload={choose} />
          {adjusted && (
            <button type="button" className="pill" onClick={() => onChange({ bannerHeight: undefined, bannerX: undefined, bannerY: undefined })}>
              Reset
            </button>
          )}
          {design.banner && (
            <button type="button" className="pill" onClick={() => onChange({ banner: "", bannerHeight: undefined, bannerX: undefined, bannerY: undefined })}>
              Remove
            </button>
          )}
        </div>
        <p className="mt-3 text-dim">
          {size.width} × {size.height} pixels
        </p>
      </fieldset>

      <section>
        <h2 className="mb-3 font-medium">Link preview</h2>
        <div className="relative overflow-hidden rounded-xl border border-line" aria-busy={making}>
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded
            <img src={cover.url} alt="Picture shown with the link" className={`block w-full object-cover ${making ? "opacity-40" : ""}`} style={{ aspectRatio: COVER.width / COVER.height }} />
          )}
          <p role="status" className="absolute top-3 left-3 rounded-full bg-ink px-3 py-1 text-surface empty:hidden">
            {making && "Making the picture…"}
          </p>
          <p className="truncate px-4 py-3 font-medium">{title || "Untitled form"}</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <PictureButton formId={formId} label={own ? "Change picture" : "Use another picture"} name="Link preview picture" onUpload={(id) => onChange({ cover: id, coverOf: OWN_COVER })} />
          {own && (
            <button type="button" className="pill" onClick={() => onChange({ cover: undefined, coverOf: undefined })}>
              {design.banner ? "Use the banner" : "Remove"}
            </button>
          )}
        </div>
        <p className="mt-3 text-dim">
          {own || cover ? "Shown when the form's link is shared." : "Add a banner or a picture to show one when the form's link is shared."} Best at {COVER.width} × {COVER.height} pixels.
        </p>
      </section>

      <section>
        <h2 className="mb-3 font-medium">Make a banner with AI</h2>
        <div className="overflow-hidden rounded-2xl border border-line focus-within:border-ink">
          <textarea
            aria-label="What the banner shows"
            rows={2}
            maxLength={500}
            placeholder="Describe your banner"
            className="block field-sizing-content min-h-16 w-full resize-none bg-transparent px-4 py-3 text-base placeholder:text-muted focus:outline-none sm:text-sm"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
          />
          <p tabIndex={0} role="group" aria-label="Prompt" className="max-h-40 overflow-y-auto border-t border-hair bg-raised px-4 py-3 text-[0.8125rem] leading-relaxed whitespace-pre-line text-dim [scrollbar-width:none]">
            {prompt}
          </p>
          <div className="flex justify-end border-t border-hair p-2">
            <CopyButton text={prompt} label="Copy prompt" />
          </div>
        </div>
      </section>
    </div>
  );
}
