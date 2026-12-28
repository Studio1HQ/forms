"use client";

import Link from "next/link";
import { CopyButton } from "./copy-button";
import { Popup } from "./popup";
import { SilverIcon, type IconName } from "./silver";

/** Shown once a form has been published: its link, and what to do with it. */
export function LiveDialog({ id, slug, onQr, onClose }: { id: string; slug: string; onQr: () => void; onClose: () => void }) {
  const path = `/f/${slug}`;
  const next = "flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-left hover:bg-raised";
  const line = (icon: IconName, tone: string, title: string, text: string) => (
    <>
      <SilverIcon name={icon} tone={tone} />
      <span>
        <strong className="block font-medium">{title}</strong>
        <span className="text-dim">{text}</span>
      </span>
    </>
  );
  return (
    <Popup title="Your form is live" onClose={onClose}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line p-3 pl-4">
        <p className="min-w-0 flex-1 basis-52 truncate">
          {window.location.host}
          {path}
        </p>
        <CopyButton path={path} label="Copy link" />
      </div>
      <div className="space-y-2">
        <a href={path} target="_blank" rel="noreferrer" className={next}>
          {line("open", "#1c7ed6", "Try it yourself", "Send a test response. You can delete it afterwards.")}
        </a>
        <button type="button" className={next} onClick={onQr}>
          {line("qr", "#0c8599", "QR code", "For posters, slides and badges.")}
        </button>
        <Link href={`/forms/${id}/share`} className={next} onClick={onClose}>
          {line("share", "#e8590c", "Embed or invite", "Put it on your site, or email it to people.")}
        </Link>
      </div>
    </Popup>
  );
}
