import {
  ApplicationConfig,
  provideZonelessChangeDetection,
} from "@angular/core";
import {
  provideRouter,
  withInMemoryScrolling,
  InMemoryScrollingOptions,
  InMemoryScrollingFeature,
  TitleStrategy,
} from "@angular/router";

import { routes } from "./app.routes";
import { SeoTitleStrategy } from "./shared/seo-title-strategy";
import {
  provideClientHydration,
  withNoIncrementalHydration,
} from "@angular/platform-browser";
import { provideHttpClient, withFetch } from "@angular/common/http";
import {
  LocationStrategy,
  TrailingSlashPathLocationStrategy,
} from "@angular/common";

const scrollConfig: InMemoryScrollingOptions = {
  scrollPositionRestoration: "top",
  anchorScrolling: "enabled",
};

const inMemoryScrollingFeature: InMemoryScrollingFeature =
  withInMemoryScrolling(scrollConfig);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, inMemoryScrollingFeature),
    provideHttpClient(withFetch()),
    provideClientHydration(withNoIncrementalHydration()),
    { provide: TitleStrategy, useClass: SeoTitleStrategy },
    // Pages are served from folders; slashless links would each cost a redirect.
    { provide: LocationStrategy, useClass: TrailingSlashPathLocationStrategy },
  ],
};
