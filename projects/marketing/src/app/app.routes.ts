import { Routes } from "@angular/router";
import { ORGANIZATION, WEBSITE } from "./shared/seo.service";
import { legalSeo } from "./legal/legal-seo";

export const routes: Routes = [
  {
    path: "",
    loadComponent: () =>
      import("./home.component").then((m) => m.HomeComponent),
    title: "Open Source Error Tracking",
    data: {
      description:
        "GlitchTip is open source error tracking that is Sentry API compatible. Track errors, performance and uptime, self-hosted or on our hosted service.",
      schema: [ORGANIZATION, WEBSITE],
    },
  },
  {
    path: "pricing",
    loadComponent: () =>
      import("./pricing/pricing.component").then((m) => m.PricingComponent),
    title: "Pricing",
    data: {
      description:
        "Simple per-event pricing for hosted GlitchTip. Start free and upgrade when you need more events, or self-host the open source version.",
    },
  },
  {
    path: "hipaa",
    loadComponent: () =>
      import("./hipaa/hipaa.component").then((m) => m.HipaaComponent),
    title: "HIPAA Compliance",
    data: {
      description:
        "HIPAA-aligned error tracking for healthcare software, with Business Associate Agreements available on hosted GlitchTip.",
    },
  },
  {
    path: "support",
    loadComponent: () =>
      import("./support/support.component").then((m) => m.SupportComponent),
    title: "Support",
    data: {
      description:
        "Get help with GlitchTip: read the docs, ask the community, or reach our team.",
    },
  },
  {
    path: "legal/:slug",
    loadComponent: () =>
      import("./legal/legal.component").then((m) => m.LegalComponent),
    resolve: { seo: legalSeo },
  },
  {
    path: "blog",
    loadChildren: () => import("./blog/routes"),
    title: "Blog",
  },
  {
    path: "documentation",
    loadChildren: () => import("./documentation/routes"),
    title: "Documentation",
  },
  {
    path: "sdkdocs",
    loadChildren: () => import("./sdkdocs/routes"),
    title: "Sentry SDK Documentation",
  },
];
