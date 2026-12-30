# Jamx

Jaime Alonso's share hub: apps, music and professional links. Live at https://jamx.web.app

A static site without packages. `jamx.json` holds all the content; `npm run build` turns it into `dist/`.

## Add something

Everything is an entry in `jamx.json`. Your editor explains each field with `jamx.schema.json`, and `npm test` says what is wrong.

- **App or link:** add it to the `links` of its pack, with a 128 px PNG in `public/img/icons/<icon>.png`. `"shortcut": true` shows it on the hub.
- **Artist:** add it to the `artists` of the music pack, with a 128 px icon and a square JPG of about 1000 px in `public/img/`. The JPG is also its link preview.
- **Pack:** add `{ "id", "title", "links" }` to `packs`. It becomes a section of the hub and a page at `/<id>`.

Then run `npm run images` (it needs Chrome) to redraw the link previews. An `id` is a public address: do not change it once shared.

## Work on it

```bash
npm run dev    # the site in the Firebase emulator, with its real headers
npm test       # content, links, previews and SEO
```

## Publish

Merging to `main` tests and publishes the site (`.github/workflows/site.yml`); each pull request gets a preview address. Both need the secret `FIREBASE_SERVICE_ACCOUNT_JAIME360`, which `firebase init hosting:github` creates.

By hand: `firebase deploy --only hosting`

## What is measured

Nothing until `site.goatcounter` in `jamx.json` has the code of a [GoatCounter](https://www.goatcounter.com) site. From then on, without cookies, storage or third-party scripts:

- page views: path, title, referrer and screen width
- links opened, and links and images shared
- browser errors: message, file and line; five for each page at most
