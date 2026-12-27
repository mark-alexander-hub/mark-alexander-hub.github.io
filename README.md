# Mark Isidore Nicholas Alexander · portfolio

*I build things, and fix the ones that break.*

A one-page personal site. It opens on a painted wall covered in stickers about me, then turns into a sketchbook: the things I made at home as pinned cards with photos, my open-source fixes, my day job, the tools I use, a bit about me, and a postcard to say hello. Night mode is the light switch in the top bar.

Plain HTML, CSS and a little JavaScript. No framework, no build step, no cookies, no trackers, nothing loaded from other sites.

Live at https://mark-alexander.pages.dev/ (Cloudflare) and https://mark-alexander-hub.github.io/ (GitHub Pages).

## Quick start

| I want to… | Do this |
|---|---|
| Look at it | Double-click `index.html`. It works offline. |
| See it exactly as a web host serves it | `node tools/serve.mjs`, then open http://127.0.0.1:8731/ |
| Check everything still works | Once: `cd tools` and `npm install`. Then, from the portfolio folder: `node tools/test.mjs` (about 3 minutes, silent). It should end with `0 failed`. Add `--offline` to skip the link check. |
| Check the live site | `TEST_BASE=https://mark-alexander-hub.github.io/ node tools/test.mjs` |

## What is on the page

| Section | What it shows |
|---|---|
| Hello (top) | Name, one line about me, six stickers (WinVitals, open source, old phones, languages, home server, Bangalore) |
| Things I made | 11 home projects as cards with photos; the buttons filter them (PC, phones, web, data) |
| Open source | Merged pull requests to Open Headunit, ChurchCRM, FreshRSS and winget-pkgs |
| Day job | What I do for a living, as ten stamped entries; the employer is not named |
| The toolbox | Skills, as tags hanging on a pegboard |
| Off the clock | About me, sticky notes, degrees and certificates |
| Say hello | A postcard: email, LinkedIn, GitHub |

Motion: one pencil line draws itself down the page as you scroll, rules the day-job booklet and ends in a ring around "Email me", the name drops in letter by letter, the stickers slap on and drift with the mouse, you can peel one off and stick it somewhere else, cards glide in, filters slide the cards into place, tags swing, tape strips run, doodles turn, and night mode spreads out from the switch. With "reduce motion" switched on in the system, none of it moves by itself.

## How to change things

- **Words:** everything is in `index.html`. Each section starts with a comment such as `<!-- PROJECTS: things I made at home -->`.
- **Add a project:** copy one `<li class="card …">` block in the PROJECTS section and change the text. Set `data-bay` to `pc`, `phone`, `web` or `data` (two are allowed, for example `"phone web"`). Then raise the number in the matching filter button(s) and in "Everything". The test checks that the counts match.
- **Short cards on phones:** add `card-short` to a card's class and phones show only its small photo, name, itch, links and stamp, with a + for the rest. The day-job stories fold the same way. Bigger screens, and phones without JavaScript, show everything.
- **Stickers:** `<li class="sticker st-yellow" style="--r:-6deg">Big words<small>small handwriting</small></li>`. Colours: `st-yellow`, `st-pink`, `st-blue`, `st-cream`, `st-green`; add `st-round` for a round one; `--r` is the tilt.
- **Project pictures:** 720 × 540 WebP files in `img/`. `python -P -E tools/make-images.py` rebuilds them from each project's own `docs/` screenshots (the paths are at the top of the script). It blurs the local address in the Spare Eye screenshot.
- **Share picture and icons** (`img/og.jpg`, `favicon.ico`, `apple-touch-icon.png`): start `node tools/serve.mjs`, then run `python -P -E tools/make-og.py`. It reuses the hello text and stickers from the page, and the icons come from `favicon.svg`.
- **Stamps:** `<span class="stamp stamp-green" data-thud style="--r:-6deg">0 errors</span>`. The colours are `stamp-red`, `stamp-green`, `stamp-blue` and `stamp-purple`; `--r` is the tilt.
- **Colours:** at the top of `css/site.css` (`:root` is day, `[data-theme="dark"]` is night); the painted walls and the hero colour are in the "Personal layer" at the end.
- **Tape strips and doodles:** the word lists and doodle spots are near the end of `js/site.js`.
- **Screenshots for checking a change:** `node tools/shots.mjs jobs.json` (see the top of the file for the job format: width, light or dark, full page).

## Publishing

The site is a GitHub Pages user site: the repository `mark-alexander-hub/mark-alexander-hub.github.io`, branch `main`, folder `/`. Pushing to `main` publishes it a minute later.

It is also on Cloudflare Pages, project `mark-alexander` (personal Cloudflare account). Cloudflare does not watch the repository, so after a push upload the site files by hand. Copy only the site into an empty folder, never the whole repository (that would publish `tools/`):

```
mkdir ../pf-dist
cp -r index.html 404.html favicon.svg favicon.ico apple-touch-icon.png css js img fonts ../pf-dist/
npx wrangler pages deploy ../pf-dist --project-name mark-alexander --branch main
```

Then check it: `TEST_BASE=https://mark-alexander.pages.dev/ node tools/test.mjs`. If it ever moves, change the `og:image` address near the top of `index.html`: it has to be a full web address for link previews to show the picture.

Ignored by git: `review/` (screenshots and design options), `tools/sources/` and `tools/node_modules/`.

## Privacy choices

- The employer is not named ("a Bangalore software company"). No client names, server details or security findings.
- The email address (already public on LinkedIn) is put together by the script, which slows down simple scrapers. Without JavaScript it shows as `name [at] gmail [dot] com`. No phone number.
- No "open to work" wording.
- No cookies, no analytics, no outside requests: fonts and pictures are all in this folder.

## What the test checks

`node tools/test.mjs` runs headless Microsoft Edge with sound muted and checks:

- layout at 320, 360, 390, 414, 768, 1024, 1280, 1440 and 1920 px: nothing sticks out sideways, every stamp lands, no errors;
- links inside the page, unique ids, one `h1`, all pictures load with alt text, all four fonts load;
- the stickers (peeling, sticking back, staying on the wall, "put them back", touch and scrolling on a phone), the pencil line, every filter and its count, the copy button and the email link;
- the night-mode switch: follows the system, saves a choice, survives a reload, follows the system live while nothing is saved;
- reduced motion (everything shown at once, nothing moves) and no JavaScript (page still complete);
- the 404 page in light and dark;
- accessibility with axe-core in light and dark, desktop and phone;
- HTML validity (html-validate), local files, the share picture, page weight;
- every outside link answers (LinkedIn blocks robots, so it is only noted).

## Credits

Fonts, under the SIL Open Font License 1.1 (licence texts in `fonts/`): Sofia Sans and Sofia Sans Extra Condensed by Lettersoup, Kalam by the Indian Type Foundry, Baloo Tamma 2 by Ek Type. The drawings, logo and code were made for this site.

## Files

```
index.html            the page
404.html              "page not found"
css/site.css          all styles, day and night
js/site.js            switch, stamps, filters, copy, email, then the motion and paint layer
js/stickers.js        peeling the stickers off the wall and sticking them somewhere else
js/trail.js           the pencil line that draws itself as you scroll
img/                  project pictures (WebP) and the share picture
fonts/                self-hosted fonts and their licences
favicon.svg, favicon.ico, apple-touch-icon.png
tools/                serve, test, screenshots, picture builders
```
