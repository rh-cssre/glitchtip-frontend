import { Injectable, inject } from "@angular/core";
import { RouterStateSnapshot, TitleStrategy } from "@angular/router";
import { PageSeo, SeoService } from "./seo.service";

@Injectable({ providedIn: "root" })
export class SeoTitleStrategy extends TitleStrategy {
  private seo = inject(SeoService);

  override updateTitle(snapshot: RouterStateSnapshot) {
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    // Pages named by their URL, such as a doc or a post, resolve their own.
    const seo: PageSeo = route.data["seo"] ?? {};
    this.seo.setPageSeo({
      ...seo,
      title: seo.title ?? this.buildTitle(snapshot),
      description: seo.description ?? route.data["description"],
      schema: route.data["schema"],
    });
  }
}
