import { DatePipe, isPlatformBrowser } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import {
  Component,
  OnInit,
  ElementRef,
  PLATFORM_ID,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";
import { PageShellComponent } from "../shared/page-shell/page-shell.component";
import { addCodeCopyButtons } from "../shared/code-copy";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { MarkdownComponent } from "../shared/markdown/markdown.component";
import { HighlightService } from "../shared/highlight.service";
import { BlogPost } from "./blog-post.resolver";

interface BlogRef {
  title: string;
  route: string;
  date?: string;
  description?: string;
}

@Component({
  selector: "app-blog-post",
  imports: [MarkdownComponent, PageShellComponent, RouterLink, DatePipe],
  templateUrl: "./blog-post.component.html",
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: "./blog-post.component.scss",
})
export class BlogPostComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private highlight = inject(HighlightService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private platformId = inject(PLATFORM_ID);

  private readonly post = toSignal(
    this.route.data.pipe(map((data) => data["seo"] as BlogPost)),
    { requireSync: true },
  );
  protected readonly title = computed(() => this.post().title);
  protected readonly cleanedMarkdown = computed(() => this.post().markdown);
  protected readonly postDate = computed(() => this.post().publishedTime);

  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get("slug") ?? "")),
    { requireSync: true },
  );
  private readonly index = signal<BlogRef[] | null>(null);

  /**
   * Neighbours in the newest-first manifest: the entry before the current post
   * is newer, the one after is older. Drives the post pager.
   */
  private readonly currentIndex = computed(() => {
    const list = this.index();
    const s = this.slug();
    if (!list || !s) {
      return -1;
    }
    return list.findIndex((p) => p.route.replace(/^\/blog\//, "") === s);
  });

  protected readonly newerPost = computed<BlogRef | null>(() => {
    const i = this.currentIndex();
    return i > 0 ? (this.index()?.[i - 1] ?? null) : null;
  });

  protected readonly olderPost = computed<BlogRef | null>(() => {
    const list = this.index();
    const i = this.currentIndex();
    return list && i >= 0 && i < list.length - 1 ? list[i + 1] : null;
  });

  ngOnInit(): void {
    this.http
      .get<BlogRef[]>("/blog/blogIndex.json")
      .subscribe((data) => this.index.set(data));
  }

  onReady(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.highlight.highlightAll();
    addCodeCopyButtons(this.host.nativeElement);
  }
}
