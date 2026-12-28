import { DOCUMENT } from "@angular/common";
import { Injectable, Injector, inject } from "@angular/core";
import { Meta, Title } from "@angular/platform-browser";
import { Router } from "@angular/router";

const SITE_URL = "https://glitchtip.com";
const SITE_NAME = "GlitchTip";
const DEFAULT_DESCRIPTION =
  "GlitchTip is an open source, Sentry API compatible error tracking platform.";
const DEFAULT_IMAGE = `${SITE_URL}/assets/og-default.png`;
export const ORGANIZATION = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
};
export const WEBSITE = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  publisher: { "@id": ORGANIZATION["@id"] },
};

export interface PageSeo {
  title?: string;
  description?: string;
  image?: string;
  type?: "website" | "article";
  publishedTime?: string;
  author?: string;
  // Page name for breadcrumbs when the title carries more, such as a section.
  breadcrumb?: string;
  // For example "noindex" on pages search engines should skip.
  robots?: string;
  // schema.org entities for the page; breadcrumbs are added for nested pages.
  schema?: Record<string, unknown>[];
}

// Section names for breadcrumbs, keyed by first path segment.
const SECTIONS: Record<string, string> = {
  blog: "Blog",
  documentation: "Documentation",
  sdkdocs: "SDK documentation",
};

@Injectable({ providedIn: "root" })
export class SeoService {
  private titleService = inject(Title);
  private meta = inject(Meta);
  private injector = inject(Injector);
  private document = inject(DOCUMENT);

  setPageSeo(seo: PageSeo = {}) {
    const bareTitle = seo.title || SITE_NAME;
    const fullTitle = seo.title ? `${seo.title} | ${SITE_NAME}` : SITE_NAME;
    const description = seo.description || DEFAULT_DESCRIPTION;
    const path = this.injector.get(Router).url.split("#")[0].split("?")[0];
    // Pages are served from folders, so the canonical form ends in a slash.
    const url = SITE_URL + path.replace(/\/?$/, "/");
    const image = this.absoluteUrl(seo.image) || DEFAULT_IMAGE;
    const type = seo.type || "website";

    this.titleService.setTitle(fullTitle);
    this.upsert("name", "description", description);
    this.upsert("property", "og:title", bareTitle);
    this.upsert("property", "og:description", description);
    this.upsert("property", "og:url", url);
    this.upsert("property", "og:image", image);
    this.upsert("property", "og:type", type);
    this.upsert("name", "twitter:card", "summary_large_image");
    this.upsert("name", "twitter:title", bareTitle);
    this.upsert("name", "twitter:description", description);
    this.upsert("name", "twitter:image", image);

    if (seo.publishedTime) {
      this.upsert("property", "article:published_time", seo.publishedTime);
    } else {
      this.meta.removeTag('property="article:published_time"');
    }

    if (seo.robots) {
      this.upsert("name", "robots", seo.robots);
    } else {
      this.meta.removeTag('name="robots"');
    }

    this.setCanonical(url);
    this.setSchema([
      ...(seo.schema ?? []),
      ...(type === "article"
        ? [this.blogPosting(seo, { bareTitle, description, image, url })]
        : []),
      ...this.breadcrumbs(path, seo.breadcrumb ?? bareTitle),
    ]);
  }

  private blogPosting(
    seo: PageSeo,
    page: {
      bareTitle: string;
      description: string;
      image: string;
      url: string;
    },
  ) {
    return {
      "@type": "BlogPosting",
      headline: page.bareTitle,
      description: page.description,
      image: page.image,
      url: page.url,
      mainEntityOfPage: page.url,
      datePublished: seo.publishedTime,
      publisher: ORGANIZATION,
      author: seo.author
        ? { "@type": "Person", name: seo.author }
        : ORGANIZATION,
    };
  }

  private breadcrumbs(path: string, title: string) {
    const [section, page] = path.split("/").filter(Boolean);
    if (!page || !SECTIONS[section]) return [];
    const crumbs = [
      ["Home", "/"],
      [SECTIONS[section], `/${section}/`],
      [title, `/${section}/${page}/`],
    ];
    return [
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map(([name, href], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: SITE_URL + href,
        })),
      },
    ];
  }

  private setSchema(entities: Record<string, unknown>[]) {
    this.document.getElementById("seo-schema")?.remove();
    if (!entities.length) return;
    const script = this.document.createElement("script");
    script.id = "seo-schema";
    script.type = "application/ld+json";
    const json = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": entities,
    });
    // Escape "<" so post titles can never close the script tag.
    script.textContent = json.replace(/</g, "\\u003c");
    this.document.head.appendChild(script);
  }

  private upsert(attr: "name" | "property", key: string, value: string) {
    const selector = `${attr}="${key}"`;
    const tag = { [attr]: key, content: value };
    if (this.meta.getTag(selector)) {
      this.meta.updateTag(tag, selector);
    } else {
      this.meta.addTag(tag);
    }
  }

  private setCanonical(url: string) {
    let link = this.document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!link) {
      link = this.document.createElement("link");
      link.setAttribute("rel", "canonical");
      this.document.head.appendChild(link);
    }
    link.setAttribute("href", url);
  }

  private absoluteUrl(src?: string): string | undefined {
    if (!src) return undefined;
    if (/^https?:\/\//i.test(src)) return src;
    return SITE_URL + (src.startsWith("/") ? src : `/${src}`);
  }
}
