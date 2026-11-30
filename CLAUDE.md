# Cubi's Reef Rush — guide for Claude

A 3D reef-runner (three.js, bundled with esbuild) starring Cubi, a yellow boxfish. Live on GitHub Pages:
game https://rookian.github.io/cubi-reef-rush/ · design review https://rookian.github.io/cubi-reef-rush/review.html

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
- Every model faces -Z (head first) unless its file says otherwise.

## Design rules
- Real animals as divers see them around **Komodo / Nusa Penida (Indonesia)**: check real shape, colours and patterns.
- Same look as the rest: toon materials (`plastic` in `src/materials.js`), dark outlines, friendly eyes, rich detail
  (texture patterns, fin rays, scales/rings), believable proportions. Not cartoony-flat, not photo-real.
- Animation must look natural: speed-dependent fin/tail motion, smooth easing, no jitter, no frozen parts.
- Keep sizes believable relative to each other (see `KIND_SCALE` in `src/game.js`, school sizes in `src/fish3d.js`).
- Performance matters (laptop GPUs): reuse geometries/materials, avoid huge triangle counts.

## Look at your work (quality harness)
You can't play the game, but you can see it: `npm run build && npm run snap -- --only <review numbers>` renders those
review items (every pose) into `snap-out/items/NNN[-pose].png` and runs the checks. **Open the PNGs with Read and compare
them with the request and with real photos you know of the species**; fix and re-render until it looks right.
`npm run snap` (no `--only`) renders everything and simulates the game levels (~5 min) — run it once at the end for bigger
changes. Checks that fail: script errors, NaN/huge geometry, black specks. Warnings: invisible model, triangle budget,
animals pressing against rock in the game. Every pull request also gets an automatic comment with before/after pictures.
Don't commit `snap-out/`.

## Before you finish
- `npm run build` must succeed, and `npm run snap -- --only <changed items>` must have no failures.
- Don't break the review page or the game: keep exported function names/signatures that other files use.
- Commit with a clear message describing the visible change.
