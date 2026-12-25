import { Megaphone } from "lucide-react";

/** Announces a planned feature. Nothing here can be pressed until it works. */
export function BlastSoon() {
  return (
    <section className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[1.25rem] border border-hair p-5">
      <span className="grid size-10 flex-none place-items-center rounded-full bg-raised">
        <Megaphone size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="font-headline font-medium">Send a blast</h2>
        <p className="text-sm text-dim">Email everyone who registered, all at once.</p>
      </div>
      <span className="rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-medium">Coming soon</span>
    </section>
  );
}
