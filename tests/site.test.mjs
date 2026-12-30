import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { loadContent, validate } from "../scripts/content.mjs";
import { renderPages } from "../scripts/pages.mjs";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(`dist/${name}`, root), "utf8");
const changed = (change) => {
  const content = loadContent();
  change(content);
  return validate(content);
};

execFileSync(process.execPath, [new URL("scripts/build.mjs", root).pathname]);
const pages = renderPages(loadContent());

test("jamx.json is valid", () => {
  assert.deepEqual(validate(loadContent()), []);
});

test("mistakes in jamx.json are explained", () => {
  const cases = [
    [(c) => delete c.packs[0].links[0].label, /"label" is missing/],
    [(c) => (c.packs[0].links[0].colour = "red"), /"colour" is not allowed/],
    [(c) => (c.packs[0].links[0].url = "javascript:alert(1)"), /does not match/],
    [(c) => (c.packs[0].links = []), /is empty/],
    [(c) => delete c.packs[0].links, /needs either/],
    [(c) => (c.packs[0].links[0].icon = "nothing"), /nothing\.png does not exist/],
    [(c) => (c.packs[1].artists[0].image = "nothing.jpg"), /nothing\.jpg does not exist/],
    [(c) => (c.packs[1].artists[0].platforms.napster = "https://napster.com/"), /unknown platform "napster"/],
    [(c) => (c.packs[1].artists[0].id = "apps"), /two pages have this address/],
  ];
  for (const [change, message] of cases) assert.match(changed(change).join("\n"), message);
});

test("a pack without shortcuts is still reached from the hub", () => {
  const content = loadContent();
  for (const link of content.packs[0].links) delete link.shortcut;
  assert.match(renderPages(content)[0].html, /href="\/apps"/);
});

test("every internal address of every page exists", () => {
  for (const { path, html } of pages) {
    for (const [, address] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const found = address === "/" || ["", ".html"].some((end) => existsSync(new URL(`dist${address}${end}`, root)));
      assert.ok(found, `${path} uses ${address}`);
    }
  }
});

test("every shared page has a preview that exists", () => {
  for (const { path, html, indexed } of pages) {
    if (!indexed) continue;
    const meta = (name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`))?.[1];
    assert.equal(meta("og:url"), `https://jamx.web.app${path}`);
    assert.ok(meta("og:title") && meta("og:description") && meta("twitter:card"), path);
    assert.ok(existsSync(new URL(`dist${new URL(meta("og:image")).pathname}`, root)), path);
  }
});

test("the person is described for search engines", () => {
  const [, text] = pages[0].html.match(/<script type="application\/ld\+json">(.+?)<\/script>/);
  const person = JSON.parse(text)["@graph"][0];
  assert.equal(person["@type"], "Person");
  assert.equal(person.name, "Jaime Alonso García-Amorena");
  assert.ok(person.sameAs.includes("https://github.com/JaimeAlonsoGA"));
});

test("the sitemap lists the pages, without the error page", () => {
  const sitemap = read("sitemap.xml");
  assert.equal(sitemap.match(/<loc>/g).length, pages.length - 1);
  assert.doesNotMatch(sitemap, /404/);
  assert.match(read("robots.txt"), /Sitemap: https:\/\/jamx\.web\.app\/sitemap\.xml/);
});
