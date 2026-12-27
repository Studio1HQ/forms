"use client";

import { useEffect, useState } from "react";
import { buttonStyle, DEFAULT_LOOK, embedCode, FRAME_HEIGHT, frameUrl, type ButtonLook, type EmbedKind } from "@/lib/embed-code";
import { CopyButton } from "./copy-button";

type Props = { origin: string; slug: string; title: string; label: string; live: boolean; /** The community whose responses are counted, or "". */ code: string };

const KINDS: { kind: EmbedKind; label: string; about: string }[] = [
  { kind: "popup", label: "Popup button", about: "A button that opens the form over your page." },
  { kind: "link", label: "Link button", about: "A button that opens the form in a new tab. It needs no script, so it works in most site builders." },
  { kind: "inline", label: "Inside the page", about: "The form is part of your page and grows with its questions." },
  { kind: "iframe", label: "Iframe", about: "The form in a frame with a fixed height. It needs no script. If your site builder asks for a link to embed, copy the link instead." },
];

const FILLS = { solid: "Filled", outline: "Outline", none: "My site's own style" };
const CORNERS = { round: "Round", soft: "Slightly round", square: "Square" };

/** The style attribute as React wants it. */
const styleOf = (css: string) =>
  Object.fromEntries(css.split(";").filter(Boolean).map((rule) => [rule.slice(0, rule.indexOf(":")).replace(/-(\w)/g, (_, letter) => letter.toUpperCase()), rule.slice(rule.indexOf(":") + 1)]));

/** The ways to put a form on a website, with the code for each. */
export function EmbedForm({ origin, slug, title, label, live, code: ref }: Props) {
  const [kind, setKind] = useState<EmbedKind>("popup");
  const [words, setWords] = useState(label);
  const [look, setLook] = useState(DEFAULT_LOOK);
  const [height, setHeight] = useState(String(FRAME_HEIGHT.usual));
  const button = kind === "popup" || kind === "link";
  const text = words.trim() || label;
  const tall = Math.min(FRAME_HEIGHT.max, Math.max(FRAME_HEIGHT.min, Math.round(Number(height)) || FRAME_HEIGHT.usual));
  const code = embedCode(kind, { origin, slug, label: text, ref, look, title, height: tall });
  const change = (part: Partial<ButtonLook>) => setLook((now) => ({ ...now, ...part }));

  // The same script other sites load, so the button here does exactly what visitors get.
  useEffect(() => {
    if (document.querySelector("script[data-one-forms]")) return;
    const script = document.createElement("script");
    script.src = "/embed.js";
    script.dataset.oneForms = "";
    document.body.append(script);
  }, []);

  const shown = { className: look.fill === "none" ? "underline underline-offset-4" : undefined, style: styleOf(buttonStyle(look)) };

  return (
    <section>
      <h2 className="text-lg font-medium">Add it to your website</h2>
      <div role="group" aria-label="How it appears" className="mt-3 flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button key={k.kind} type="button" aria-pressed={kind === k.kind} className={`pill ${kind === k.kind ? "pill-solid" : ""}`} onClick={() => setKind(k.kind)}>
            {k.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-dim">{KINDS.find((k) => k.kind === kind)!.about}</p>

      {button && (
        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block font-medium">Button text</span>
            <input className="control" maxLength={60} value={words} placeholder={label} onChange={(e) => setWords(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-2 block font-medium">Style</span>
            <select className="control" value={look.fill} onChange={(e) => change({ fill: e.target.value as ButtonLook["fill"] })}>
              {Object.entries(FILLS).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {look.fill !== "none" && (
            <>
              <label className="block">
                <span className="mb-2 block font-medium">Colour</span>
                <input type="color" className="control h-10 cursor-pointer p-1" value={look.color} onChange={(e) => change({ color: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-2 block font-medium">Corners</span>
                <select className="control" value={look.corners} onChange={(e) => change({ corners: e.target.value as ButtonLook["corners"] })}>
                  {Object.entries(CORNERS).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      )}
      {kind === "iframe" && (
        <label className="mt-4 block max-w-48 text-sm">
          <span className="mb-2 block font-medium">Height in pixels</span>
          <input type="number" className="control" min={FRAME_HEIGHT.min} max={FRAME_HEIGHT.max} step={50} value={height} onChange={(e) => setHeight(e.target.value)} onBlur={() => setHeight(String(tall))} />
        </label>
      )}

      <div className="mt-4 overflow-hidden rounded-2xl border border-line">
        {button && (
          <div className="flex min-h-28 flex-col items-center justify-center gap-3 border-b border-hair bg-white p-5 text-center text-black">
            {kind === "link" ? (
              <a href={`${origin}/f/${slug}${ref && `?ref=${ref}`}`} target="_blank" rel="noopener" {...shown}>
                {text}
              </a>
            ) : (
              // Until the form is published there is nothing to open.
              <button type="button" {...(live && { "data-one-form": slug, "data-ref": ref || undefined })} {...shown}>
                {text}
              </button>
            )}
            {live && <p className="text-xs text-black/60">Press it to try it.</p>}
          </div>
        )}
        <pre tabIndex={0} aria-label="Code" className="overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
          {code}
        </pre>
        <div className="flex flex-wrap justify-end gap-2 border-t border-hair p-3">
          {kind === "iframe" && <CopyButton text={frameUrl({ origin, slug, ref })} label="Copy link only" />}
          <CopyButton text={code} label="Copy code" />
        </div>
      </div>
    </section>
  );
}
