/** Turns the content into the pages of the site: { path, html }. */
import { existsSync } from "node:fs";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (text) => String(text).replace(/[&<>"]/g, (char) => ESCAPES[char]);

/** JSON that is safe inside a <script> element. */
const inlineJson = (data) => JSON.stringify(data).replaceAll("<", "\\u003c");

const list = (rows) => `<ul class="list">${rows.map((row) => `<li>${row}</li>`).join("")}</ul>`;

const rowBody = ({ icon, label }) =>
  `<img src="/img/icons/${icon}.png" alt="" width="32" height="32" /><span>${esc(label)}</span>`;

function linkRow(item) {
  const newTab = item.url.startsWith("https:") ? ' target="_blank" rel="noopener"' : "";
  return `<a class="row" href="${esc(item.url)}"${newTab} data-track="${esc(item.id)}">${rowBody(item)}</a>`;
}

const pageRow = (item) => `<a class="row" href="/${item.id}">${rowBody(item)}</a>`;

function hubSection(pack) {
  const items = pack.links ?? pack.artists;
  const shortcuts = items.filter((item) => item.shortcut);
  if (!shortcuts.length) return list([pageRow({ ...pack, label: pack.title, icon: items[0].icon })]);

  const all =
    shortcuts.length < items.length
      ? `<a class="all" href="/${pack.id}" aria-label="See all: ${esc(pack.title)}">See all</a>`
      : "";
  return `<section aria-labelledby="${pack.id}">
        <div class="section-head"><h2 id="${pack.id}">${esc(pack.title)}</h2>${all}</div>
        ${list(shortcuts.map(pack.links ? linkRow : pageRow))}
      </section>`;
}

function artistCard(artist, platforms, { alone, first }) {
  const name = esc(artist.name);
  const rows = platforms
    .filter(({ id }) => artist.platforms[id])
    .map((platform) => linkRow({ ...platform, id: `${artist.id}/${platform.id}`, url: artist.platforms[platform.id] }));
  const share = `<button type="button" class="row" data-share-image="${artist.id}">${rowBody({ icon: "share", label: "Share image" })}</button>`;

  return `<article class="card" data-artist="${artist.id}">
        <img class="cover" src="/img/${artist.image}" alt="" width="240" height="240"${first ? ' fetchpriority="high"' : ' loading="lazy"'} />
        ${alone ? `<h1>${name}</h1>` : `<h2><a href="/${artist.id}">${name}</a></h2>`}
        ${list([...rows, share])}
      </article>`;
}

/** What the browser needs to draw the images of each artist. */
const artistData = (artists) =>
  `<script type="application/json" id="artists">${inlineJson(
    artists.map(({ id, name, image, album, tracks }) => ({ id, name, image: `/img/${image}`, album, tracks }))
  )}</script>`;

function personJsonLd({ site, person, packs }) {
  const profiles = packs.find((pack) => pack.id === "me")?.links ?? [];
  const personId = `${person.url}#person`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": personId,
        ...person,
        sameAs: [`${site.url}/`, ...profiles.map(({ url }) => url).filter((url) => /^https:/.test(url) && url !== person.url)],
      },
      {
        "@type": "WebSite",
        "@id": `${site.url}/#website`,
        name: site.name,
        url: `${site.url}/`,
        description: site.description,
        inLanguage: "en",
        author: { "@id": personId },
      },
    ],
  };
}

/** Wide preview made by `npm run images`; packs without one use the hub's. */
function packPreview(id) {
  const file = existsSync(new URL(`../public/img/og/${id}.png`, import.meta.url)) ? id : "hub";
  return { image: `/img/og/${file}.png`, width: 1200, height: 630, card: "summary_large_image" };
}

function layout(content, { path, title, shareTitle, description, preview, body, indexed = true }) {
  const { site, person } = content;
  const url = site.url + path;
  const isHub = path === "/";
  const size = preview.width
    ? `
    <meta property="og:image:width" content="${preview.width}" />
    <meta property="og:image:height" content="${preview.height}" />`
    : "";
  const seo = indexed
    ? `<link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(site.name)}" />
    <meta property="og:title" content="${esc(shareTitle)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${site.url}${preview.image}" />${size}
    <meta property="og:image:alt" content="${esc(shareTitle)}" />
    <meta name="twitter:card" content="${preview.card}" />
    <script type="application/ld+json">${inlineJson(personJsonLd(content))}</script>`
    : `<meta name="robots" content="noindex" />`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="author" content="${esc(person.name)}" />
    <meta name="theme-color" content="#0a0a0a" />
    ${seo}
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/img/app/icon-180.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="preload" href="/inter-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/styles.css" />
    <script type="module" src="/app.js"></script>
  </head>
  <body data-goatcounter="${site.goatcounter}">
    <header>
      <a class="icon-button" href="/" aria-label="${esc(site.name)}"${isHub ? ' aria-current="page"' : ""}><img src="/favicon.svg" alt="" width="44" height="44" /></a>
      ${indexed ? `<button type="button" class="icon-button" data-share-link aria-label="Share"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M7 11H5v9h14v-9h-2" /></svg></button>` : ""}
    </header>
    <main>
      ${body}
    </main>
  </body>
</html>
`;
}

export function renderPages(content) {
  const { site, person, platforms, packs } = content;
  const page = (options) => ({ path: options.path, indexed: options.indexed ?? true, html: layout(content, options) });
  const hidden = (title) => `<h1 class="visually-hidden">${esc(title)}</h1>`;

  const hub = page({
    path: "/",
    title: `${site.name} · ${person.name}`,
    shareTitle: site.name,
    description: site.description,
    preview: packPreview("hub"),
    body: hidden(site.name) + packs.map(hubSection).join("\n      "),
  });

  const packPages = packs.map((pack) =>
    page({
      path: `/${pack.id}`,
      title: `${pack.title} · ${site.name}`,
      shareTitle: pack.title,
      description: `${(pack.links ?? pack.artists).map((item) => item.name ?? item.label).join(", ")}. By ${person.name}.`,
      preview: packPreview(pack.id),
      body:
        hidden(pack.title) +
        (pack.links
          ? list(pack.links.map(linkRow))
          : pack.artists.map((artist, i) => artistCard(artist, platforms, { first: i === 0 })).join("\n      ") +
            artistData(pack.artists)),
    })
  );

  const artistPages = packs
    .flatMap((pack) => pack.artists ?? [])
    .map((artist) =>
      page({
        path: `/${artist.id}`,
        title: `${artist.name} · ${site.name}`,
        shareTitle: artist.name,
        description: `${artist.label}. By ${person.name}.`,
        preview: { image: `/img/${artist.image}`, card: "summary" },
        body: artistCard(artist, platforms, { alone: true, first: true }) + artistData([artist]),
      })
    );

  const notFound = page({
    path: "/404",
    title: `Page not found · ${site.name}`,
    description: site.description,
    indexed: false,
    preview: packPreview("hub"),
    body: `<div class="empty"><h1>Page not found</h1><a class="button" href="/">Go to ${esc(site.name)}</a></div>`,
  });

  return [hub, ...packPages, ...artistPages, notFound];
}
