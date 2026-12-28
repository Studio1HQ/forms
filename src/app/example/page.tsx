import type { Metadata } from "next";
import { FormStage } from "@/components/form-stage";
import { FormView } from "@/components/form-view";
import { JOIN } from "@/lib/access";
import { designOf } from "@/lib/design";
import type { FormDoc } from "@/lib/form";
import { TEMPLATES } from "@/lib/templates";

export const metadata: Metadata = { title: "Example form", description: "Try a form made with One Forms. Nothing you enter is sent.", robots: { index: false } };

/** A real form to try before making one. It is the event template, and nothing in it is sent anywhere. */
const EXAMPLE: FormDoc = {
  ...TEMPLATES.event.doc,
  intro: "This is an example of a form made with One Forms. Try it: nothing you enter is sent.",
  design: { theme: "dark", banner: "glow" },
  successTitle: "That's how it works",
  successMessage: "This was an example, so nothing was sent. On your own form, people see your message here.",
  doneLink: { label: JOIN.label, url: JOIN.path },
};

export default function Example() {
  return (
    <FormStage design={designOf(EXAMPLE)} page branded>
      <main className="m-auto w-full">
        <FormView doc={EXAMPLE} slug={null} example doneLink />
      </main>
    </FormStage>
  );
}
