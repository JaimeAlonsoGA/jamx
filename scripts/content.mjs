/** Reads jamx.json and checks it against jamx.schema.json. */
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const readJson = (name) => JSON.parse(readFileSync(new URL(name, root), "utf8"));
const inPublic = (path) => existsSync(new URL(`public/${path}`, root));

const typeOf = (value) => (Array.isArray(value) ? "array" : typeof value);

/** The part of JSON Schema that jamx.schema.json uses. Returns a list of errors. */
function schemaErrors(value, schema, defs, path) {
  if (schema.$ref) return schemaErrors(value, defs[schema.$ref.split("/").pop()], defs, path);
  if (schema.type && typeOf(value) !== schema.type) return [`${path}: must be ${schema.type}`];

  const errors = [];
  if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
    errors.push(`${path}: "${value}" does not match ${schema.pattern}`);
  }
  if (schema.minItems && value.length < schema.minItems) errors.push(`${path}: is empty`);
  if (schema.items) {
    value.forEach((item, i) => errors.push(...schemaErrors(item, schema.items, defs, `${path}[${i}]`)));
  }
  if (schema.type === "object") {
    for (const key of schema.required ?? []) {
      if (!(key in value)) errors.push(`${path}: "${key}" is missing`);
    }
    for (const [key, child] of Object.entries(value)) {
      const rule = schema.properties?.[key] ?? schema.additionalProperties;
      if (rule === false) errors.push(`${path}: "${key}" is not allowed`);
      else if (rule) errors.push(...schemaErrors(child, rule, defs, `${path}.${key}`));
    }
  }
  return errors;
}

/** What a schema cannot say: files that exist, unique addresses, known platforms. */
function contentErrors({ platforms, packs }) {
  const errors = [];
  const artists = packs.flatMap((pack) => pack.artists ?? []);
  const rows = [...platforms, ...packs.flatMap((pack) => pack.links ?? pack.artists ?? [])];

  for (const pack of packs) {
    if (Boolean(pack.links) === Boolean(pack.artists)) {
      errors.push(`${pack.id}: needs either "links" or "artists"`);
    }
  }
  for (const { id, icon } of rows) {
    if (!inPublic(`img/icons/${icon}.png`)) errors.push(`${id}: public/img/icons/${icon}.png does not exist`);
  }
  for (const artist of artists) {
    if (!inPublic(`img/${artist.image}`)) errors.push(`${artist.id}: public/img/${artist.image} does not exist`);
    for (const key of Object.keys(artist.platforms)) {
      if (!platforms.some((platform) => platform.id === key)) errors.push(`${artist.id}: unknown platform "${key}"`);
    }
  }
  const addresses = [...packs, ...artists].map(({ id }) => id);
  for (const id of new Set(addresses.filter((id, i) => addresses.indexOf(id) !== i))) {
    errors.push(`${id}: two pages have this address`);
  }
  return errors;
}

export function validate(content) {
  const schema = readJson("jamx.schema.json");
  const errors = schemaErrors(content, schema, schema.$defs, "jamx.json");
  return errors.length ? errors : contentErrors(content);
}

export function loadContent() {
  const content = readJson("jamx.json");
  const errors = validate(content);
  if (errors.length) throw new Error(`jamx.json is not valid:\n- ${errors.join("\n- ")}`);
  return content;
}
