# How we work on Cubi V2

[Folder map](../README.md) · [Current work](STATUS.md) · [Project rules](../AGENTS.md) · [Gallery controls](#review) · [Backups](#version-history)

## Who decides what

The owner sets priorities, chooses the artistic direction, reviews the result and approves specific versions. The AI owns implementation, automatic backups, technical inspection, defect repair, tests and documentation. The owner should be able to focus on how the game feels and how the characters look and move.

Work only inside this project folder. Use English for project files and the review interface. Respond to the owner in their preferred language.

## The working cycle

1. **Resume from evidence.** Read [AGENTS.md](../AGENTS.md), [STATUS.md](STATUS.md), relevant skills and the latest request. Inspect local changes. For character work, match the [roster](../assets/roster.json) to the [V2 ledger](../reviews/decisions.json), read the complete history and verify current file hashes. A dated summary can be stale.
2. **Choose the next eligible work.** Respect the requested scope and priorities. Address reported defects before advancing the affected item. Identify the expected result and how to verify it. Ask only for a decision, missing information or permission that actually blocks progress. Reuse existing authorization within its scope.
3. **Protect and prepare.** Verify the current model backup before editing. Work on a separate trial under `work/`. Keep the original and the last approved version. For external uploads, paid generation or publishing, check explicit authorization first. A local review decision alone cannot authorize these actions.
4. **Build in parallel where useful.** Aim for up to five independent local jobs when resources allow. Give each a separate output path. Use one coordinator for shared code, asset installation and review state. Continue eligible work on other items while one is blocked. Parallelism never expands a spending authorization.
5. **Inspect, fix and repeat.** Reproduce the issue, identify where it first appears, fix it and rerun relevant checks on the actual output. Inspect visuals directly. Check previously failing cases and nearby frames. Keep unresolved defects in trials and report blockers honestly. A passing script alone cannot establish visual quality.
6. **Present for review.** Install a technically verified candidate through the [versioned writer](#version-history). Confirm the gallery loads the tested bytes for the correct stage. Send a direct link, a short description of changes, evidence, remaining artistic differences and the decision needed. Preserve the active filter and fast keyboard review.
7. **Process feedback.** Read new comments and decisions, compare hashes and act on each item separately. A revision returns to the affected review stage. Revalidate dependent assets before advancing. Never approve on the owner’s behalf.
8. **Leave a clean handoff.** Update [STATUS.md](STATUS.md) when the state changes. Record the tested files and hashes, outcomes, outstanding issues and next action. Preserve useful before/after evidence. Add recurring failure cases to tests and durable lessons to the relevant skill. Report what actually changed and what remains unverified.

## How to interpret short replies

| Owner says | AI action |
| --- | --- |
| “Continue” or “OK” | Resume the agreed task or next authorized step. Check any outstanding gates. |
| “Reviewed”, “done” or “added a comment” | Refresh the V2 ledger. Read comments, approvals and change requests separately. Prioritize fixes and continue eligible work. |
| “Approved” | Verify the recorded decision against the exact stage and file. If it is missing or stale, identify the affected item and keep that stage pending. |
| “Still broken” or shares a screenshot | Reproduce the reported view and time. Preserve the evidence, compare versions and add a regression check. |

## Character production

Follow the [character standards](CHARACTERS.md) and [reef skill](../.agents/skills/reef-character-3d/SKILL.md). Each row ends with an explicit human decision for that version. Verify the preceding approval before advancing each species.

| Stage | AI work before asking for review |
| --- | --- |
| 1. Concept | Compare the species profile and approved style references. Check proportions, markings, expression and consistency across views. |
| 2. 3D model | Follow the [Meshy 7.5 workflow](MESHY.md). Preserve raw output. Compare the static model with the concept at matched angles and scale. Inspect the shell, materials, eyes, fins and attachment points. |
| 3. Animation | Build species-specific movement. Compare bind pose and frame zero, then inspect the full loop, transitions and extra clips using the [fin checklist](FIN-CHECKS.md). Start with `tools/animate.cjs <slug>`, add blinking and the mouth with `tools/face.cjs <slug>=<file>`, then run `tools/check-face.cjs` and `tools/check-stretch.cjs`. Species with eyes always blink. Species marked `still` in assets/roster.json skip this stage. |
| 4. Optimization | Reduce geometry and textures on a copy. Compare with the approved animated master. Repeat the full visual and technical checks on the reduced file and report size and triangle changes. |
| 5. Integration | After optimization approval and within authorized V2 scope, test the actual runtime model, scale, camera, controls, interactions and performance. Record evidence against its hash. Leave integration pending while a playable V2 runtime is unavailable. |

## Game, gallery and tooling changes

Use the same working cycle without adding character approval stages to ordinary code changes. Reproduce the behavior first, change the relevant V2 source, run focused regression tests and inspect the user-facing result. For gallery changes check navigation, filters, drafts, approval progression, zoom and layout. Use disposable review data for tests that write decisions. For gameplay changes test the affected interaction in a playable build. Keep local verification separate from publication.

## Review

Open [Cubi V2](http://127.0.0.1:4180/gallery/). Compare the concept, Toon reference and current asset. **To review** lists new and changed versions, newest first. Commenting moves a species to **Commented** until a new version arrives. **AI working** appears only while a task started from the gallery runs. Press ? for shortcuts, J/K for previous/next, N for the next version to review, 1–5 for stages, C to comment, Ctrl+Enter to save and Ctrl+Shift+Enter to approve and advance within the filter. H opens history. Each picture zooms separately with the wheel or +, − and 0. Drag moves a zoomed picture, right-drag rotates. Start Codex launches a separate local job and uses account allowance.

Concept → 3D model → Animation → Optimization → Integration. Each approval belongs to the reviewed SHA-256. A changed file may lock subsequent stages. A stage made from an older version of the stage before shows **Needs rebuild** and cannot be approved. Install in order: 3D model, animation, then `node tools/optimize.cjs <slug>` and the optimized model. Comments preserve decisions. Only record an integration report in reviews/integration after testing the V2 game with the exact gameVersion. Decisions are kept in the [review ledger](../reviews/decisions.json).

## Version history

Select a model stage, press H, then **Version history**. Restore a previous version only after checking the species, stage and hash. The current model is backed up first. The gallery refreshes automatically. Review decisions remain in history. A restored file can match a prior approval. Check dependent assets before continuing.

For local tools run from the V2 root. The following example lists saved versions.

```powershell
npm.cmd run model -- list giant-puffer game
```

Authors must use a fresh path under work for new candidates. After visual and technical checks, use `npm.cmd run model -- install <slug> <studio|swim|game> <staged-file> "reason"`. To recover a known version use `npm.cmd run model -- restore <slug> <stage> <full-hash>`. The writer checks for a concurrent edit and archives the previous bytes before atomic replacement. Identical bytes share storage. Gallery approvals also archive their version. Review saves preserve the previous ledger. After installing a game model, run `node tools/palette.cjs` so that the measured colors in `reference/palette.json` stay current. Add new species to `reference/life.js`, `reference/looks.js` and `reference/bonds.js`; `tests/species.test.cjs` checks this.

Direct writes by unrelated applications bypass the writer. Gallery refresh captures detected files but cannot reconstruct unseen overwrites. Never export directly into assets. The local .history archive is excluded from Git, as are GLBs and work files. Include all of them when transferring the workspace. A local archive protects against mistakes on this machine. A separate disk backup is still needed for hardware failure.
