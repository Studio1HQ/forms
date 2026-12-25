"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { use, type ReactNode } from "react";
import { FormBar } from "./form-bar";
import { FormContext, type Info } from "./form-context";

export function FormInfo({ value, children }: { value: Info; children: ReactNode }) {
  return <FormContext value={value}>{children}</FormContext>;
}

/** Shows the moment a tab is pressed, until its content arrives. */
export function TabLoading() {
  const info = use(FormContext);
  const path = usePathname();
  const view = useSearchParams().get("view");
  if (!info) return null;
  const page = path.split("/")[3];
  const tab = page === "responses" || page === "insights" ? page : page ? "share" : view === "design" || view === "settings" ? view : "questions";
  return (
    <>
      <FormBar id={info.id} slug={info.slug} title={info.title} status={info.status} canEdit={info.canEdit} tab={tab} />
      <div role="status" aria-label="Loading" className="mx-auto w-full max-w-3xl flex-1 animate-pulse space-y-4 px-5 py-10">
        <div className="h-9 w-48 rounded-lg bg-raised" />
        <div className="h-32 rounded-2xl bg-raised" />
        <div className="h-32 rounded-2xl bg-raised" />
      </div>
    </>
  );
}
