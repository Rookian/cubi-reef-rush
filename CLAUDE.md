# Cubi's Reef Rush — guide for Claude

A 3D reef-runner (three.js, bundled with esbuild) starring Cubi, a yellow boxfish. Live on GitHub Pages:
game https://rookian.github.io/cubi-reef-rush/ · design review https://rookian.github.io/cubi-reef-rush/review.html

## Two versions in this repository — check first
- **`cubi-v2/` is the current work and its own project root**: new characters, 3D models, their gallery
  (`cubi-v2/gallery.cmd`, port 4180) and reviews (`cubi-v2/reviews/decisions.json`). All V2 files belong inside it, and it
  must not depend on or refer to anything outside. For anything about the gallery, species models or character reviews, work there and
  follow `cubi-v2/AGENTS.md` and `cubi-v2/docs/WORKFLOW.md`.
- **Everything else is V1**, the original game that is live online. The rest of this guide is about V1.
- `art/` holds only the original 2D artwork.

## Review feedback issues
Issues labelled `review` come from the review page ("Send to Claude"). Each names a review item (number, English
name, pose) and the owner's note. Work through every item in the issue, then reply with a short summary per item
(what changed, in plain words, no code). If a note is ambiguous, make the most reasonable change and say what you assumed.

## Where things live
- `src/fishdesigns.js` — all fish designs (2D SVG side view + front view data, turned into 3D by `src/fish3d.js`).
  Edit the design entries here directly.
- `src/critters3d.js` — turtles, octopus, shrimp, feather/blood star, urchin · `src/corals3d.js`, `src/softcorals3d.js` — corals
- `src/komodo.js` — moon jellyfish, seahorses, crabs, nudibranchs, baby turtle, whale shark
- `src/reef.js`, `src/models.js`, `src/critters.js` — older game models (moray, eels, sea snake, grazer, kraken, ...)
- `src/review.js` + `public/review.html` — review page (items, groups, poses, live gallery)
- `src/game.js` — the game (spawning, behaviour, collisions); `src/levels.js` — levels
- `src/species.js` — spec sheet per species (real size, colours, pattern, locomotion profile) · `docs/STYLE.md` — style guide
- `index.html?sandbox` — behaviour sandbox (owner spawns animals next to Cubi and watches reactions; code at the end of `game.js`)
- Every model faces -Z (head first) unless its file says otherwise.

## Design rules
**Read `docs/STYLE.md` (the style guide) and the species' entry in `src/species.js` (real size, colours, pattern,
how it moves) before changing a design.** Short version:
- Real animals as divers see them around **Komodo / Nusa Penida (Indonesia)**: check real shape, colours and patterns.
- Same look as the rest: toon materials (`plastic` in `src/materials.js`), dark outlines, friendly eyes, rich detail
  (texture patterns, fin rays, scales/rings), believable proportions. Not cartoony-flat, not photo-real.
- Animation must look natural: speed-dependent fin/tail motion, smooth easing, no jitter, no frozen parts.
- Keep sizes believable relative to each other (`npm run snap -- --sizes-only`; `KIND_SCALE` in `src/game.js`, school sizes in `src/fish3d.js`).
- Performance matters (laptop GPUs): reuse geometries/materials, avoid huge triangle counts.

## Look at your work (quality harness)
You can't play the game, but you can see it: `npm run build && npm run snap -- --only <review numbers>` renders those
review items (every pose) into `snap-out/items/NNN[-pose].png` and runs the checks. **Open the PNGs with Read and compare
them with the request and with real photos you know of the species**; fix and re-render until it looks right.
`npm run snap -- --sizes-only` checks every species' in-game size against its real size (10 s).
`npm run snap` (no `--only`) renders everything and simulates the game levels (~5 min) — run it once at the end for bigger
changes. Checks that fail: script errors, NaN/huge geometry, black specks. Warnings: invisible model, triangle budget,
animals stuck on rocks in the game. Every pull request also gets an automatic comment with before/after pictures.
Don't commit `snap-out/`.

## Before you finish
- `npm run build` must succeed, and `npm run snap -- --only <changed items>` must have no failures.
- Don't break the review page or the game: keep exported function names/signatures that other files use.
- Commit with a clear message describing the visible change.
