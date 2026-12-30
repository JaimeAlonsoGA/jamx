/**
 * Makes the app icons and the link previews of the hub and its packs, with
 * Chrome. Run it after changing favicon.svg or the entries of a pack.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadContent } from "./content.mjs";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const publicDir = new URL("../public/", import.meta.url);
const temp = mkdtempSync(join(tmpdir(), "jamx-"));
const { site, packs } = loadContent();

const embed = (name, type) =>
  `data:${type};base64,${readFileSync(new URL(name, publicDir)).toString("base64")}`;
const logo = embed("favicon.svg", "image/svg+xml");
const fontFile = embed("inter-latin.woff2", "font/woff2");

function capture(name, width, height, body) {
  const html = join(temp, "page.html");
  writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><style>
      @font-face { font-family: Inter; src: url(${fontFile}); font-weight: 500 700 }
      body { margin: 0; height: ${height}px; display: grid; place-content: center; justify-items: center;
        background: #0a0a0a; color: #f5f5f5; font: 700 112px/1.2 Inter; letter-spacing: -0.03em }
      .icons { display: flex; gap: 32px; margin-top: 56px }
      .icons img { width: 120px; height: 120px; border-radius: 28px; object-fit: contain }
    </style>${body}`
  );
  execFileSync(
    CHROME,
    [
      "--headless",
      "--disable-gpu",
      "--hide-scrollbars",
      `--user-data-dir=${join(temp, "profile")}`,
      `--window-size=${width},${height}`,
      `--screenshot=${new URL(name, publicDir).pathname}`,
      pathToFileURL(html).href,
    ],
    { stdio: "ignore" }
  );
  console.log(name);
}

function preview(id, title, icons) {
  const images = icons.map((icon) => `<img src="${embed(`img/icons/${icon}.png`, "image/png")}">`).join("");
  capture(`img/og/${id}.png`, 1200, 630, `<div>${title}</div><div class="icons">${images}</div>`);
}

mkdirSync(new URL("img/og/", publicDir), { recursive: true });
mkdirSync(new URL("img/app/", publicDir), { recursive: true });

const MAX_ICONS = 7;
const itemsOf = (pack) => pack.links ?? pack.artists;
const iconsOf = (items) => items.slice(0, MAX_ICONS).map(({ icon }) => icon);
preview("hub", site.name, iconsOf(packs.flatMap(itemsOf).filter((item) => item.shortcut)));
for (const pack of packs) preview(pack.id, pack.title, iconsOf(itemsOf(pack)));

const APP_ICONS = [
  { name: "icon-180", size: 180, scale: 1 },
  { name: "icon-192", size: 192, scale: 1 },
  { name: "icon-512", size: 512, scale: 1 },
  { name: "maskable-512", size: 512, scale: 0.8 },
];
for (const { name, size, scale } of APP_ICONS) {
  capture(`img/app/${name}.png`, size, size, `<img src="${logo}" width="${size * scale}">`);
}
rmSync(temp, { recursive: true, force: true });
