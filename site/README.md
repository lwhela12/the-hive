# the-hive.app

This folder contains the public HIVE site. The static pages have no build step. Member sign-in goes directly to [HIVE in Studio](https://savedyouaseatstudios.com/hive).

- `index.html` provides the two illustrated entrances, branch comparison, HIVE Help story, Ethos and contact form.
- `assets/meadow.css` defines the shared layout. Each entrance overlays the same responsive painting as the meadow, with coordinates relative to that painting. The labels stay in the document flow for text zoom.
- `assets/member-entry.js` manages the menu, the header clearance and the pending sign-in state on all three public pages.
- `assets/meadow.js` handles fragment history, the contact form and the on-demand public Ethos from `/api/creed`. `#legacy-h` and `#tech-h` open individual rooms. `#hives` shows both.
- `assets/interest-forms.js` and `assets/public-hives.js` submit interest to the existing endpoint. Legacy keeps its original `default` identifier. Tech uses `tech`. No member sessions or form drafts are stored by the page.
- `assets/` also contains the 2027 branch seals and optimized WebP copies, locally served Libre Baskerville and Lato, the room illustrations, and the existing donation day photo. `hive-meadow-share.jpg` is the public sharing image.

Run `npm test` from this folder. Tests use synthetic data and offline service responses.

## Careful with DNS

`the-hive.app` DNS is already on Vercel nameservers. Three records on it belong
to **Resend** and must never be deleted — `send` MX, `send` TXT (SPF), and
`resend._domainkey` TXT. They are on the `send` subdomain, so a plain
`dig MX the-hive.app` shows nothing. HIVE's email breaks without them.

## Deploying

**Deploy from `site/` only.** The repo root is linked to the `the-hive` Vercel
project, which is the members' app — the CLI walks *up* looking for `.vercel`,
so a deploy started anywhere above `site/` lands in the app's project and gets
built with the app's settings. `site/.vercel` pins this directory to the
separate `hive-public` project.

```
cd site
npx vercel deploy --prod --yes --scope lwhela12s-projects
```

Alternatively send the committed public files from this folder to the existing `hive-public` project through the Vercel connector. Check the production revision and both public hostnames after release.
