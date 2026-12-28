import { Component, ChangeDetectionStrategy } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { MarkdownComponent } from "projects/marketing/src/app/shared/markdown/markdown.component";
import { ApiRow, PreviewDocComponent } from "../docs/preview-doc.component";

@Component({
  selector: "preview-brand-markdown",
  imports: [MarkdownComponent, PreviewDocComponent],
  // The example uses data, so the component never calls HttpClient.
  providers: [{ provide: HttpClient, useValue: {} }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <preview-doc
      title="Markdown"
      status="stable"
      description="Renders a markdown file (src) or a string (data) into its own element. On a prerendered page it keeps the server's HTML instead of rendering again. Images load lazily and keep their size."
      [whenToUse]="whenToUse"
      [dos]="dos"
      [donts]="donts"
      a11y="Headings, lists and links render as real elements, so heading order comes from the markdown. Write one h1 per page and start sections at h2."
      [api]="api"
      [code]="code"
    >
      <div class="preview-section preview-narrow">
        <div class="preview-section__title">From a string</div>
        <mkt-markdown [data]="sample" />
      </div>
    </preview-doc>
  `,
})
export class BrandMarkdownPreview {
  readonly sample = `## Install with Docker

Run GlitchTip on your own server. It needs **Postgres** and a small container, and works with any [MIT sentry SDK](https://github.com/getsentry).

1. Copy the compose file
2. Set a secret key
3. Start it

\`\`\`
docker compose up -d
\`\`\`

\`\`\`yaml
services:
  web:
    image: glitchtip/glitchtip
\`\`\`
`;
  readonly whenToUse = [
    "Docs, blog posts and legal pages written as markdown files",
    "Short copy that is easier to write as markdown than as markup",
  ];
  readonly dos = [
    "Use our own markdown only; the HTML is not sanitized",
    "Listen for ready when the page needs to act after rendering",
  ];
  readonly donts = [
    "Render user-submitted text with it",
    "Set both src and data; data wins",
  ];
  readonly api: ApiRow[] = [
    {
      name: "src",
      type: "string | null",
      default: "null",
      description:
        "URL of a markdown file. A failed fetch leaves the page as it is",
    },
    {
      name: "data",
      type: "string | null",
      default: "null",
      description: "Markdown text to render",
    },
    {
      name: "renderer",
      type: "RendererObject",
      default: "",
      description: "Overrides for how tokens render, such as headings",
    },
    {
      name: "(ready)",
      type: "void",
      default: "",
      description: "Emits after each render, or once on a prerendered page",
    },
  ];
  readonly code = `<mkt-markdown src="/assets/docs/install.md" (ready)="onReady()" />

<mkt-markdown [data]="text" />`;
}
