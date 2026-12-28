# claude-works → satejp10 profile mirror — setup & change log

_Last updated: 2026-12-26 — the sync is **live**; setup in §3 is done, not pending.
Since §18 the profile shows six featured cards, not a copy of the gallery.
Analytics (§10) is committed but **not yet deployed** — it needs one `wrangler` run.
The profile badges are hidden until it is (§11); `analytics/HANDOFF.md` is the checklist.
The gallery lists 18 works: 15 in `works/` plus 3 hosted in their own repos._

---

# 📋 For claude.ai — tap the copy icon, paste into chat

Everything below in the grey box is a self-contained catch-up for a Claude with no
memory of this repo. It is **rewritten in place** whenever something changes, so it
is always current — you never need to paste more than this one block.

````text
CONTEXT: Satej's claude-works repo (github.com/Satejp10/claude-works).
Current as of 2026-12-26.

WHAT IT IS
A publishing space for visual work made with Claude — infographics, dashboards,
design experiments. Each work is one self-contained HTML file (inline CSS/JS,
Google Fonts CDN only, no libraries) in works/. Served live via GitHub Pages at
satejp10.github.io/claude-works/. No build, no tests, no linter.

HOW IT'S WIRED
- The Works table in README.md is the single source of truth.
- A GitHub Action renders a thumbnail for each work and rebuilds the gallery.
- The Satejp10/Satejp10 profile README's "Selected work" section shows six featured
  cards, not the whole gallery. They come from assets/profile-cards/ here: cards.json
  (order, alt text, link) plus one picture each. The same Action writes them into the
  profile. Both blocks are generated — never hand-edit them.
- To swap a card's still for an animation, add <id>.gif or <id>.webp beside its .png. To make a
  card clickable, fill in its link in cards.json. New works don't reach the profile
  by themselves.
- analytics/ holds a Cloudflare Worker + D1 that counts visits to the Pages site
  and renders the numbers back onto the profile README as SVG.
- A Claude Code hook (.claude/hooks/check-works-conventions.mjs) warns, report-
  only, when an edited works/ page lacks og: preview tags or the visit beacon.

STATUS: the profile sync is live — last verified 2026-09-12, right after its access
token (the LANDING_SYNC_TOKEN Actions secret) expired and was renewed. Analytics
is committed but NOT DEPLOYED — it needs one wrangler run against Satej's
Cloudflare account. The two profile badges are commented out until then, so
nothing renders as a broken image. The checklist for finishing it is
analytics/HANDOFF.md.

HOW SATEJ WORKS
He builds in Claude Design (claude.ai), then uploads the file straight to GitHub
via the web UI. Those uploads land at the REPO ROOT, not in works/. That's normal
and expected, not a mistake — a new root file just means "this is a new work,
please file it properly": move it into works/, add a Works-table row, add a bullet
to works/README.md, and copy the visit-beacon block in before </body>.

THREE GOTCHAS
1. Adding an EXTERNAL work (one hosted in its own repo, listed via a hand-made
   thumbnail) does NOT trigger the workflow, because it only touches README.md and
   assets/thumbnails/. Rebuild the gallery with SKIP_RENDER=1 before committing.
2. GitHub Pages does not redirect renamed paths. Renaming a folder breaks every
   live URL pointing at the old one. This already happened once: works/ used to be
   called claude-design-works/, which broke 7 links on the profile before the
   mirror repaired them.
3. GitHub proxies README images through its Camo service, so region and device
   CANNOT be measured on the profile README — the origin only ever sees Camo's IP
   and a github-camo user-agent. Demographics are collected on the Pages site,
   where real JS runs, and only displayed on the profile.

CURRENT CONTENTS: 18 works — 15 local, plus 3 hosted in their own repos
(EDGE, Plot Light Study, Clawdvania).
````

---

This log documents the automation that keeps the **satejp10 profile README's
"Selected work" section** in sync with the **claude-works gallery**, plus the
external-project pattern used to list sites that live in other repos.

**Maintaining this file:** rewrite the copy-block above so it reflects reality;
append to the history below. See "Keeping this log current" in `CLAUDE.md`.

---

## 1. What was built & why

**Problem.** The profile README (`Satejp10/Satejp10`) has a `## Selected work`
table that duplicates the claude-works gallery. It was copied by hand and went
stale whenever the gallery changed.

**Solution (chosen: auto-push from works).** After the claude-works thumbnail
workflow rebuilds the gallery, it now transforms that block and pushes it into
the profile README automatically. The gallery (driven by the Works table in
`claude-works/README.md`) is the single source of truth.

**The only transform:** thumbnail `<img src>` paths are rewritten from
repo-relative (`assets/thumbnails/…`) to absolute
(`https://raw.githubusercontent.com/Satejp10/claude-works/main/assets/thumbnails/…`)
because relative image paths don't resolve when embedded from another repo.
Links, titles, and layout are copied verbatim, so the two stay identical.

---

## 2. Files & changes

### `claude-works` repo

| File | Change |
|---|---|
| `.github/scripts/sync-landing.mjs` | **New.** Reads the generated gallery block (between `<!-- GALLERY:START/END -->`), rewrites thumbnail `src` to absolute raw URLs, and swaps it into the target README between `<!-- SELECTED-WORK:START/END -->`. Skips silently if the target has no markers; idempotent. Run: `node .github/scripts/sync-landing.mjs <landing README path>` |
| `.github/workflows/thumbnails.yml` | **Extended.** After the existing gallery regen + commit, three new steps: (1) check for the `LANDING_SYNC_TOKEN` secret, (2) if present, `actions/checkout` of `Satejp10/Satejp10` into `_landing/` using that token, (3) run `sync-landing.mjs` and commit+push the profile if the block changed. No token → steps no-op (CI stays green). |
| `.gitignore` | Added `_landing/` (the profile checkout the workflow uses). |
| `README.md` | (This session) Added external work **Plot Light Study** + a `<!-- LOG -->` comment documenting the external-repo pattern. |

### `Satejp10/Satejp10` (profile) repo

| File | Change |
|---|---|
| `README.md` | Wrapped the `## Selected work` table in `<!-- SELECTED-WORK:START -->` / `<!-- SELECTED-WORK:END -->` markers. Invisible when rendered; tells the automation which block to replace. Everything outside the markers (bio, badges, tool icons, skills) is never touched. |

### The added workflow steps (reference)

```yaml
      - name: Check for landing sync token
        id: landing
        env:
          LANDING_SYNC_TOKEN: ${{ secrets.LANDING_SYNC_TOKEN }}
        run: |
          if [ -n "$LANDING_SYNC_TOKEN" ]; then
            echo "enabled=true" >> "$GITHUB_OUTPUT"
          else
            echo "enabled=false" >> "$GITHUB_OUTPUT"
            echo "LANDING_SYNC_TOKEN not set — skipping profile sync."
          fi

      - name: Checkout landing profile repo
        if: steps.landing.outputs.enabled == 'true'
        uses: actions/checkout@v4
        with:
          repository: Satejp10/Satejp10
          token: ${{ secrets.LANDING_SYNC_TOKEN }}
          path: _landing

      - name: Mirror gallery into landing profile
        if: steps.landing.outputs.enabled == 'true'
        run: |
          node .github/scripts/sync-landing.mjs _landing/README.md
          cd _landing
          git config user.name  "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add README.md
          if git diff --cached --quiet; then
            echo "Profile Selected work already up to date."
          else
            git commit -m "chore: mirror Selected work from claude-works gallery"
            git push
          fi
```

---

## 3. One-time setup — ✅ DONE (2026-07-29)

**This is already configured. Nothing to do here.** Recorded for reference only:

1. A **fine-grained Personal Access Token** was created:
   - Repository access: **only `Satejp10/Satejp10`**
   - Permissions: **Contents → Read and write**
2. It is stored in the **claude-works** repo as an Actions secret named
   **`LANDING_SYNC_TOKEN`** (Settings → Secrets and variables → Actions). Note the
   secret lives on claude-works — the repo doing the pushing — not on the profile repo.

If the secret is ever missing or expired, the sync behaves differently in each case:
without it the sync steps **skip** and CI stays green (the profile just goes stale);
with an **expired** token the `Checkout landing profile repo` step **fails** and CI goes
red — that red build is the renewal signal.

---

## 4. How the sync triggers

| Change type | Auto-triggers workflow? | How the profile updates |
|---|---|---|
| **Local HTML work** (file under `works/**`) | **Yes** — matches the workflow `paths:` filter. | Fully automatic: push to `main` → render → rebuild gallery → sync to profile. |
| **External work** (another repo; only `README.md` + `assets/` change) | **No** — `paths:` filter excludes README/assets by design (CI-loop avoidance). | Rebuild the gallery locally, then **run the workflow manually** (Actions → *Generate work thumbnails* → **Run workflow**) to fire the sync. |

The manual **Run workflow** button also works as a "sync now" for any state.

---

## 5. Adding an EXTERNAL work (site hosted in another repo)

Follow the EDGE / Plot Light Study pattern:

1. **Capture a thumbnail** of the live site at 1200×750 (top fold) and commit it
   to `assets/thumbnails/<name>.png`. (External works are **not** auto-rendered.)
   - Note: in this environment, headless Chromium can't reach the public
     internet through the egress proxy, but self-contained pages can be fetched
     with `curl` and rendered from a local static server (localhost bypasses the
     proxy). That's how the Plot Light Study snapshot was made.
2. **Add a Works-table row** with `[View](live URL)`, `[Source](repo URL)`, and
   `[Thumb](assets/thumbnails/<name>.png)`; note "Lives in its own repo" in the
   description.
3. **Do NOT** add it to `works/README.md` (there's no local file).
4. **Rebuild the gallery:** `SKIP_RENDER=1 node .github/scripts/gen-thumbnails.mjs`
5. Commit `README.md` + the thumbnail. To mirror to the profile, run the
   workflow manually (see §4).

---

## 6. Local verification recipe

```bash
# rebuild gallery from the table (no rendering / no Playwright)
SKIP_RENDER=1 node .github/scripts/gen-thumbnails.mjs

# dry-run the profile sync against a local clone of Satejp10/Satejp10
node .github/scripts/sync-landing.mjs /path/to/Satejp10-clone/README.md
git -C /path/to/Satejp10-clone diff README.md   # inspect what would be pushed
```

---

## 7. Suggested CLAUDE.md additions (for claude.ai)

Consider adding a short section to `claude-works/CLAUDE.md`:

> **Profile mirror.** The gallery is mirrored to the `Satejp10/Satejp10` profile
> README's `Selected work` section by `.github/scripts/sync-landing.mjs`, run as
> the final steps of `thumbnails.yml` (gated on the `LANDING_SYNC_TOKEN` secret).
> It replaces only the block between `<!-- SELECTED-WORK:START/END -->` markers in
> the profile README and rewrites thumbnail `src` paths to absolute raw URLs.
> Local works auto-sync on push; **external works only touch README/assets, so
> they don't trigger the workflow — run it manually to sync them.**

---

## 8. PRs in this effort

- `Satejp10/Satejp10#2` — add `SELECTED-WORK` markers. **Merged.**
- `Satejp10/claude-works#8` — sync automation (script + workflow). **Merged.**
- `Satejp10/claude-works#9` — add external work "Plot Light Study". **Merged.**
- `Satejp10/claude-works#10` — document the external-work pattern + profile mirror in CLAUDE.md. **Merged.**
- `Satejp10/claude-works#11` — CLAUDE.md rewrite via `/init`. **Merged.**
- `Satejp10/claude-works#12` — rename `claude-design-works/` → `works/`; index Koyna; publish newer AI accelerators revision. **Merged.**

## 8b. Repo changes since the original write-up (2026-07-29)

- **`claude-design-works/` → `works/`.** The repo name stayed `claude-works` —
  renaming the repo would have changed every live Pages URL. 39 references, 3 of
  them functional (two in `gen-thumbnails.mjs`, one `paths:` filter in the workflow).
  **This rename broke 7 profile links**, which the mirror then repaired (§9).
- **Three files uploaded to the repo root were triaged.** "Add files via upload"
  commits land at the root, not in `works/`:
  - `koyna-monsoon-dashboard.html` → moved into `works/` and indexed.
  - `ai-accelerators-2026.html` → was a **newer revision** than the published copy
    (15 accelerators vs 14, adds OpenAI "Jalapeño"). The gallery had been serving
    the older page; the newer one was promoted.
  - `llm_cheatsheet_website.jsx` → **left at the root on purpose.** It's a React
    component (imports `react`, `lucide-react`), so it can't be served as a static
    page. See CLAUDE.md § "Unindexed files at the repo root".

## 9. End-to-end test results

### Gate test — 2026-07-12 (run #7, `actions/runs/29189565487`) → success

Manually dispatched after #9 merged. Render + gallery-rebuild ran; the two sync
steps (`Checkout landing profile repo`, `Mirror gallery into landing profile`)
correctly reported **`skipped`** because `LANDING_SYNC_TOKEN` was not yet set.
This validated the token gate: no secret, no failure.

### Live test — 2026-07-29 (run #9, `actions/runs/30445468205`) → success, 82s

First run with the token in place. The sync steps executed and pushed commit
`1eed0cd` ("chore: mirror Selected work from claude-works gallery") to
`Satejp10/Satejp10`. Verified against the live profile rather than the run log:

- **7 dead `claude-design-works/…` links → 0.** All 10 links in `Selected work`
  return HTTP 200. (Those links broke when `claude-design-works/` was renamed to
  `works/` — GitHub Pages does not redirect renamed paths.)
- **Plot Light Study** and **Koyna Dam** reached the profile — both had been
  waiting on the token since 12 July.
- Diff was 11 insertions / 7 deletions, **entirely inside the marker block**.
  Nothing else in the profile README was touched.

The mirror is therefore confirmed working end to end, including its blast radius.

---

## 10. Visit analytics — 2026-07-30

Added `analytics/`: a Cloudflare Worker backed by D1 that counts visits to the
Pages gallery and renders the result back onto the profile README as SVG.

### The constraint that shaped it

The original ask was a visit counter on `github.com/Satejp10` with estimated
region and mobile/desktop. **Half of that is impossible, and it is worth writing
down why so nobody tries again.**

GitHub routes every image in a README through its **Camo** proxy, which fetches
the image server-side and serves a cached copy to readers. An endpoint hit from a
README therefore sees Camo's IP address and a `github-camo` user-agent — never
the visitor's. Camo also caches, so one fetch serves many readers. README
markdown is separately sanitised, so no `<script>` runs there either.

Consequence: **region and device cannot be measured on a profile README** — not
by this Worker, not by any of the off-the-shelf badge services, which are all
counting Camo fetches and know nothing about who visited. This is deliberate
privacy engineering on GitHub's part, not a gap to route around.

So the design splits collection from display:

- **Collected** on `satejp10.github.io/claude-works/`, where our own JS runs in
  the visitor's real browser.
- **Displayed** on the profile README, as SVG rendered by the Worker.

### What was built

- `analytics/src/index.js` — Worker with four endpoints: `POST /hit` (beacon
  target, origin-locked), `GET /badge.svg` (demographics card), `GET /views.svg`
  (approximate profile hit count), `GET /stats.json`.
- `analytics/schema.sql` — D1 schema. Aggregate rows keyed by
  (day, slug, country, continent, device, referrer).
- A `<!-- visit-beacon -->` block before `</body>` in all eight files in
  `works/`, and at the bottom of the root `README.md`.

The beacon in the root `README.md` is what instruments the **gallery landing
page** — Pages renders that page from the markdown, and raw HTML passes through,
while GitHub.com strips `<script>` when rendering the repo page. So it is live on
Pages and invisible on GitHub. It sits after the gallery block and does not
affect `parseWorks` (verified: `SKIP_RENDER=1` still parses 10 works).

### Privacy posture

No IP is ever written to the database. Geography comes from Cloudflare's edge
(`request.cf`), which resolves country and continent before the Worker runs.
Unique visitors are counted with a SHA-256 of `ip + user-agent + secret salt +
UTC day` — one-way, rotated at midnight, deleted the next day. No cookies, no
`localStorage`, no cross-day or cross-site identifier.

### Verification

The Worker was exercised against a stubbed D1 before commit — 20 checks covering
origin rejection, view/visitor counting, dedupe, device inference, the
missing-`request.cf` fallback, both badges, and the empty state. Badges were
rendered in headless Chromium to confirm layout; this caught a text collision
between the "unique visitors" line and the "TOP REGIONS" heading, and an empty
state that drew the device bar fully in the mobile colour. Both fixed.

**Not yet deployed.** The Worker needs one `wrangler` run against Satej's
Cloudflare account (create D1, apply schema, set `VISITOR_SALT`, deploy) — see
`analytics/README.md`. Until that happens the two badge images on the profile
README are broken links. If the deployed hostname differs from
`claude-works-analytics.satejp10.workers.dev`, it has to be updated in 10 places;
`analytics/README.md` has the `sed` one-liner.

> Superseded in part by §11: the badges are no longer broken links, they are
> commented out.
> Superseded in part by §12 (2026-09-12): there are now **10** works, so the
> hostname appears in **13** places — the "eight files / 10 places" figures in this
> section predate the two works added after analytics shipped.

---

## 11. Badges hidden pending deploy — 2026-08-20

The Worker still is not deployed — `claude-works-analytics.satejp10.workers.dev`
has no DNS record at all — so both badges were rendering as broken images on the
public profile. Two changes:

- **Profile README** — both `<img>` blocks are now wrapped in HTML comments, marked
  `analytics-badge:hidden`. These are pure insertions: the markup is preserved byte
  for byte, so restoring is just deleting the wrappers. They still sit outside the
  `SELECTED-WORK` markers, so `sync-landing.mjs` is unaffected, and the commented
  URLs still match the 10-places `sed` one-liner.
- **`analytics/HANDOFF.md`** — new. Deliberately scoped to *the deploy task* rather
  than to repo state, so it does not become a second thing to keep in sync with the
  copy-block above. It carries a paste-ready block for claude.ai and a checklist
  that ends in "un-hide the badges, then delete this file".

Why the deploy did not simply happen: `wrangler login` is an interactive browser
OAuth flow, and this work runs in a headless container, so it cannot authenticate as
Satej. Everything else a deploy needs *is* reachable from there — Node 22, the npm
registry, and `api.cloudflare.com` (verified: a genuine `cf-ray` response) — so a
scoped `CLOUDFLARE_API_TOKEN` set as an environment secret is a workable alternative
to running the commands by hand.

---

## 12. Work count + hostname refs; cache-header item already done — 2026-09-12

Housekeeping, no behavioural change — two corrections so the docs match reality.

- **Counts.** Two works — `gpt5-transition-reddit` and `model-switching-drift` — were
  added after analytics shipped (2026-07-30), via their own PRs. There are now **10**
  files in `works/`, all carrying the visit beacon, so the Worker hostname appears in
  **13 places**: the 10 works, the root `README.md`, and the two badge URLs in the
  profile README. The `sed` one-liner in `analytics/README.md` still covers the 11
  refs in *this* repo; the two profile-README badges live in `Satejp10/Satejp10` and
  are updated by hand (they are the wrappers you delete when un-hiding). `CLAUDE.md`,
  `analytics/README.md`, `analytics/HANDOFF.md`, and `docs/analytics-deploy-log.md`
  were corrected in place; §10 above is left as written (history is append-only) with
  a pointer here.
- **Cache headers.** `docs/analytics-deploy-log.md` carried a to-do to add
  `Cache-Control` to `badge.svg`/`views.svg` "during the deploy pass". That was
  already done before merge — `analytics/src/index.js` sets
  `max-age=300, s-maxage=300, must-revalidate` on `badge.svg` and
  `no-cache, no-store, must-revalidate` on `views.svg`. The log's item is now marked
  resolved so a future reader does not re-add it or churn the deliberate TTLs.

Still not deployed — `claude-works-analytics.satejp10.workers.dev` has no DNS record.
The deploy remains the one open task and needs Satej's Cloudflare account.

---

## 13. Clawdvania listed; conventions hook; copy-block recount — 2026-09-27

- **Clawdvania added as an external work**, the third after EDGE and Plot Light Study.
  It is a five-minute platformer vignette in its own repo, `Satejp10/Clawdvania`, live
  at `satejp10.github.io/Clawdvania/`. When checked, the deployed page was
  byte-identical to that repo's `index.html` (75,574 bytes). Its thumbnail is **not a
  screenshot**: it is the author's poster art (`Resources/Clawdvania_Poster_V3_Wisps_cropped.png`
  in that repo, 1536×1684) cropped to its bottom 1536×960 band and scaled to 1200×750,
  so it matches the other tiles' 16:10 frame. The poster's title is cropped out; the
  gallery caption carries the name. The row is dated Sep 2026, the month it joined the
  gallery, as with the other external works. Being external, it does not trigger the
  workflow, so the profile mirror needs a manual run (§4).
  Clawdvania's own project log had parked this submission on 2026-08-01 "until the
  project reaches a stable state"; this listing reopens it at the author's request.
- **Conventions hook — a missed entry from 2026-09-23 (PR #23).** `.claude/settings.json`
  registers a Claude Code `PostToolUse` hook on `Edit|Write` that runs
  `.claude/hooks/check-works-conventions.mjs`. For an edited `works/*.html` page it
  checks `og:title`, `og:description`, `og:image` (must be an absolute `https://` URL)
  and `og:url`, plus the visit-beacon markers; it prints one line per problem and
  exits 2 so Claude sees them. It is report-only and never edits files. As of this
  entry, 8 of the 10 local works lack some or all `og:` tags, so edits to them warn.
- **Copy-block recount.** The block said "10 works — 8 local", stale since the two
  local works added on 2026-08-27. It now reads 13 works: 10 local plus 3 external.

---

## 14. Haiku Price and Score added; counts updated — 2026-10-24

- **New local work:** `works/haiku-pricing.html` ("Haiku Price and Score"), an article
  on Claude Haiku pricing. It charts output price across four Haiku releases against
  the Artificial Analysis Intelligence Index, then covers Haiku 5.5 vs 4.5 per-token
  and caching prices, why the 90% list-price cut and Anthropic's ~75% average are both
  right, and Haiku 5.5 as a subagent under Opus and Sonnet. It is one self-contained
  file in the Plainchart style with no libraries. It carries all four `og:` tags (its
  `og:image` points at the thumbnail CI will render, `assets/thumbnails/haiku-pricing.png`)
  and the visit beacon, so the conventions hook passes on it.
- **Counts.** There are now **11** files in `works/`, so the Worker hostname appears in
  **14 places**: the 11 works, the root `README.md`, and the two profile-README badges.
  The `sed` one-liner in `analytics/README.md` covers the 12 refs in this repo.
  `CLAUDE.md` and `analytics/README.md` were corrected in place; §12 is left as written.
  The copy-block now reads 14 works: 11 local plus 3 external.

---

## 15. Android vs iOS share added; counts updated — 2026-11-01

- **New local work:** `works/android-vs-ios-share.html` ("Android vs iOS share"), a
  dashboard of new phones sold (Counterpoint, quarterly) and web page views (StatCounter,
  yearly plus three 2026 months) for Android and iOS, worldwide, in the US and in India.
  It is one self-contained file in the Plainchart style with no libraries. It carries the
  four `og:` tags, with `og:image` pointing at `assets/thumbnails/android-vs-ios-share.png`,
  which CI renders after merge, and the visit beacon.
- **Counts.** There are now **12** files in `works/`, so the Worker hostname appears in
  **15 places**: the 12 works, the root `README.md`, and the two profile-README badges.
  The `sed` one-liner in `analytics/README.md` covers the 13 refs in this repo.
  `CLAUDE.md` and `analytics/README.md` were updated to match. The copy-block now reads
  15 works: 12 local plus 3 external.
- **Delivered by pull request.** The change sits on branch `claude/android-vs-ios-share`
  as a draft PR, following this repo's session-branch rule. It goes live when merged to
  `main`, which runs the thumbnail workflow.
- **Data caveats recorded on the page.** 2024 and 2025 web-page-view figures are left
  out because two copies of the source data differ by up to about 1.3 points. India has
  no yearly series, so its readings appear as individual rows.

---

## 16. What the web is made of (web media formats) added; counts updated — 2026-11-16

- **New local work:** `works/web-media-formats-2026.html` ("What the web is made of:
  images & video"), an infographic on the web's image and video formats, counted three
  ways: the share of image requests (HTTP Archive Web Almanac 2024), the format of each
  page's main LCP image (Web Almanac 2025), and the share of websites using each format
  (W3Techs, 2015 to 16 Nov 2026, the month SVG passed JPEG). It also covers bits per
  pixel by format, page weight by content type, and video (pages with a `<video>`
  element against Ericsson's ~75% video share of mobile traffic). It is one
  self-contained file in the Plainchart style with no libraries, laid out for phones
  (checked at 360, 390 and 412px). It carries the four `og:` tags, with `og:image`
  pointing at `assets/thumbnails/web-media-formats-2026.png`, which CI renders after
  merge, and the visit beacon.
- **Counts.** There are now **13** files in `works/`, so the Worker hostname appears in
  **16 places**: the 13 works, the root `README.md`, and the two profile-README badges.
  The `sed` one-liner in `analytics/README.md` covers the 14 refs in this repo.
  `CLAUDE.md` and `analytics/README.md` were updated to match. The copy-block now reads
  16 works: 13 local plus 3 external.
- **Delivered by pull request** on branch `claude/web-media-formats-2026`. It goes live
  when merged to `main`, which runs the thumbnail workflow.
- **Data notes.** HTTP Archive's 2025 Almanac has no Media chapter, so the request split
  is from the June 2024 crawl; the page says so. The W3Techs figures add up to more than
  100% because a site can use several formats, so they are drawn as lines, not a pie.

---

## 17. Hungry Tech Giants (1998–2026) added; counts updated — 2026-12-01

- **New local work:** `works/hungry-tech-giants.html` ("Hungry Tech Giants, 1998–2026"),
  an update of Simply Business's 2014 "Hungry Tech Giants" chart, which stopped in
  February 2014. It shows 772 deals by Apple, Amazon, Google, Yahoo and Meta from 1998 to
  November 2026 on one bubble timeline (area = disclosed price, color = kind of business,
  dashed = not a completed purchase), with an overview strip for moving and zooming (drag,
  pinch or Ctrl-scroll, double-click, arrow keys), a five-company scorecard, deals per year,
  and a searchable table that links each deal to a source. It is one self-contained file
  in the Plainchart style with no libraries; on phones the timeline turns on its side
  (checked at 360, 390 and 412px). It carries the four `og:` tags, with `og:image`
  pointing at `assets/thumbnails/hungry-tech-giants.png`, which CI renders after merge,
  and the visit beacon.
- **Counts.** There are now **14** files in `works/`, so the Worker hostname appears in
  **17 places**: the 14 works, the root `README.md`, and the two profile-README badges.
  The `sed` one-liner in `analytics/README.md` covers the 15 refs in this repo.
  `CLAUDE.md` and `analytics/README.md` were updated to match. The copy-block now reads
  17 works: 14 local plus 3 external.
- **Delivered by pull request** on branch `claude/hungry-tech-giants`. It goes live
  when merged to `main`, which runs the thumbnail workflow.
- **Data notes.** Deals up to February 2014 come from the original's tables, plus 31 it
  missed and a few fixes; later deals come from Wikipedia's acquisition lists, SEC
  filings, news coverage of EU Digital Markets Act filings and news reports, checked in
  November 2026. Prices are nominal and as reported; most deals never had one disclosed.
  A companion version in the original's dark style is a private claude.ai artifact and
  is not in the gallery.

---

## 18. Six featured cards on the profile instead of the whole gallery — 2026-12-26

- **Why.** The profile copied all 18 works, which made it crowded. Satej picked six cards
  from a mock-up: Clawdvania, The True North (the Westeros map), Kettle Island (the snow
  scene), Who uses AI in 2026, The Switch Matrix and The GPT-5 backlash.
- **What changed.** `sync-landing.mjs` no longer copies the gallery block. It builds the
  "Selected work" block from `assets/profile-cards/cards.json` and the pictures beside it.
  The gallery in this repo and on Pages is unchanged and still lists every work. This
  replaces the "copied verbatim" design in §1 and the external-work note in §5.
- **Trigger.** `thumbnails.yml` also runs on `assets/profile-cards/**` and on
  `sync-landing.mjs`. The bot commits only `README.md` and `assets/thumbnails/`, so this
  can't start a loop.
- **Pictures.** `<id>.gif` or `<id>.webp` wins over `<id>.png`, so an animation can be
  dropped in without touching anything else.
- **Cards without a page.** The True North and Kettle Island have no public page yet, so
  their `link` is empty and the card is wrapped in `<picture>`. GitHub would otherwise
  turn the picture into a link to the image file.
  _Update 2026-12-27: Kettle Island now has a page of its own, from the `kettle-island`
  repo, and its card links there. Later the same day The True North got one too, from the
  `westeros-north-map` repo, so all six cards now link to a live page._
- **Layout.** One centred paragraph of 400px pictures, not a table: two across on a
  computer, full width one below the other on a phone.
- **Counts.** `works/` holds 15 files since "Who uses AI in 2026" (2026-12-17), so the
  copy-block now reads 18 works: 15 local plus 3 external.
- **Delivered by pull request** on branch `claude/profile-featured-cards`. The profile
  changes when it is merged to `main`.
