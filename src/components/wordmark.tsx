import { LOGO } from "@/lib/logo";

/** "ONE" in wide, arched capitals with "forms" left-aligned below. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <svg width="112" height="40" viewBox={`0 0 ${LOGO.width} ${LOGO.height}`} className={className} role="img" aria-label="One Forms" fill="currentColor">
      {LOGO.shapes.map((shape) => (
        <path key={shape} fillRule="evenodd" d={shape} />
      ))}
    </svg>
  );
}
