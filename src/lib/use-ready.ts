import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * The type for a form's submit button. Until the page's code has loaded, the button does nothing:
 * the browser would send the form itself, reload the page and lose what was typed.
 */
export function useSubmitType(): "submit" | "button" {
  return useSyncExternalStore(never, () => "submit", () => "button");
}
