# bhaskar.melkani.in

Bhaskar Melkani's personal site: the BM-16 career sequencer and its owner's manual.

The home page is a 16-step drum machine. Each step plays one four-beat bar, from 2011 to 2026. All sound is synthesized in the browser with the Web Audio API.

No dependencies. You need Node 18 or newer.

## Build and preview

```sh
node build.mjs     # writes the site to dist/
npm run dev        # builds, then serves dist/ at http://localhost:4321
```

You can also open `dist/index.html` straight from disk.

The fonts are served from the site itself. To load them from Google Fonts instead, build with `FONTS=google node build.mjs`.

## Play the BM-16

Play starts in **Loop all**. The last two notes of 2026 lead back to 2011 without stopping the clock. Choose **Loop year** to repeat the selected year with four variations, or **Loop off** to finish after 2026.

Tap a year during playback to jump on the next beat. When stopped, tapping a year previews one bar unless Loop year is selected. Sound switches the audio on and off while the display keeps time.

Run `npm test` to check the score and playback logic. The deploy workflow runs the same tests before it builds.

## Change the content

Everything on the home page comes from `site.config.json`.

| Key | What it controls |
| --- | --- |
| `site` | Name, headline, description, URL, tempo |
| `lede`, `instrumentIntro` | The two intro lines under the name |
| `aboutTitle`, `readFirst` | The About section: its heading and paragraphs |
| `steps` | The 16 pads: year, company, city, the line on the display, the chord, and the era (pad color and rhythm) |
| `voices` | The rows under the pads: which years light up, and which sound plays (`clap`, `hats`, `rim`, `pads`, `arp`) |
| `career` | The career chapter. Give a role a `fromYear` and the pads for those years link to it |
| `specs` | The specifications table |
| `press` | Articles about you, listed under Patch notes: title, outlet, date and link |
| `projects` | The Projects chapter: name, year and paragraphs, plus an optional link, image and list of links |
| `outputs` | The links at the bottom |
| `tapes` | Music in the "Line in" chapter (see below) |

Edit the chords, melodies and rhythms in `src/score.mjs`. The build turns each year into 16 sixteenth notes. Each event can carry a voice ID so the mixer and the audio follow the same pattern.

To add a skill, add a voice: give it an `id`, a `name`, a `sound`, a `pattern` of sixteen 0s and 1s, and a line of `text`. The build fails with a clear message if a pattern is not 16 steps long.

## Write a patch note (blog post)

Add a Markdown file to `content/posts/`, named `YYYY-MM-DD-some-slug.md`:

```md
---
title: "The title"
date: 2026-12-20
summary: One line for link previews and the feed.
---

The post, in Markdown.
```

Run the build. The post gets the next `PN-` number, a page at `/posts/some-slug.html`, and an entry in `feed.xml` and `sitemap.xml`. Add `draft: true` to keep a post out of the build. To read drafts locally, build with `PREVIEW_DRAFTS=1 node build.mjs`.

Two more optional keys: `image` (with `imageAlt`) is a cover shown above the text and used for link previews, for example `images/posts/some-slug.webp` in `static/`. `source` adds a "First published on X" link at the end.

In the post body, link to images as `../images/posts/name.webp`.

Supported Markdown: headings, paragraphs, lists, links, images, bold, italic, quotes, inline code and code blocks.

## Add music

Put audio files in `static/audio/` (MP3 works everywhere), then list them in `site.config.json`:

```json
"tapes": [
  { "title": "Melodic house mix, December 2026", "src": "audio/mix-2026-12.mp3" },
  { "title": "Summer playlist on Spotify", "url": "https://open.spotify.com/playlist/..." }
]
```

An entry with `src` gets a player on the page. An entry with `url` becomes a link. The "Line in" chapter only appears when `tapes` is not empty. Starting a tape stops the sequencer, and the other way round.

## Deploy

### GitHub Pages (workflow included)

1. Create a GitHub repository and push this folder to the `main` branch.
2. In the repository: Settings, Pages, set Source to "GitHub Actions".
3. Every push to `main` now builds and deploys the site (`.github/workflows/deploy.yml`).
4. In Settings, Pages, set the custom domain to `bhaskar.melkani.in`. The `CNAME` file is already in `static/`.
5. At the DNS provider for `melkani.in`, add one record: type `CNAME`, name `bhaskar`, value `bhaskarmelkani.github.io`.
6. When the certificate is ready, tick "Enforce HTTPS".

### Vercel

`vercel.json` has the build settings. The project `bhaskar-melkani-in` on the personal Vercel team builds every push to `main`. Only that build has the Vercel Web Analytics script and the footer line about it, because the script only exists on a site Vercel hosts.

### Any other static host

Cloudflare Pages and Netlify work too: build command `node build.mjs`, output directory `dist`. Or upload the contents of `dist/` to any web server.

## Regenerate the link preview image

`static/og.png` is a screenshot of `scripts/og.html`. After you edit that file:

```sh
google-chrome --headless --hide-scrollbars --screenshot=static/og.png --window-size=1200,630 "file://$PWD/scripts/og.html"
```

## Layout

```
site.config.json        all home page content
content/posts/          patch notes, in Markdown
src/styles.css          styles
src/score.mjs           the arrangement for each year
src/bm16.js             playback, looping, display and sound
build.mjs               the build script
serve.mjs               local preview server
static/                 copied to the site as is: fonts, icons, og.png, CNAME, audio/
scripts/og.html         source for the link preview image
dist/                   the built site (generated)
```

## In 2027

The pattern has 16 steps and the career has 16 years, for now. In 2027 it needs a 17th step: the plan is a second bank of pads.

## Credits

Fonts: Barlow, Michroma and VT323, under the SIL Open Font License (see `static/fonts/LICENSE.txt`), served from this site.
