# Fin continuity · reproduction and release checks

## Visual acceptance

[Permanent owner reference](evidence/original-22-owner-side.png) · [Staged side view](evidence/trial-original-22-game-0-120.png)

The initial review relied on small overview images and sampled body tests. Later attachment checks verified shared edges but still missed transverse lines within a textured fin. Use this reference to calibrate the inspection. Identify all three defects independently — the bright tail joint, the broken line across the upper dorsal rays and the thin split across the lower anal fin. Fixing only the tail leaves this case open.

1. Render each fin large enough to follow individual rays at native pixel resolution. Zoom the camera and rerender instead of enlarging a thumbnail. Inspect both faces, the silhouette and oblique grazing views. Compare the same camera and scale on the unposed mesh, animated master and optimized export.
2. Watch each entire stroke in slow motion. Inspect every frame of the affected view at high resolution, including reversals, adjacent frames and the loop seam. Check the textured surface against light, dark and saturated backgrounds under neutral and grazing illumination. Repeat at game size.
3. Trace each ray from root to tip. Look for transverse cuts, flashing slivers, abrupt opacity or color changes, clipped rays and opaque caps. Compare isolated web, body only, combined and unlit renders to locate the first stage that introduces the defect. A visible seam warrants investigation even when no background shows through.
4. Save matched before and after frames. Record the asset hash, fin, side, camera, scale, lighting, clip, time range, automatic findings and independent visual verdict. Explain any false positives with evidence. Mark incomplete checks as unverified. Keep unresolved defects out of the approval queue and state them in the handoff.

[Start](../README.md) · [Skill](../.agents/skills/reef-character-3d/SKILL.md) · [Scan results](evidence/fin-scan.json)

## What failed

The previous test asked whether the body hides the far fin. A watertight opaque body can pass that test while the near fin floats off its root. A few selected poses also miss one-frame gaps. The new scan examines the complete silhouette, isolated webs and visible web coverage over the body. It complements the depth tests.

**Confirmed on 21 December 2026** using the optimized versions in [the manifest](evidence/early-optimization-batch.json). Click through at full resolution. A thin bright magenta cut is easiest to see at the narrow tail joint.

| Animal and overhead pose | Static reference | Swim master | Optimized candidate |
| --- | --- | --- | --- |
| Giant puffer, original-22, frame 120, 4.00 s | [Unposed](evidence/original-22-studio-4--1.png) | [Swim](evidence/original-22-swim-4-120.png) | [Tail split and both pectoral roots](evidence/original-22-game-4-120.png) |
| Yellow puffer, original-11, frame 96, 3.20 s | [Unposed](evidence/original-11-studio-4--1.png) | [Swim](evidence/original-11-swim-4-96.png) | [Tail split](evidence/original-11-game-4-96.png) |
| Silverside, original-21, frame 18, 0.60 s | Pending comparison | Pending comparison | [Inspect fine lines near tail and pectorals](evidence/original-21-game-4-18.png) |

The giant puffer also shows a pectoral discontinuity before animation. Investigate the original material split. The tail openings are most evident on the reduced versions. Compare at identical resolution before isolating a cause. The reference captures are 640 px and optimized captures 800 px.

The first 192 px scan over all 19 optimized models flagged 17 for investigation. The largest detached projections were 399 pixels on original-22, 73 on original-11 and 37 on original-21. These are counts of projected pixels outside the largest connected silhouette. They do not measure gap width. Original-15 and original-26 had no flags in this pass. An eye opening, natural notch or edge-on ray can produce false positives. A narrow cut connected to the outside, wrong alpha or a gap hidden behind another surface can escape detection. Do not equate a flag count with a defect count or an empty result with sign-off.

## V2 checks

Run node tools/fin-audit.cjs giant-puffer from cubi-v2. Set STAGE to studio, swim or game. Set TRIAL=1 only for staged repairs under work/trials. The default scans at 30 Hz including the unposed mesh, side views, obliques, overhead and underside. A nonzero exit indicates flags requiring investigation or a runtime error. Inspect work/audits, check the hash and repeat any flags at high resolution. REPLAY=4,120 with SIZE=800 renders the giant puffer overhead at 4 seconds. Clear these variables after replay. Check front, rear and edge-on separately. Test actual materials, all clips and the game camera.

The early evidence uses the paths from before the move into this folder. See [current trials](STATUS.md).
