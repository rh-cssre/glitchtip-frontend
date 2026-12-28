/**
 * Single source of truth for documentation navigation. Drives the sidebar, the
 * index landing, the breadcrumb and prev/next. Previously this structure only
 * existed as hand-authored markup in documentation-index.component.html.
 */
export interface DocLink {
  title: string;
  /** Slug of an internal markdown doc page (rendered by DocumentationPage). */
  slug?: string;
  /** External destination: an in-app path ('/hipaa/') or an https URL. */
  href?: string;
  /** Meta description for a doc page. */
  description?: string;
}

export interface DocGroup {
  title: string;
  summary: string;
  items: DocLink[];
}

export const DOCS_NAV: DocGroup[] = [
  {
    title: "Using GlitchTip",
    summary: "Basic information to help you get started.",
    items: [
      {
        slug: "frequently-asked-questions",
        title: "Frequently asked questions",
        description:
          "Answers to common GlitchTip questions: cutting monthly event usage with sampling, GDPR compliance, and where we offer hosting.",
      },
      {
        href: "https://app.glitchtip.com/register",
        title: "Sign up for GlitchTip",
      },
      {
        slug: "getting-started",
        title: "Getting started",
        description:
          "Set up GlitchTip for your app: create an organization, choose a subscription, make a project, and add your team.",
      },
    ],
  },
  {
    title: "Feature guides",
    summary: "Get GlitchTip up and running for your app.",
    items: [
      {
        slug: "error-tracking",
        title: "Error tracking",
        description:
          "Send your app's errors to GlitchTip. It records each one as an issue with the full details and notifies you.",
      },
      { href: "/sdkdocs/", title: "SDK integration" },
      {
        slug: "performance",
        title: "Performance monitoring",
        description:
          "Capture transactions and spans in GlitchTip to find slow endpoints, database queries, and performance regressions.",
      },
      {
        slug: "uptime-monitoring",
        title: "Uptime monitoring",
        description:
          "Create uptime monitors that check your app at regular intervals and alert you when it stops responding.",
      },
      {
        slug: "logs",
        title: "Logs",
        description:
          "Send application logs to GlitchTip through the same SDK you use for errors, and correlate them with traces and issues.",
      },
      {
        slug: "integrations",
        title: "Integrations",
        description:
          "Connect GlitchTip to GitLab error tracking and Grafana, plus other tools built for Sentry API compatible services.",
      },
      {
        slug: "mcp",
        title: "MCP (AI integration)",
        description:
          "Use GlitchTip's built-in MCP server so AI assistants can read your errors, performance data, and logs.",
      },
      {
        slug: "cli",
        title: "CLI (beta)",
        description:
          "Install the GlitchTip CLI to upload source maps and debug symbols, manage releases, and send test events.",
      },
    ],
  },
  {
    title: "Self-hosting",
    summary: "Run the source on a server you control.",
    items: [
      {
        slug: "install",
        title: "Installation guide",
        description:
          "Self-host GlitchTip with Docker Compose, Helm, or a one-click host. System requirements, upgrades, and every configuration option.",
      },
      {
        slug: "hosted-architecture",
        title: "Hosted architecture",
        description:
          "Infrastructure, security controls, data residency, and sub-processors behind hosted GlitchTip, in the US and the EU.",
      },
    ],
  },
  {
    title: "Contributing",
    summary: "Help make GlitchTip better.",
    items: [
      {
        slug: "contribute",
        title: "Contributor guide",
        description:
          "Contribute to GlitchTip: where the code lives, best practices, and how to submit a client SDK test case.",
      },
      {
        href: "https://app.glitchtip.com/api/docs",
        title: "API documentation",
      },
      { href: "/hipaa/", title: "HIPAA compliance" },
    ],
  },
];

/** Ordered flat list of the internal doc pages, for prev/next navigation. */
export const DOC_ORDER: { slug: string; title: string }[] = DOCS_NAV.flatMap(
  (group) => group.items,
)
  .filter(
    (item): item is Required<Pick<DocLink, "slug" | "title">> => !!item.slug,
  )
  .map((item) => ({ slug: item.slug, title: item.title }));

/** Look up a doc page's title + its group title from a slug. */
export function findDoc(
  slug: string,
): { title: string; group: string; description?: string } | undefined {
  for (const group of DOCS_NAV) {
    const item = group.items.find((i) => i.slug === slug);
    if (item) {
      return {
        title: item.title,
        group: group.title,
        description: item.description,
      };
    }
  }
  return undefined;
}
