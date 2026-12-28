// Builds sitemap.xml from the prerendered pages: self-canonical, not noindex.
const fs = require("fs");
const path = require("path");

const SITE_URL = "https://glitchtip.com";
const root = path.resolve(process.argv[2] || "dist/marketing/browser");

function pages(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return pages(full);
    return entry.name === "index.html" ? [full] : [];
  });
}

function attr(html, pattern) {
  const match = html.match(pattern);
  return match ? match[1].replace(/&amp;/g, "&") : null;
}

function esc(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const urls = pages(root)
  .map((file) => {
    const html = fs.readFileSync(file, "utf8");
    const dir = path
      .relative(root, path.dirname(file))
      .split(path.sep)
      .join("/");
    const served = `${SITE_URL}/${dir ? `${dir}/` : ""}`;
    const canonical = attr(
      html,
      /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/,
    );
    const robots = attr(html, /<meta[^>]+name="robots"[^>]+content="([^"]+)"/);
    const published = attr(
      html,
      /<meta[^>]+property="article:published_time"[^>]+content="([^"]+)"/,
    );
    // Every page sets one; a miss means this pattern no longer fits the HTML.
    if (!canonical) {
      console.error(`sitemap.xml: no canonical link in ${file}`);
      process.exit(1);
    }
    if (canonical !== served || /noindex/i.test(robots || "")) return null;
    // Only a real date; anything else would make the whole sitemap invalid.
    const lastmod = /^\d{4}-\d{2}-\d{2}/.test(published || "")
      ? published
      : null;
    return { loc: served, lastmod };
  })
  .filter(Boolean)
  .sort((a, b) => a.loc.localeCompare(b.loc));

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(
    ({ loc, lastmod }) =>
      `  <url><loc>${esc(loc)}</loc>${lastmod ? `<lastmod>${esc(lastmod)}</lastmod>` : ""}</url>`,
  ),
  "</urlset>",
  "",
].join("\n");

// An empty sitemap means the build went wrong; fail CI instead of publishing it.
if (urls.length === 0) {
  console.error(`sitemap.xml: no pages found under ${root}`);
  process.exit(1);
}
fs.writeFileSync(path.join(root, "sitemap.xml"), xml);
console.log(`sitemap.xml: ${urls.length} URLs`);
