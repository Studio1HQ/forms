const GAP = 6;
const EDGE = 8;

/**
 * Puts a menu under the button that opens it, with their right edges in line. Without room for all of it there, it goes above.
 * With an inset, it starts that much to the left of the button, so that their texts are in line. It always stays in the window.
 */
export function under(button: HTMLElement, menu: HTMLElement, inset?: number) {
  const at = button.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  // A closed menu has no height, so it is laid out for a moment without being seen.
  Object.assign(menu.style, { display: "block", visibility: "hidden" });
  const { offsetHeight: height, offsetWidth: width } = menu;
  Object.assign(menu.style, { display: "", visibility: "" });
  const below = at.bottom + GAP;
  const above = at.top - GAP - height;
  const top = below + height > clientHeight - EDGE && above >= EDGE ? above : below;
  const inside = (offset: number) => `${Math.max(EDGE, Math.min(offset, clientWidth - EDGE - width))}px`;
  const side = inset === undefined ? { right: inside(clientWidth - at.right) } : { left: inside(at.left - inset) };
  Object.assign(menu.style, { top: `${top}px`, ...side });
}
