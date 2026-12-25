import type { LucideIcon } from "lucide-react";

/** The metal that line icons are drawn in. FormBar puts it on the page once. */
export function SilverLine() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <linearGradient id="silver-line" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="19" y2="22">
        <stop stopColor="#c4c8cf" />
        <stop offset="0.35" stopColor="#7d828b" />
        <stop offset="0.6" stopColor="#a9aeb7" />
        <stop offset="1" stopColor="#6d727b" />
      </linearGradient>
    </svg>
  );
}

/** A line icon in silver. It turns to ink when its button is hovered or on. */
export function SilverIcon({ Icon, size = 18 }: { Icon: LucideIcon; size?: number }) {
  return <Icon size={size} strokeWidth={2} color="url(#silver-line)" className="flex-none" aria-hidden="true" />;
}
