"use client";

import { useRemembered } from "@/lib/use-remembered";
import { SilverIcon, type IconName } from "./silver";

const TIPS: { icon: IconName; tone: string; name: string; text: string }[] = [
  { icon: "questions", tone: "#1c7ed6", name: "Edit", text: "Press any question." },
  { icon: "preview", tone: "#0c8599", name: "Preview", text: "See what people see." },
  { icon: "open", tone: "#099268", name: "Publish", text: "Get the link to share." },
];

/** Three tips for someone who hasn't published a form yet. Closing them is remembered on this device. */
export function EditorTips() {
  const [closed, close] = useRemembered("editor-tips");
  if (closed) return null;
  return (
    <section aria-label="Tips" className="mb-4 flex flex-col items-start gap-4 rounded-2xl border border-line bg-surface p-4 text-sm sm:flex-row" data-keep>
      <ul className="grid gap-3 sm:flex-1 sm:grid-cols-3">
        {TIPS.map(({ icon, tone, name, text }) => (
          <li key={name} className="flex items-start gap-2.5">
            <SilverIcon name={icon} tone={tone} />
            <span>
              <strong className="block font-medium">{name}</strong>
              <span className="text-dim">{text}</span>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="pill flex-none" onClick={close}>
        Got it
      </button>
    </section>
  );
}
