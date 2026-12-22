# Cubi V2 working rules

Work from the directory containing this file. It is the root of the new game: every file it needs lives in here, and nothing may read from or depend on a folder outside it. Read [the current state](docs/STATUS.md) and [end-to-end working agreement](docs/WORKFLOW.md) first. Follow its working cycle and verify the current stage after feedback. Use English for project documentation and review UI.

## Automatic backup is mandatory

Before changing an existing model, check its hash and verify its current bytes are in the local archive. Stage changes in a new directory under work. Use [the versioned writer](tools/history.cjs) or the model install command for every replacement. This includes scripts, manual exports, AI jobs and restores. Never write directly to an active GLB. Abort on missing backup, hash mismatch, failed verification or a conflicting change. Keep earlier versions indefinitely. No cleanup of .history, user files, approved assets or evidence. No automatic restores or publication. Never give approval on behalf of the reviewer.

## Characters

Read [the character skill](.agents/skills/reef-character-3d/SKILL.md), [standards](docs/CHARACTERS.md), [species profiles](reference/species.js) and the target's full [review history](reviews/decisions.json). Keep approvals tied to their exact hashes. Follow the [Meshy 7.5 guide](docs/MESHY.md). Use Meshy 7.5 multi-image for new characters in this series. Confirm animal scope, external upload authority and budget first. No procedural replacements without explicit instruction. Keep the Toon style separate.

Compare the approved sheet with the actual candidate in the gallery at matching angles and scale. Independently validate the opaque shell, marked fins, animated web continuity and textured appearance. Stop sign-off for unresolved technical defects. No paid actions, publication, changes outside this folder or production integration based on review comments.
