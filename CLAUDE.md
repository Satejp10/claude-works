# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A publishing space for visual work produced by Claude — infographics, data
visualizations, and design experiments. It is **not** a typical application:
there is no build system, no test suite, and no linter. Each work is a
self-contained static HTML file in `works/`, served live via
**GitHub Pages** at https://satejp10.github.io/claude-works/.

## Commands

There is no build, test, or lint step. The only tooling is two Node scripts under
`.github/scripts/` (CI runs them on Node 20):

```bash
npm install playwright   # then: npx playwright install chromium (first run only)

# render thumbnails for local works + rebuild the README gallery block
node .github/scripts/gen-thumbnails.mjs

# rebuild only the gallery block — skips rendering, needs no Playwright
SKIP_RENDER=1 node .github/scripts/gen-thumbnails.mjs

# preview the profile's featured cards against a local clone of Satejp10/Satejp10
# (writes to that clone; inspect with `git diff` there, don't commit blindly)
node .github/scripts/sync-landing.mjs ../Satejp10/README.md
```

`package.json`, `package-lock.json`, and `node_modules/` are **gitignored** —
Playwright is installed ad hoc and never committed. CI pins `playwright@1.61.0`.

## Architecture: the README table drives everything

The **Works table in `README.md`** is the source of truth. `gen-thumbnails.mjs`
(`parseWorks`) regex-parses that table, so the row format is a contract:

```
| **Name** — description | Type | Date | [View](https://…/FILE.html) · [Source](works/FILE.html) |
| **Name** — description | Type | Date | [View](https://…) · [Source](https://…) · [Thumb](assets/thumbnails/FILE) |
```

- A row is recognized as a work if it contains **either** a `(works/FILE.html)` Source link **or** an explicit `[Thumb](assets/thumbnails/…)` link. Header/separator/other rows are skipped.
- The displayed title and gallery link are derived from the row — the `**bold**` name and the `[View](url)`.
- The thumbnail is the explicit `[Thumb]` image if present; otherwise it's the rendered PNG derived from the source filename (`.html` → `.png`).
- An explicit `[Thumb]` (e.g. a `.gif`) is used **as-is and the work is not rendered**. This is also how an **external** project (one hosted in another repo, with no `works/` file) gets a gallery entry: a `View` link to its live demo, a `Source` link to its repo, and a `Thumb`.

From each parsed row the generator:
1. **Local works without a `Thumb`:** serves the repo root over a local static server (port 8731) and renders the work in headless Chromium at **1200×750**, capturing the **top fold** (works use a 640px mobile breakpoint, so 1200 forces the desktop layout; it waits ~2.2s for fonts/animations), writing a PNG to `assets/thumbnails/`. Works with a `Thumb` are skipped (their image is committed by hand). Playwright is imported lazily, so `SKIP_RENDER=1` (or a table with nothing to render) rebuilds only the gallery without it.
2. Rewrites the block between `<!-- GALLERY:START -->` and `<!-- GALLERY:END -->` in `README.md`.

**Never hand-edit the gallery block or `assets/thumbnails/` — both are generated.**
The generator refuses to run if it parses zero works (guard against wiping the
gallery), and throws if the gallery markers are missing.

## Unindexed files at the repo root

Not everything tracked here is a *work*. `llm_cheatsheet_website.jsx` sits at the
**repo root** rather than in `works/`: it is a React component (it imports `react`
and `lucide-react`), so it can't be served as a static page and is deliberately
left out of the Works table. The generator ignores it, and it never reaches the
gallery. Promoting it means first rewriting it as a single
self-contained HTML file per the authoring conventions below, then moving it into
`works/` and adding a table row.

**Expect new files to arrive at the root.** Satej builds works in Claude Design on
claude.ai and uploads them straight to GitHub through the web UI; "Add files via
upload" commits always land at the **root**, never in `works/`. This is his normal
workflow, not a mistake — a new root file generally means "here is a new work,
please file it properly." So when one appears: move it into `works/`, add a Works
table row, and add a bullet to `works/README.md`. If it looks like it duplicates an
existing work, **diff the two before assuming the indexed copy is newer** — an
upload has already turned out to be a newer revision of a published work
(`ai-accelerators-2026.html`, Jul 2026), meaning the gallery was serving a stale
page. Pages serves the repo root, so anything left there is publicly reachable but
unlisted.

## CI loop avoidance (read before touching the workflow)

`.github/workflows/thumbnails.yml` runs the generator on push to `main`, but its
`paths:` filter is deliberately limited to `works/**`, `assets/profile-cards/**` and
the script/workflow files — **not** `README.md` or `assets/thumbnails/`. The bot commits
its output (which touches exactly those two) with `[skip ci]`. Both mechanisms exist
to stop the bot's own commit from re-triggering the workflow; preserve them if
you edit the trigger.

## Authoring conventions for works

The HTML files are fully self-contained: all CSS and JS live **inline**, the only
external references are Google Fonts CDN links **and the visit beacon** (see
"Analytics" below), and there are no local asset dependencies and no charting
libraries (charts/animation are hand-written in a single inline `<script>`).
This means any work can be opened directly in a browser to preview it. Keep new
works to this single-file, CDN-only pattern so the generator and Pages hosting
keep working.

## Adding a work

1. Drop the self-contained `.html` into `works/`.
2. Add a row to the Works table in `README.md` following the format above (and a matching bullet in `works/README.md`).
3. Copy the `<!-- visit-beacon:start -->…<!-- visit-beacon:end -->` block from any
   existing work in `works/` to just before `</body>` — it is identical in every
   file. A work without it is invisible to analytics.
4. Commit and push to `main`. The workflow renders the thumbnail, rebuilds the gallery, and Pages redeploys automatically.

### External works (hosted in another repo)

A work living in its **own repo** (e.g. EDGE, Plot Light Study) is listed via
the `[Thumb]` pattern instead of a `works/` file: give the Works
row a `[View]` (live demo), `[Source]` (repo), and `[Thumb](assets/thumbnails/…)`
where the thumbnail is a **hand-captured** screenshot you commit (external works
are never auto-rendered). Do **not** add them to `works/README.md`.
Because such an addition only touches `README.md` + `assets/`, it does **not**
match `thumbnails.yml`'s `paths:` filter, so the workflow won't auto-run —
rebuild the gallery locally with `SKIP_RENDER=1 node .github/scripts/gen-thumbnails.mjs`.
To feature it on the profile too, see "Profile cards" below.

## Analytics

Visit counting lives in [`analytics/`](analytics/) — a Cloudflare Worker backed
by D1. Full deploy steps and privacy notes are in
[`analytics/README.md`](analytics/README.md).

The thing to understand before touching any of it: **GitHub proxies every README
image through its Camo service**, which fetches the image server-side. Anything
hit from a README sees Camo's IP and a `github-camo` user-agent, never the
visitor's — and README markdown is sanitised, so no script runs there. Region and
device therefore **cannot** be measured on the profile README, by this Worker or
by any of the badge services. So the split is:

- **Collected** on the Pages site, where our own JS runs in a real browser: the
  `<!-- visit-beacon -->` block sits at the bottom of all fourteen files in `works/`
  and at the bottom of the root `README.md`.
- **Displayed** on the profile README, as SVG the Worker renders (`/badge.svg`
  for demographics, `/views.svg` for an approximate profile hit count).

Two things to keep in mind when editing:

- The beacon in the root `README.md` is what instruments the **gallery landing
  page**, which Pages renders from that markdown. GitHub.com strips `<script>`
  when rendering the repo page, so it is invisible there and live on Pages. It
  sits after the gallery block and does not affect `parseWorks`.
- The Worker hostname appears in **17 places** (the 14 files in `works/`, root
  `README.md`, and two badge URLs in the profile README). `analytics/README.md` has
  the `sed` one-liner (which covers the 15 in-repo refs; the 2 profile badges are a
  separate repo, updated by hand).

`analytics/**` is deliberately outside `thumbnails.yml`'s `paths:` filter, so
editing the Worker never triggers a thumbnail rebuild.

## Profile cards

The `## Selected work` section of the `Satejp10/Satejp10` profile README shows a few
featured cards, **not** the whole gallery. Everything about them is in
`assets/profile-cards/`:

- `cards.json` lists the cards in the order they appear: `id` (the picture's file name
  without its extension), `alt` (title and line, for screen readers) and `link`.
- One 1200×750 picture per card, with the title drawn inside it.

`.github/scripts/sync-landing.mjs` runs as the final steps of `thumbnails.yml` and
replaces only the block between the `<!-- SELECTED-WORK:START/END -->` markers in the
profile README. Never hand-edit that block. A push to `main` that touches
`assets/profile-cards/**` runs the workflow.

- **Swap a still for an animation:** add `<id>.gif` or an animated `<id>.webp` beside the
  `.png`. It wins over the still.
- **Add a link:** a card with `"link": ""` shows but can't be clicked. Fill in the
  address once the page is public.
- **Feature another work:** add its picture and an entry. New gallery works do **not**
  reach the profile by themselves.

It is gated on the `LANDING_SYNC_TOKEN` secret (a fine-grained PAT with
`Contents: write` on `Satejp10/Satejp10`); without it the sync steps skip and CI stays
green. History: [`docs/sync-log.md`](docs/sync-log.md).

## Keeping this log current

[`docs/sync-log.md`](docs/sync-log.md) is the human-readable history of how this
repo works, and it is the file Satej pastes into claude.ai to catch up a Claude
that has no memory of this project. It has two parts:

1. A **fenced copy-block at the top** — a self-contained summary of the current
   state, sized to be copied in one tap on mobile.
2. **Dated history below it** — how things came to be.

**When you make a change that alters how the repo works** — the workflow, the
scripts, the folder layout, the mirror, the set of works — update both:
**rewrite** the copy-block so it describes reality (do not append to it; it must
stay short and must never describe a past state), and **append** a dated entry to
the history. A change that only touches a single work's content doesn't need an
entry.

This matters because nothing enforces it automatically. The log previously sat
for two weeks telling readers to go create a PAT that already existed.

## Note

Automated review (CodeRabbit) is intentionally disabled via `.coderabbit.yaml`;
comment `@coderabbitai review` on a PR for a one-off review.
