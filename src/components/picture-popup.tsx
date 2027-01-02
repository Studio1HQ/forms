"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Popup } from "./popup";

type Props = {
  src: string;
  /** What the window is called: the name of the file, or the question. */
  title: string;
  /** Offers to save the picture, under this name. */
  saveAs?: string;
  label?: string;
  className?: string;
  children: ReactNode;
};

/** A name or a small picture that opens the whole picture over the page. */
export function PicturePopup({ src, title, saveAs, label, className, children }: Props) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        className={className}
        onClick={() => {
          setState("loading");
          setOpen(true);
        }}
      >
        {children}
      </button>
      {/* At the end of the page, because a window can't be inside a paragraph, and a table would pass its styles on. */}
      {open &&
        createPortal(
          <Popup title={title} close="Close" wide onClose={() => setOpen(false)}>
            {state === "failed" ? (
              <p>This picture can&rsquo;t be shown.</p>
            ) : (
              <div className={`relative ${state === "loading" ? "min-h-64" : ""}`}>
                {state === "loading" && (
                  <span role="status" className="absolute inset-0 grid place-items-center text-dim">
                    <LoaderCircle size={24} className="animate-spin" aria-hidden="true" />
                    <span className="sr-only">Loading the picture</span>
                  </span>
                )}
                {/* eslint-disable-next-line @next/next/no-img-element -- private, or held in the page */}
                <img
                  src={src}
                  alt={title}
                  onLoad={() => setState("shown")}
                  onError={() => setState("failed")}
                  className={`mx-auto block max-h-[calc(100dvh-13rem)] max-w-full rounded border border-hair ${state === "loading" ? "opacity-0" : ""}`}
                />
              </div>
            )}
            {saveAs && (
              <div className="flex justify-center">
                <a href={src} download={saveAs} className="pill">
                  <Download size={18} aria-hidden="true" />
                  Download
                </a>
              </div>
            )}
          </Popup>,
          document.body,
        )}
    </>
  );
}
