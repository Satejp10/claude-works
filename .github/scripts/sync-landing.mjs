#!/usr/bin/env node
// Write the featured cards into the landing profile's "Selected work" section
// (github.com/Satejp10/Satejp10).
//
// The profile shows only the cards listed in assets/profile-cards/cards.json, in
// that order. The full gallery stays in this repo's README and on the Pages site.
// Each card is { id, alt, link }:
//   id    file name of its picture in assets/profile-cards/, without the extension.
//         A .gif or .webp wins over a .png of the same name, so dropping one in is
//         all it takes to swap a still for an animation.
//   alt   the card's title and line; the title is only drawn inside the picture,
//         so this is what screen readers get.
//   link  the live page. Leave it "" until the page is public: the card then
//         shows without being clickable.
//
// Replaces the block between <!-- SELECTED-WORK:START --> and
// <!-- SELECTED-WORK:END --> in the target README passed as the first argument.
//
// Run: node .github/scripts/sync-landing.mjs path/to/landing/README.md
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(import.meta.url), '../../..');
const CARDS_DIR = path.join(ROOT, 'assets', 'profile-cards');
// The pictures live in claude-works; from another repo they must be absolute.
const RAW_PREFIX = 'https://raw.githubusercontent.com/Satejp10/claude-works/main/assets/profile-cards/';
const EXTENSIONS = ['.gif', '.webp', '.png', '.jpg'];   // first match wins
// Two of these fit side by side on a computer; on a phone each takes a full row.
const IMG_W = 400;

const SELECTED_RE = /<!-- SELECTED-WORK:START -->[\s\S]*?<!-- SELECTED-WORK:END -->/;

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function cardHtml({ id, alt, link }, files) {
  if (!id || !alt) throw new Error(`cards.json: every card needs an id and an alt (got ${JSON.stringify({ id, alt })}).`);
  const file = EXTENSIONS.map((ext) => id + ext).find((name) => files.includes(name));
  if (!file) throw new Error(`No picture for "${id}" in assets/profile-cards/ (looked for ${EXTENSIONS.join(', ')}).`);
  if (link && !/^https:\/\/\S+$/.test(link)) throw new Error(`cards.json: the link of "${id}" must be a full https:// address.`);

  const img = `<img src="${RAW_PREFIX}${encodeURIComponent(file)}" alt="${esc(alt)}" width="${IMG_W}">`;
  // GitHub turns a bare <img> into a link to the image file. A <picture> around
  // it stops that, so a card without a link does nothing when clicked.
  return link ? `<a href="${esc(link)}">${img}</a>` : `<picture>${img}</picture>`;
}

async function main() {
  const target = process.argv[2];
  if (!target) throw new Error('Usage: node sync-landing.mjs <landing README path>');

  const cards = JSON.parse(await readFile(path.join(CARDS_DIR, 'cards.json'), 'utf8'));
  // An empty list would wipe the profile section, so fail loudly instead.
  if (!Array.isArray(cards) || cards.length === 0) throw new Error('cards.json lists no cards.');
  const files = await readdir(CARDS_DIR);
  const html = `<p align="center">\n${cards.map((c) => `  ${cardHtml(c, files)}`).join('\n')}\n</p>`;

  const landingMd = await readFile(target, 'utf8');
  // A landing repo that hasn't opted in (no markers) is not an error — just skip,
  // so this repo's CI never goes red over the profile repo's state.
  if (!SELECTED_RE.test(landingMd)) {
    console.warn(`SELECTED-WORK markers not found in ${target} — skipping (nothing to update).`);
    return;
  }

  const block = `<!-- SELECTED-WORK:START -->\n${html}\n<!-- SELECTED-WORK:END -->`;
  const next = landingMd.replace(SELECTED_RE, () => block);
  if (next === landingMd) { console.log('Selected work already up to date.'); return; }

  await writeFile(target, next);
  console.log(`Selected work block updated in ${target} (${cards.length} cards).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
