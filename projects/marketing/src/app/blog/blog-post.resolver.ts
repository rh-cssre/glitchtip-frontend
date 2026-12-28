import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { inject } from "@angular/core";
import { ResolveFn } from "@angular/router";
import { EMPTY, catchError, map, of } from "rxjs";
import { PageSeo } from "../shared/seo.service";

/** A post's page metadata and its markdown body. */
export interface BlogPost extends PageSeo {
  markdown: string;
}

export const blogPost: ResolveFn<BlogPost> = (route) => {
  const slug = route.paramMap.get("slug") ?? "";
  return inject(HttpClient)
    .get(`/blog/${slug}.md`, { responseType: "text" })
    .pipe(
      map((raw) => toPost(slug, raw)),
      // A missing post is noindexed; other failures cancel the navigation.
      catchError((error: HttpErrorResponse) =>
        error.status === 404
          ? of({ title: "Post not found", robots: "noindex", markdown: "" })
          : EMPTY,
      ),
    );
};

function toPost(slug: string, raw: string): BlogPost {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  const fields: Record<string, string> = {};
  for (const line of match?.[1].split("\n") ?? []) {
    const kv = line.match(/^(\w+):\s*"?([^"]*?)"?\s*$/);
    if (kv) fields[kv[1]] = kv[2];
  }
  return {
    title: fields.title,
    description: fields.description || undefined,
    image: fields.image || undefined,
    type: "article",
    // Slug dates are ISO; some front matter says "April 9, 2021".
    publishedTime: slug.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || fields.date,
    author: fields.author || undefined,
    markdown: match ? raw.slice(match[0].length) : raw,
  };
}
