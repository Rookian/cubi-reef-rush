# Cubi's Reef Rush — style guide

How every animal, coral and animation in the game should look and move. New designs must match this; reviews judge
against it. The species facts (real size, colours, pattern, how it swims) are in `src/species.js`.

## 1. The look in one sentence
**A friendly toon reef that a diver from Komodo would still recognise species by species**: real shapes, real
colours and real patterns, drawn with clean flat colour, one soft shadow band and warm dark-brown outlines.
Not flat clip-art, not photo-real.

| Do | Don't |
|---|---|
| Real silhouette and proportions of the species (check photos of the Indonesian form) | Generic "fish shape" recoloured |
| The species' signature marks: idol's streamer, triggerfish lips, mola's bump and clavus | Invented markings or "random" spots |
| Rich detail: scale or ring patterns in the texture, fin rays, gill line, mouth | Bare single-colour bodies |
| Friendly, alive eyes (white, dark pupil, two highlights) | Dead eyes, cross-eyes, eyes off the head |
| Saturated but natural colours from `species.js` | Neon versions, pastel washes, pure #000 black areas |

## 2. Materials
- Use `plastic(color)` (MeshToonMaterial with the shared 3-step `toonGradient()`) for bodies, `fin(color)` for fins
  (double-sided), `eyeWhite()`, `pupil()`, `highlight()` for eyes. Don't introduce PBR (`MeshStandardMaterial`) looks.
- **Outlines**: warm dark brown `OUTLINE = '#3B2614'`, never pure black. Bodies get a back-face shell outline
  (`outline(mesh, 0.022)`), fins get an edge line (`finMesh(..., edge = OUTLINE)`). Thickness scales with the model,
  roughly 1.5-2.5 % of body length. Tiny animals (< 0.5 units) skip outlines so they don't turn into dark blobs.
- Patterns live in the texture (fish: the SVG side view in `src/fishdesigns.js`), not as many separate meshes.
- Transparency only where it is real: jellyfish bells, fin membranes of lionfish/squid, translucent shrimp. Keep
  `depthWrite: false` on large transparent parts to avoid sorting flicker.
- Glow/bloom is for genuinely bright things (bioluminescence, sunlit highlights). Bottom animals and big sea life
  are on the `NOGLOW` list in `game.js`; add new ones there if they look washed out.

## 3. Faces and eyes
- Eyes sit where the species has them (lionfish high on the head, flounder both on one side, rays on top).
- Eye size: big enough to read at game distance (≈ 8-12 % of body length for reef fish), smaller for sharks,
  mantas and the whale shark (they must not look cute-toy, just friendly).
- Mouth: a short brown line or the species' real mouth shape (triggerfish lips, puffer beak, mola's small round mouth).
  Grumpy brows only for predators and only subtly.

## 4. Sizes
- Real sizes are in `species.js` (`cm`). On screen sizes are compressed (roughly game size ∝ real size^0.5), but the
  **order must stay true**: a hatchling turtle is smaller than a surgeonfish, a whale shark is the biggest thing in the sea.
- `npm run snap -- --sizes-only` checks this and names anything that looks too big or too small next to the others.
- Cubi is the hero and is drawn a little bigger on purpose.
- Group sizes: schools, pairs and loners as the species really lives (SCHOOLS in `src/fish3d.js`).

## 5. Movement
Every animal moves the way its locomotion profile in `species.js` (`MOVES`) says. General rules:
- **Speed drives the motion**: tail/fin beat frequency and amplitude grow with swim speed; when gliding, fins relax.
- **Accelerate and turn smoothly** (ease in/out), never snap a heading or position. Turn rate is limited; big
  animals turn in wide arcs. Bank into turns.
- **No jitter**: avoid per-frame random offsets; use smooth noise/sines with different phases per individual.
- **Nothing frozen**: every visible animal has some idle life — breathing gills/mouth, eye or fin flicker, swaying.
- **Escape like the species does** (`ESCAPE` in `src/models.js`, `REACT` in `src/game.js`): darters flash away,
  reef fish dodge into the coral, calm big fish just turn aside, bottom dwellers flinch or hop, turtles swerve.
- **Never inside scenery**: animals look ahead and go over or around rocks; check with `npm run snap` (game warnings).
- Animation must be frame-rate independent (use `dt`).

## 6. Performance budget (laptop GPUs)
- One review item: well under 400 k triangles; typical fish 10-20 k.
- A game frame: under 5 M triangles and 3000 draw calls (the snap report prints both per level).
- Reuse geometries and materials (clone sparingly, share textures), use `InstancedMesh` for many identical things,
  and dispose models you remove.

## 7. Checklist before calling a design done
1. Compare it with photos of the real species (Komodo / Nusa Penida form) — silhouette, colours, pattern, eyes.
2. `npm run build && npm run snap -- --only <numbers>`: open the pictures, check every pose.
3. Size still right next to its neighbours (`--sizes-only`), animation natural at slow and fast speed.
4. No failures in the snap report.
