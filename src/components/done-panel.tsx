import Link from "next/link";
import type { FormDoc } from "@/lib/form";
import { webUrl } from "@/lib/links";
import { DONE_LINK_PLAN } from "@/lib/plans";

type Props = { link: FormDoc["doneLink"]; included: boolean; onChange: (link: FormDoc["doneLink"]) => void };

/** The button people see after they submit, leading to the owner's own site. */
export function DonePanel({ link = { label: "", url: "" }, included, onChange }: Props) {
  const change = (part: Partial<typeof link>) => {
    const next = { ...link, ...part };
    onChange(next.label || next.url ? next : undefined);
  };
  const wrong = Boolean(link.url.trim()) && !webUrl(link.url);
  return (
    <fieldset disabled={!included} className="space-y-3">
      <legend className="sr-only">Button after submitting</legend>
      <h2 className="font-medium">Button after submitting</h2>
      {!included && (
        <p className="text-dim">
          Send people to your own site once they submit. Included from the {DONE_LINK_PLAN} plan. <Link href="/settings/plans" className="text-ink underline underline-offset-4">See plans</Link>
        </p>
      )}
      {included && (
        <>
          <input className="control" aria-label="Button text" placeholder="Button text, such as Join our Discord" maxLength={60} value={link.label} onChange={(e) => change({ label: e.target.value })} />
          <input className="control" type="url" aria-label="Button link" placeholder="https://example.com" maxLength={500} value={link.url} aria-invalid={wrong} aria-describedby="done-problem" onChange={(e) => change({ url: e.target.value })} />
          <p id="done-problem" className="text-bad empty:hidden">
            {wrong && "Enter a web address like https://example.com."}
          </p>
        </>
      )}
    </fieldset>
  );
}
