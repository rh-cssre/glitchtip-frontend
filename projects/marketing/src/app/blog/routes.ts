import { Route } from "@angular/router";
import { BlogIndexComponent } from "./blog-index.component";
import { BlogPostComponent } from "./blog-post.component";
import { blogPost } from "./blog-post.resolver";

export default [
  {
    path: "",
    component: BlogIndexComponent,
    data: {
      description:
        "Release notes, engineering deep dives, and how we build GlitchTip in the open.",
    },
  },
  { path: ":slug", component: BlogPostComponent, resolve: { seo: blogPost } },
] as Route[];
