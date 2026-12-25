"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import styles from "./insights.module.css";

/** A list shown a page at a time. Lists that fit on one page have no arrows. */
export function PagedList({ name, className, size, children }: { name: string; className: string; size: number; children: ReactNode[] }) {
  const [asked, setAsked] = useState(0);
  const pages = Math.ceil(children.length / size);
  // The list can get shorter while the page is open.
  const page = Math.min(asked, Math.max(0, pages - 1));
  const first = page * size;
  const shown = children.slice(first, first + size);
  return (
    <>
      {/* The last page is as tall as the others, so the arrows stay under the pointer. */}
      <ul className={className} aria-label={name} style={pages > 1 ? ({ "--rows": size } as CSSProperties) : undefined}>
        {shown}
      </ul>
      {pages > 1 && (
        <nav className={styles.pager} aria-label={`${name} pages`}>
          <span role="status">
            {first + 1}–{first + shown.length} of {children.length}
          </span>
          <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => setAsked(page - 1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Next page" disabled={page === pages - 1} onClick={() => setAsked(page + 1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </>
  );
}
