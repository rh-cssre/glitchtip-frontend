import {
  AfterViewChecked,
  Component,
  OnInit,
  ViewEncapsulation,
  inject,
  ChangeDetectionStrategy,
} from "@angular/core";

import { HighlightService } from "../shared/highlight.service";
import { MarkdownComponent } from "../shared/markdown/markdown.component";
import { ActivatedRoute } from "@angular/router";
import { PageShellComponent } from "../shared/page-shell/page-shell.component";
import { flattenedPlatforms } from "src/app/settings/projects/new-project/platform-picker/platforms-for-picker";

@Component({
  imports: [MarkdownComponent, PageShellComponent],
  templateUrl: "./sdkdocs.component.html",
  styleUrls: ["./sdkdocs.component.scss"],
  preserveWhitespaces: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.Emulated,
})
export class SDKDocsComponent implements AfterViewChecked, OnInit {
  private highlightService = inject(HighlightService);
  private route = inject(ActivatedRoute);

  slug: string | null = null;
  title?: string;

  ngAfterViewChecked() {
    this.highlightService.highlightAll();
  }

  ngOnInit() {
    const sdk = this.route.snapshot.params.slug;
    this.slug = `/static/sdk-docs/${sdk}.md`;
    this.title = flattenedPlatforms.find(
      (platform) => platform.id === sdk,
    )?.name;
  }
}
