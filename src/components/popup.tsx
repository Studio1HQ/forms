"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A window over the page. Render it only while it should be open. Escape, Done and a click outside close it. "close" is what that button says where "Done" could be taken for sending something. "wide" gives a picture more room. */
export function Popup({ title, close = "Done", wide = false, onClose, children }: { title: string; close?: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      data-theme="light"
      aria-labelledby="popup-title"
      onClose={onClose}
      onMouseDown={(e) => e.target === dialog.current && dialog.current.close()}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${wide ? "max-w-5xl" : "max-w-lg"} overflow-hidden rounded-2xl border border-line text-sm backdrop:bg-black/60`}
    >
      {/* 2px for the border around it. */}
      <div className="flex max-h-[calc(100dvh-2rem-2px)] flex-col">
        <div className="flex flex-none items-center justify-between gap-4 border-b border-hair py-3 pr-3 pl-6">
          <h2 id="popup-title" className={`min-w-0 text-lg font-medium tracking-tight ${wide ? "truncate" : ""}`}>
            {title}
          </h2>
          <button type="button" className="pill pill-solid flex-none" onClick={() => dialog.current?.close()}>
            {close}
          </button>
        </div>
        {/* "relative" keeps hidden labels in here. Without it they stretch the window, and the title scrolls away when one gets the focus. */}
        <div className="relative min-h-0 space-y-5 overflow-y-auto p-6">{children}</div>
      </div>
    </dialog>
  );
}
