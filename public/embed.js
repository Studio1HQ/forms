/*
 * One Forms on your site.
 *
 *   <button data-one-form="FORM">Register</button>      opens the form over the page
 *   <div data-one-form-inline="FORM"></div>             shows the form inside the page
 *
 * Add data-ref="CODE" to count responses for a community. Without it, ?ref=CODE on your page is used.
 * From code: OneForms.open("FORM", { ref: "CODE" }) and OneForms.close().
 * When someone submits, "oneforms:submitted" fires on document, with event.detail.form.
 */
(() => {
  if (window.OneForms) return;
  const origin = new URL(document.currentScript.src).origin;
  const frames = new Map();
  let dialog;

  const css = `
    .one-forms-dialog { position: fixed; inset: 0; width: min(42rem, calc(100vw - 1.5rem)); max-width: none; max-height: none; height: fit-content; margin: auto; padding: 0; border: 0; border-radius: 1.5rem; overflow: hidden; background: transparent; opacity: 0; box-shadow: 0 32px 90px rgb(0 0 0 / .5); }
    .one-forms-dialog::backdrop { background: rgb(8 8 10 / .62); }
    .one-forms-dialog[data-ready] { opacity: 1; animation: one-forms-in .2s ease-out; }
    .one-forms-dialog iframe { height: min(26rem, calc(100dvh - 1.5rem)); max-height: calc(100dvh - 1.5rem); transition: height .16s ease-out; }
    .one-forms-close { all: unset; box-sizing: border-box; position: absolute; z-index: 1; top: .875rem; right: .875rem; display: grid; place-items: center; width: 2.25rem; height: 2.25rem; border-radius: 50%; background: #2b2a2e; color: #fff; cursor: pointer; }
    .one-forms-close:hover { background: #3c3b40; }
    .one-forms-close:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    .one-forms-frame { display: block; width: 100%; border: 0; }
    [data-one-form-inline] .one-forms-frame { height: 32rem; border-radius: 1.5rem; }
    @keyframes one-forms-in { from { opacity: 0; transform: translateY(12px); } }
    @media (prefers-reduced-motion: reduce) { .one-forms-dialog[data-ready] { opacity: 1; animation: none; } .one-forms-dialog iframe { transition: none; } }`;

  function createFrame(form, ref, title) {
    if (!document.getElementById("one-forms-css")) {
      document.head.append(Object.assign(document.createElement("style"), { id: "one-forms-css", textContent: css }));
    }
    const frame = document.createElement("iframe");
    const page = new URLSearchParams(location.search);
    const code = ref || page.get("ref");
    const pass = new URLSearchParams(code ? { ref: code } : {});
    // The form's Insights page counts views by these, as it does for the form's own link.
    for (const tag of ["utm_source", "utm_medium", "utm_campaign"]) if (page.get(tag)) pass.set(tag, page.get(tag));
    frame.className = "one-forms-frame";
    frame.title = title || "Form";
    frame.src = `${origin}/embed/${encodeURIComponent(form)}${pass.size ? `?${pass}` : ""}`;
    frames.set(frame, form);
    return frame;
  }

  function close() {
    dialog?.close();
  }

  function open(form, { ref, title } = {}) {
    close();
    const current = document.createElement("dialog");
    const button = Object.assign(document.createElement("button"), { type: "button", className: "one-forms-close" });
    const frame = createFrame(form, ref, title);
    const scroll = document.documentElement.style.overflow;
    button.setAttribute("aria-label", "Close");
    button.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
    button.onclick = () => current.close();
    current.className = "one-forms-dialog";
    current.setAttribute("aria-label", frame.title);
    current.append(button, frame);
    // A click on the dialog itself, not on what is in it, is a click on the backdrop.
    current.onclick = (event) => event.target === current && current.close();
    current.onclose = () => {
      frames.delete(frame);
      current.remove();
      document.documentElement.style.overflow = scroll;
      if (dialog === current) dialog = undefined;
    };
    dialog = current;
    document.body.append(current);
    document.documentElement.style.overflow = "hidden";
    current.showModal();
    // The first height shows it. If that never comes, show whatever did load.
    setTimeout(() => (current.dataset.ready = ""), 4000);
  }

  function fillInline() {
    for (const box of document.querySelectorAll("[data-one-form-inline]:not([data-one-form-ready])")) {
      box.setAttribute("data-one-form-ready", "");
      const frame = createFrame(box.dataset.oneFormInline, box.dataset.ref, box.dataset.title);
      // It grows with the form, so it never needs a scrollbar of its own.
      frame.setAttribute("scrolling", "no");
      box.append(frame);
    }
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-one-form]");
    if (!trigger) return;
    event.preventDefault();
    open(trigger.dataset.oneForm, { ref: trigger.dataset.ref, title: trigger.dataset.title || trigger.textContent.trim() });
  });

  window.addEventListener("message", (event) => {
    if (event.origin !== origin || event.data?.source !== "one-forms") return;
    for (const [frame, form] of frames) {
      if (frame.contentWindow !== event.source) continue;
      if (event.data.type === "height") {
        frame.style.height = `${Math.ceil(event.data.height)}px`;
        if (dialog?.contains(frame)) dialog.dataset.ready = "";
      }
      if (event.data.type === "close" && dialog?.contains(frame)) close();
      if (event.data.type === "submitted") document.dispatchEvent(new CustomEvent("oneforms:submitted", { detail: { form } }));
    }
  });

  window.OneForms = { open, close };
  // Also catches places for forms that an app adds later.
  new MutationObserver(fillInline).observe(document.documentElement, { childList: true, subtree: true });
  fillInline();
})();
