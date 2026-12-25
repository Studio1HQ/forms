import { emailsOf, MOST_NOTICES, type FormDoc } from "@/lib/form";
import styles from "./editor.module.css";

type Props = { doc: FormDoc; onChange: (emails: NonNullable<FormDoc["emails"]>) => void };

/** Which emails go out when a response arrives. */
export function EmailPanel({ doc, onChange }: Props) {
  const emails = emailsOf(doc);
  const asks = doc.fields.some((field) => field.type === "email");
  const rows = [
    { key: "confirm", label: "Email people a confirmation", about: asks ? "Sent to the address they enter, with your heading and message." : "Add an Email question so there is an address to send it to." },
    { key: "notify", label: "Email me new responses", about: `Sent to the person who made the form, up to ${MOST_NOTICES} a day.` },
  ] as const;
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Emails</legend>
      <h2 className="font-medium">Emails</h2>
      {rows.map(({ key, label, about }) => (
        <label key={key} className="flex items-start justify-between gap-4">
          <span>
            {label}
            <span className="block text-dim">{about}</span>
          </span>
          <input type="checkbox" role="switch" className={`${styles.switch} shrink-0`} checked={emails[key]} onChange={(e) => onChange({ ...emails, [key]: e.target.checked })} />
        </label>
      ))}
    </fieldset>
  );
}
