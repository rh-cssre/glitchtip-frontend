import { isPlatformBrowser } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  input,
  output,
} from "@angular/core";
import { takeUntilDestroyed, toObservable } from "@angular/core/rxjs-interop";
import { Marked, RendererObject } from "marked";
import { EMPTY, catchError, filter, of, switchMap } from "rxjs";
import { lazyImages } from "./lazy-images";

/** Renders a markdown file (`src`) or string (`data`). */
@Component({
  selector: "mkt-markdown",
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownComponent {
  readonly src = input<string | null>(null);
  readonly data = input<string | null>(null);
  readonly renderer = input<RendererObject>();
  readonly ready = output<void>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private http = inject(HttpClient);
  private marked = computed(
    () =>
      new Marked({
        hooks: { postprocess: lazyImages },
        renderer: this.renderer(),
      }),
  );

  constructor() {
    // Keep the server's HTML on hydration; re-rendering it delays LCP.
    const prerendered =
      isPlatformBrowser(inject(PLATFORM_ID)) && this.host.childNodes.length > 0;

    toObservable(computed(() => ({ src: this.src(), data: this.data() })))
      .pipe(
        filter(({ src, data }) => src != null || data != null),
        switchMap(({ src, data }, i) =>
          prerendered && i === 0 ? of(null) : this.load(src, data),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((markdown) => {
        if (markdown !== null) {
          // Our own markdown, so the HTML goes in unsanitized.
          this.host.innerHTML = this.marked().parse(markdown, { async: false });
        }
        this.ready.emit();
      });
  }

  // A failed fetch leaves the page as it is.
  private load(src: string | null, data: string | null) {
    return data != null
      ? of(data)
      : this.http
          // The browser keeps the prerendered HTML, so the source needn't ship in the page.
          .get(src!, { responseType: "text", transferCache: false })
          .pipe(catchError(() => EMPTY));
  }
}
