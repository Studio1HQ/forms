import { permanentRedirect } from "next/navigation";

/** The help page became the docs. */
export default function Help() {
  permanentRedirect("/docs");
}
