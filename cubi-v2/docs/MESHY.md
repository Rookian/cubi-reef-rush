# Meshy 7.5 · V2 character generation

[Project rules](../AGENTS.md) · [Cubi settings](CHARACTERS.md) · [Local versioning](WORKFLOW.md) · [Fin inspection](FIN-CHECKS.md)

## Before generation

1. Read the reef-character-3d and Meshy 3D Generation skills. Check the species ID in [the roster](../assets/roster.json), the full review history and the current approved concept hash. Inspect the actual sheet and the views together.
2. Use **Multi-Image to 3D with Meshy 7.5**. Keep the approved species, markings, pose and scale consistent. Use separate images with the complete silhouette, front first. Cubi used front, side, back and three-quarter (hero). For other species use the corrected top view where appropriate. Inspect tail thickness, fin edges and hidden appendages. Never send a whole sheet as one view.
3. Confirm permission to upload the specific inputs, the animals, attempt count and maximum credit spend. Check the current quote and remaining budget. Cubi’s first run cost 35 credits historically. That figure is neither a quote nor permission. A review comment or local gallery worker cannot authorize a paid run.
4. Prefer the Meshy tool when it supports the required controls. If needed, use the Meshy CLI. If 7.5 or multi-image is unavailable, stop and ask before changing the approach. No procedural substitute without explicit direction.

## Local command preview

PowerShell from cubi-v2. This example uses Cubi’s existing reference images to demonstrate the settings. Keep the dry-run flag for local inspection. CLI version 1.1.1 was present during documentation. Check installed help and read the bundled CLI skill before a real job.

```powershell
meshy.cmd --version
meshy.cmd skills read meshy-cli --format json
meshy.cmd multi-image-to-3d create --help
$views = 'assets/characters/cubi/views'
meshy.cmd multi-image-to-3d create --dry-run --format json `
  --image-urls "$views/front.png" --image-urls "$views/side.png" `
  --image-urls "$views/back.png" --image-urls "$views/hero.png" `
  --ai-model meshy-7.5 --geometry-resolution 2k --should-texture `
  --texture-model meshy-7 --texture-resolution 4k --enable-pbr `
  --remove-lighting --target-formats glb
```

## Authorized run and recovery

- Use a fresh job directory under `work/meshy/<slug>/<attempt>/`. Record the approved budget, input hashes, settings, unique operation ID and resulting task ID. Never store credentials or temporary signed URLs in documentation.
- Submit once per authorized attempt. Local files are uploaded when the real create command runs. If submission status is uncertain, consult the existing operation journal and task status. Never create a duplicate to resolve a timeout.
- For an existing task use `meshy.cmd tasks wait <task-id> --timeout 3600 --output <new-job-directory>/raw.glb --format json`. A timeout may leave it running. Resume with the same task ID. Record the actual credit charge.
- Preserve the original raw GLB and its SHA-256 separately. Work on a copy. Handle surface repairs, materials, rigging, swim animation and optimization locally. Compare every export to the approved sheet and repeat the independent fin checks. Use the versioned installer for active models and respect each manual review gate.
