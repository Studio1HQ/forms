"use client";

import { useMemo, useState } from "react";
import { qrPng, qrSvg, svgUrl } from "@/lib/qr";
import { remember, SHARED } from "@/lib/use-remembered";
import { Popup } from "./popup";

/** The QR code for a form's link, to download or copy. Render it only while it should be open. */
export function QrDialog({ link, title, live, onClose }: { link: string; title: string; live: boolean; onClose: () => void }) {
  const svg = useMemo(() => qrSvg(link), [link]);
  const [state, setState] = useState("");

  function say(message: string) {
    setState(message);
    setTimeout(() => setState(""), 2000);
  }

  function save(blob: Blob, type: "png" | "svg") {
    const name = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name || "form"}-qr-code.${type}`;
    a.click();
    remember(SHARED);
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }

  return (
    <Popup title="QR code" onClose={onClose}>
      {!live && <p className="rounded-xl bg-raised px-4 py-3">Publish this form before you share the code.</p>}
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, so there is nothing to optimise */}
      <img src={svgUrl(svg)} alt={`QR code that opens ${title || "this form"}`} width={320} height={320} className="mx-auto h-auto w-full max-w-80 rounded-2xl border border-hair" />
      <p className="text-center break-all text-dim">{link.replace(/^https?:\/\//, "")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="pill pill-solid" onClick={() => qrPng(svg).then((png) => save(png, "png"), () => say("Couldn't make the picture"))}>
          Download PNG
        </button>
        <button type="button" className="pill" onClick={() => save(new Blob([svg], { type: "image/svg+xml" }), "svg")}>
          Download SVG
        </button>
        <button
          type="button"
          className="pill"
          // The picture is passed as a promise, because Safari only lets a click copy right away.
          onClick={async () => {
            const done = await Promise.resolve()
              .then(() => navigator.clipboard.write([new ClipboardItem({ "image/png": qrPng(svg) })]))
              .then(() => true, () => false);
            say(done ? "Copied" : "Couldn't copy");
            if (done) remember(SHARED);
          }}
        >
          <span aria-live="polite">{state || "Copy picture"}</span>
        </button>
      </div>
    </Popup>
  );
}
