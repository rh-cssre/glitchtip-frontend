import { ResolveFn, Route } from "@angular/router";
import { PageSeo } from "../shared/seo.service";
import { DocumentationLayoutComponent } from "./documentation-layout.component";
import { DocumentationIndexComponent } from "./documentation-index.component";
import { DocumentationPageComponent } from "./documentation-page.component";
import { findDoc } from "./docs-nav";

const docSeo: ResolveFn<PageSeo> = (route) => {
  const slug = route.paramMap.get("slug") ?? "";
  const doc = findDoc(slug);
  const name = doc?.title ?? titleFromSlug(slug);
  return {
    title: `${name} | Documentation`,
    description: doc?.description,
    breadcrumb: name,
  };
};

function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default [
  {
    path: "",
    component: DocumentationLayoutComponent,
    children: [
      {
        path: "",
        component: DocumentationIndexComponent,
        data: {
          description:
            "Guides for GlitchTip: getting started, error tracking, performance, uptime monitoring, logs, and self-hosting.",
        },
      },
      {
        path: ":slug",
        component: DocumentationPageComponent,
        resolve: { seo: docSeo },
      },
    ],
  },
] as Route[];
