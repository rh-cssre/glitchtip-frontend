import { DestroyRef } from "@angular/core";

// Browser-only, so no-JS readers and crawlers never get a hidden image.
export function fadeInLazyImages(root: HTMLElement, destroyRef: DestroyRef) {
  const mark = (img: HTMLImageElement, includeOnScreen: boolean) => {
    if (img.loading !== "lazy" || img.complete) return;
    if (!includeOnScreen && img.getBoundingClientRect().top < innerHeight)
      return;
    img.classList.add("mkt-fade-in");
    const done = () => img.classList.add("is-loaded");
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  };

  // Already painted: leave anything on screen alone.
  root.querySelectorAll("img").forEach((img) => mark(img, false));

  // Added later (route changes, markdown renders): not painted yet, so any is fine.
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof HTMLImageElement) mark(node, true);
        else if (node instanceof HTMLElement)
          node.querySelectorAll("img").forEach((img) => mark(img, true));
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  destroyRef.onDestroy(() => observer.disconnect());
}
