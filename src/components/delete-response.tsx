"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { ConfirmDialog } from "./confirm-dialog";

type Props = { formId: string; id: string; /** Who sent it, or "" when nobody knows. */ from: string; /** The page to show afterwards. */ next: string };

/** Deletes one response, such as a test or one its sender wants removed. */
export function DeleteResponse({ formId, id, from, next }: Props) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      {/* On phones only the icon shows, which leaves room for the name beside it. */}
      <button type="button" className="pill flex-none max-sm:size-9 max-sm:p-0" onClick={() => setAsking(true)}>
        <Trash2 size={16} aria-hidden="true" />
        <span className="max-sm:sr-only">Delete</span>
      </button>
      {asking && (
        <ConfirmDialog
          title="Delete this response?"
          text={`${from ? `The answers from “${from}”` : "These answers"} will be deleted. You can't undo this. Copies already sent to Slack, Google Sheets or by email stay there.`}
          action="Delete response"
          onConfirm={async () => {
            const res = await api(`/api/forms/${formId}/responses/${id}`, "DELETE");
            return res.ok ? undefined : res.error;
          }}
          onClose={() => setAsking(false)}
          onDone={() => {
            router.replace(next, { scroll: false });
            router.refresh();
          }}
        />
      )}
    </>
  );
}
