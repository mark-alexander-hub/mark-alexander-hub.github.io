# Mark Alexander · portfolio

*I fix things for a living.*

A one-page portfolio built around a repair workshop: a job card on a clipboard, a service booklet for the day job, job cards pinned on a board for the projects, delivery challans for merged pull requests, a pegboard of tools, and a tear-off coupon to get in touch. Light mode is the day shift; the light switch in the top bar turns on the night shift.

Plain HTML, CSS and a little JavaScript. No framework, no build step, no cookies, no trackers, nothing loaded from other sites.

## Quick start

| I want to… | Do this |
|---|---|
| Look at it | Double-click `index.html`. It works offline. |
| See it exactly as a web host serves it | `node tools/serve.mjs`, then open http://127.0.0.1:8731/ |
| Check everything still works | Once: `cd tools` and `npm install`. Then, from the portfolio folder: `node tools/test.mjs` (about 3 minutes, silent). It should end with `0 failed`. Add `--offline` to skip the link check. |

## What is on the page

| Section | What it shows |
|---|---|
| Job card (top) | Name, one-line pitch, the "job card" of what I do |
| Odometer | Four numbers from the day job; the digits roll when they scroll into view |
| Service history | The day job as ten stamped service entries |
| On the workbench | 11 home projects as job cards; the "bay" buttons filter them (PC, phone, web, data) |
| Sent upstream | Merged pull requests to Open Headunit, ChurchCRM and winget-pkgs, as delivery challans |
| The toolbox | Skills, as tags hanging on a pegboard |
| Off the clock | About me, sticky notes, degrees and certificates |
| Coupon | Email, LinkedIn, GitHub |
| Footer | "Horn OK Please": press it |

## How to change things

- **Words:** everything is in `index.html`. Each section starts with a comment such as `<!-- PROJECTS: the workbench -->`.
- **Add a project:** copy one `<li class="card …">` block in the PROJECTS section and change the text. Set `data-bay` to `pc`, `phone`, `web` or `data` (two are allowed, for example `"phone web"`). Then raise the number in the matching bay button(s) and in "All jobs". The test checks that the counts match.
- **Project pictures:** 720 × 540 WebP files in `img/`. `python -P -E tools/make-images.py` rebuilds them from each project's own `docs/` screenshots (the paths are at the top of the script). It blurs the local address in the Spare Eye screenshot.
- **Share picture and icons** (`img/og.jpg`, `favicon.ico`, `apple-touch-icon.png`): start `node tools/serve.mjs`, then run `python -P -E tools/make-og.py`. It reuses the job card from the page, so it stays in step with it.
- **Odometer numbers:** just change the text in `<span class="odo-num" data-odo>…</span>`; the wheels build themselves.
- **Stamps:** `<span class="stamp stamp-green" data-thud style="--r:-6deg">0 errors</span>`. The colours are `stamp-red`, `stamp-green`, `stamp-blue` and `stamp-purple`; `--r` is the tilt.
- **Colours and fonts:** at the top of `css/site.css`: `:root` is the day shift, `[data-theme="dark"]` is the night shift.
- **Screenshots for checking a change:** `node tools/shots.mjs jobs.json` (see the top of the file for the job format: width, light or dark, full page).

## Publishing (only when you decide)

The simplest home is a GitHub Pages user site:

1. On the personal GitHub account, create a public repository named exactly `mark-alexander-hub.github.io`.
2. Commit and push this folder. This repository already has the personal name and noreply address set as its git identity.
3. In the repository: Settings, Pages, "Deploy from a branch", `main`, `/ (root)`. The site appears at https://mark-alexander-hub.github.io/ a minute or two later.

If it goes anywhere else, change the `og:image` address near the top of `index.html`: it has to be a full web address for link previews to show the picture.

Ignored by git: `review/` (screenshots and the A/B/C options), `tools/sources/` and `tools/node_modules/`.

## Privacy choices

- The employer is not named: "a Bangalore SaaS company for car workshops". No client names, server details or security findings.
- The email address (already public on LinkedIn) is put together by the script, which slows down simple scrapers. Without JavaScript it shows as `name [at] gmail [dot] com`. No phone number.
- No "open to work" wording.
- No cookies, no analytics, no outside requests: fonts and pictures are all in this folder.

## What the test checks

`node tools/test.mjs` runs headless Microsoft Edge with sound muted and checks:

- layout at 320, 360, 390, 414, 768, 1024, 1280, 1440 and 1920 px: nothing sticks out sideways, every stamp lands, no errors;
- links inside the page, unique ids, one `h1`, all pictures load with alt text, all five fonts load;
- the odometer, every bay filter and its count, the copy button, the email link, the horn;
- the night-shift switch: follows the system, saves a choice, survives a reload, follows the system live while nothing is saved;
- reduced motion (everything shown at once) and no JavaScript (page still complete);
- accessibility with axe-core in light and dark, desktop and phone;
- HTML validity (html-validate), local files, the share picture, page weight;
- every outside link answers (LinkedIn blocks robots, so it is only noted).

## Credits

Fonts, under the SIL Open Font License 1.1 (licence texts in `fonts/`): Sofia Sans and Sofia Sans Extra Condensed by Lettersoup, Kalam by the Indian Type Foundry, Baloo Tamma 2 by Ek Type, Shrikhand by Jonny Pinhorn. The drawings and code were made for this site.

## Files

```
index.html            the page
css/site.css          all styles, day and night shift
js/site.js            switch, odometer, stamps, filters, copy, email, horn
img/                  project pictures (WebP) and the share picture
fonts/                self-hosted fonts and their licences
favicon.svg, favicon.ico, apple-touch-icon.png
tools/                serve, test, screenshots, picture builders
```
