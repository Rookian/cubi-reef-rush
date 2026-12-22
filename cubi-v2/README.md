# Cubi V2

The new Cubi’s Reef Rush. This folder is the project root and contains everything it needs. The [character gallery](http://127.0.0.1:4180/gallery/#original-22) is functional. A first playable [test stretch](game/README.md) exists: double-click [game.cmd](game.cmd).

From this directory run `npm.cmd ci` on a fresh machine, then `npm.cmd run gallery`, or double-click [gallery.cmd](gallery.cmd). Use `npm.cmd test` to check backups. Browser checks require Chrome. Read [AGENTS.md](AGENTS.md) before editing.

**Start here** — [How we work on Cubi V2](docs/WORKFLOW.md) explains responsibilities, the full production cycle and how to resume after feedback.

## Folder map

| Folder | What belongs here |
| --- | --- |
| [game/](game/README.md) | Playable test stretch and its code. |
| [assets/characters/](assets/characters/) | One folder per animal or coral, named in lowercase with hyphens. |
| [gallery/](gallery/) | Local review interface and server. |
| [reviews/](reviews/) | V2 decisions, comments and future integration reports. |
| [reference/](reference/) | Species notes and the original Toon models used for comparison. |
| [tools/](tools/) | Backup, restoration, validation and import utilities. |
| [tests/](tests/) | Repeatable tests on disposable data. |
| [docs/](docs/STATUS.md) | Current work, quality rules and visual evidence. |
| [.agents/skills/](.agents/skills/) | Instructions for future AI sessions. |
| [archive/](archive/README.md) | First models, test pictures and scripts from before this folder existed. Not used by anything. |
| `work/` | Local trials and diagnostic outputs. Never a source of approvals. |
| `.history/` | Local model backups and version logs. Keep this folder. |

## File names

Example — `assets/characters/giant-puffer/` contains `concept.png`, optional `views/`, `studio.glb` (static model), `swim.glb` (animation) and `game.glb` (optimized candidate). A missing stage has no placeholder. Use [roster.json](assets/roster.json) to translate older identifiers such as `original-22`. Stable IDs preserve review links.

See [current work](docs/STATUS.md), [gallery and backups](docs/WORKFLOW.md) and [character standards](docs/CHARACTERS.md) and [Meshy 7.5 generation](docs/MESHY.md).
