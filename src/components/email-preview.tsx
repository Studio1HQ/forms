"use client";

import { useEffect, useState } from "react";

/** An email as people will see it. */
export function EmailPreview({ html }: { html: string }) {
  // This page may only show pictures from its own site, which has the same ones as the emails' address.
  // The preview scrolls without showing a bar, as every page does.
  const page = html.replace(/(<img src=")https?:\/\/[^/"]+/g, `$1${window.location.origin}`).replace("</head>", "<style>html{scrollbar-width:none}</style></head>");
  // Follows the typing a moment later, since each change draws the whole email again.
  const [shown, setShown] = useState(page);
  useEffect(() => {
    const timer = setTimeout(() => setShown(page), 300);
    return () => clearTimeout(timer);
  }, [page]);

  return <iframe title="How the email looks" sandbox="" srcDoc={shown} className="h-96 w-full rounded-lg border border-hair" />;
}
