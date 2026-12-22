# V2 character standards

## Character production workflow

Read [review and backup rules](WORKFLOW.md), [fin checks](FIN-CHECKS.md) and [current status](STATUS.md). Prior decisions below explain the approved character direction. Read the live review ledger for current approvals.

### Fin continuity and review evidence

Perform [the independent visual inspection](FIN-CHECKS.md#visual-acceptance) before handoff.

## Approved direction

On 2026-12-19 the reviewer approved all five pilot sheets without revision notes. Use Cubi and the clown triggerfish as the original references, and the first revisions of the clownfish, palette surgeonfish and green sea turtle as approved examples. These approvals cover concept art only.

The user also accepted the manta ray, blacktip reef shark and octopus as 2D designs. Resolve anatomy and cross-view inconsistencies before using the sheets as modeling inputs.

## Shared design

Use Cubi for eye depth, catchlights, cheek warmth and softness. Use the triggerfish for how much anatomical detail to preserve. Keep the species silhouette, mouth placement and identifying markings legible at thumbnail size. Vary eye shape and gaze with temperament. Avoid a uniform smile across the cast.

## Sheet template

Use both original sheets as visual references. Render one character on pale aqua under broad soft light from above left. Keep a consistent glossy iris, restrained skin grain and delicate rays inside translucent fins. Use a landscape 3 by 2 grid with a left-facing three-quarter view, front, left profile, rear three-quarter, rear and overhead view. Keep the entire animal visible. Add a separate underside study for species with diagnostic ventral markings.

## Before modeling

Compare each sheet with the rotating model linked from concepts.html. Check silhouette at gameplay size, count appendages and trace each marking across views. Resolve conflicts in a single annotated profile and plan view before creating geometry. The turtle needs a consistent shell plate map. Check the surgeonfish tail from behind. Approval applies to the visual direction only.

## Cubi-specific decisions

The concept sheet is authoritative for the face. The user's later correction overrides its broad rear tail. Keep the tail straight and narrow from behind, with a fan silhouette in profile. The yellow skin has fine pores like a smooth mandarin peel, continuous across the blue spots and softer on the belly. Keep the fin roots opaque. The outer membranes transmit some light. Cubi holds a rigid body, sculls with his fins, blinks and moves his lips gently.

The first Cubi generation cost 35 credits. The following settings document that run only.

| Meshy setting | Cubi trial |
|---|---|
| Mode | Multi-Image to 3D |
| Inputs in order | Front, side, back, three-quarter view |
| Geometry model | Meshy 7.5 (`meshy-7.5`) |
| Geometry resolution | Ultra (`2k`) |
| Texture model | Meshy 7 (`meshy-7`) |
| Texture settings | 4K, PBR enabled, remove lighting enabled |
| Output | GLB |

Use the corrected top and rear silhouettes for future generations. Meshy generated the raw model. Rigging, animation, material changes, surface repairs and optimization happened locally. The animated master has 815,510 triangles including eyelids. The game trial has 21,414 triangles and roughly 2.9 MB. Treat these as measurements for one hero character. The scripts named cubi-*.cjs assume Cubi's coordinates, surface order and rig. Build new masks and movement limits for each species.

In the game build, cubi-surface.cjs fits a smooth body through the yellow skin surrounding raised spots. cubi-pigment.cjs addresses streaks on the texture seams. The master predates these fixes. Inspect the optimized export separately after every rebuild. The latest game trial still needs the owner's final visual review.
