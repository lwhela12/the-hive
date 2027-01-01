# the-hive.app

This folder contains the public HIVE site. The static pages have no build step. Member sign-in goes directly to [HIVE in Studio](https://savedyouaseatstudios.com/hive).

- `index.html` provides the sealed letter, two branch links, branch comparison, HIVE Help story, Ethos and contact form.
- `assets/invitation.css` positions the seal on the envelope, keeps the branch links in flow at text zoom and provides a fragment fallback for the letter.
- `assets/member-entry.js` manages the menu, the header clearance and the pending sign-in state on all three public pages.
- `assets/invitation.js` handles fragment history, the contact form and the on-demand Saved You a Seat Studios Ethos from `https://savedyouaseatstudios.com/api/ethos`. The older `/api/creed` path adapts the same response for cached pages. `#legacy-h` and `#tech-h` show individual branches. `#hives` shows both. `#letter` opens the HIVE origin story.
- `assets/interest-forms.js` and `assets/public-hives.js` submit interest to the existing endpoint. Only an explicit `tech` choice accepts new interest for the 2027 vintage. No member sessions or form drafts are stored by the page.
- `assets/` also contains the 2027 branch seals and optimized WebP copies, locally served Libre Baskerville and Lato, the invitation artwork, and the existing donation day photo. `hive-gold-seal.jpg` is the public sharing image.

## The 2027 invitation

- **A seat at the table** answers "Why HIVE?" The wax seal opens the origin letter. The second sheet, `#wins-2026`, shares 24 anonymous stories with the Ball presentation. They come from the published 2026 recaps and the organizer’s December 12 additions. Edit only public-safe stories in `hive-app/lib/ballWins2026.json`, then run `node hive-app/scripts/render-ball-wins.cjs` from the repository root. The static HTML works without JavaScript. Keep names, speaker notes, private wishes and transcripts out of both the file and the browser.
- **Find your HIVE** answers "Which branch suits me?" The Tech examples are anonymous retellings of the October and November Google Meet discussions. Membership remains by invitation. Legacy displays its closed status. Tech accepts interest year-round.
- **Interest** answers "What happens when I leave my email?" Save to the existing owner Waiting list and confirm only after a successful write. Legacy closed early for the 2027 vintage. Visitors must explicitly choose Tech. Old messages may link to the Tech interest form. Requests for Legacy or for an unspecified branch remain closed. Existing requests, invitations, owner exceptions and member access remain separate.

HIVE newsletters ended in 2026. The former signup and archive routes return 410 and no longer collect addresses or load published issues. Existing opt-out links still work. A Tech interest request never subscribes anyone to a newsletter.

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
