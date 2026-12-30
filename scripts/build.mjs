/** Writes the whole site to dist/. */
import { createHash } from "node:crypto";
import { cpSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { loadContent } from "./content.mjs";
import { renderPages } from "./pages.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const content = loadContent();
const { site, packs } = content;
const pages = renderPages(content);
const write = (name, text) => writeFileSync(new URL(name, dist), text);
const json = (data) => JSON.stringify(data, null, 2);

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
cpSync(new URL("public/", root), dist, { recursive: true });

for (const { path, html } of pages) write(path === "/" ? "index.html" : `${path.slice(1)}.html`, html);

const indexed = pages.filter((page) => page.indexed);
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexed.map(({ path }) => `  <url><loc>${site.url}${path}</loc></url>`).join("\n")}
</urlset>
`
);
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);

const appIcon = (size, purpose) => ({
  src: `/img/app/${purpose === "maskable" ? "maskable" : "icon"}-${size}.png`,
  sizes: `${size}x${size}`,
  type: "image/png",
  purpose,
});
write(
  "manifest.webmanifest",
  json({
    id: "/",
    name: site.name,
    short_name: site.name,
    description: site.description,
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [appIcon(192, "any"), appIcon(512, "any"), appIcon(512, "maskable")],
    shortcuts: packs.map(({ id, title }) => ({ name: title, url: `/${id}` })),
  })
);

// The service worker keeps every page and small asset; covers are kept when seen.
const assets = globSync("{*.{js,css,svg,woff2},img/icons/*.png}", { cwd: new URL("public/", root) })
  .filter((name) => name !== "sw.js")
  .sort();
const hash = createHash("sha256");
for (const { html } of pages) hash.update(html);
for (const name of assets) hash.update(readFileSync(new URL(name, dist)));
const precache = [...pages.map(({ path }) => path), "/manifest.webmanifest", ...assets.map((name) => `/${name}`)];
const worker = readFileSync(new URL("public/sw.js", root), "utf8");
write(
  "sw.js",
  `const VERSION = "${hash.digest("hex").slice(0, 12)}";\nconst PRECACHE = ${JSON.stringify(precache)};\n${worker}`
);

console.log(`dist/: ${pages.length} pages, ${precache.length} files kept offline`);
