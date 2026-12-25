import { linkParts } from "@/lib/links";

/** Text whose web addresses can be pressed. They open in a new tab, so nothing typed into a form is lost. */
export function Linked({ text }: { text: string }) {
  return linkParts(text).map((part, i) =>
    part.href ? (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className="font-bold wrap-anywhere underline-offset-4 hover:underline">
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}
