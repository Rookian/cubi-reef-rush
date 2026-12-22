---
name: reef-character-3d
description: Erstellt und prüft stilisierte Meerestiere für Cubi's Reef Rush vom 2D-Konzept über Meshy oder Blender bis zum animierten Three.js-GLB. Bei Figurenentwurf, Materialfehlern, Animation, Optimierung und visueller Abnahme im Spiel verwenden.
---

# Vom Tierkonzept zum spielbaren Modell

Follow the [character production workflow](../../../docs/CHARACTERS.md#character-production-workflow) for each species. Use English for documentation, review interfaces and feedback. Obtain explicit manual approval at each review stage before advancing.

Arbeite im Root von `cubi-v2`. Lies `docs/CHARACTERS.md`, den passenden Eintrag und das Bewegungsprofil in `reference/species.js`. Öffne das freigegebene Blatt und die beiden Stilreferenzen tatsächlich. Nutze Cubi für Mimik und Oberflächen, den Clown-Drückerfisch für Artmerkmale. Halte die Silhouetten, das Maul, die Augenposition und das Verhalten artspezifisch.

## Vor der Generierung

Read the [Meshy 7.5 workflow](../../../docs/MESHY.md) before preparing or submitting any generation job.

Nutzerpräferenz für die neue Figurenserie: Meshy 7.5 im Mehrbildmodus wie bei Cubi verwenden. Die Einstellungen in `docs/CHARACTERS.md` als Ausgangspunkt nehmen. Falls Meshy 7.5 nicht verfügbar ist, vor einem Wechsel des Modells oder der Methode nachfragen. Die Werkzeugwahl allein erteilt keine Upload- oder Kostenfreigabe.

1. Gleiche die Ansichten gegeneinander ab. Zähle Flossen, Gliedmaßen und sichtbare Kiemenspalten. Verfolge Bänder, Flecken und Panzerplatten über die Kanten. Zeichne bei Widersprüchen eine verbindliche Zuordnung für Profil und Draufsicht. Beispielrisiken sind die Arme des Oktopus, die Kiemen des Schwarzspitzen-Riffhais und die Panzerplatten der Schildkröte.
2. Bereite einzelne, vollständig sichtbare Ansichten derselben neutralen Pose vor. Gleicher Maßstab, einfarbiger Hintergrund, weiches Licht, freie Flossen, gerade Körperachse, keine perspektivische Übertreibung. Bevorzuge Front, Profil, Rückenansicht und Draufsicht. Ersetze eine redundante Sicht durch die Unterseite, wenn sie die Art bestimmt. Prüfe jede extrahierte Ansicht auf abgeschnittene Körperteile und Reste der Nachbarbilder. Ein ganzes Blatt mit mehreren Tieren führt zu Mehrdeutigkeiten.
3. Lege fest, was Volumen braucht und was Pigment ist. Zeige Flecken flach, ohne eigenen Randglanz, Schatten oder Relief. Zeige dünne Flossen klar vor dem Hintergrund. Für Kofferfische die Schwanzflosse in der Rückansicht schmal, hochkant und mittig zeigen. Das alte Cubi-Blatt ist hier irreführend. Die korrigierte Form im Spielmodell hat Vorrang.
4. Bei externer Generierung prüfe Werkzeug, Kosten und Umfang der Freigabe. Verwende bei Meshy den vorhandenen Generierungs-Skill und den Mehrbildmodus mit der Front zuerst. Ein Auftrag pro freigegebenem Versuch. Bei unklarem Status die bestehende Aufgabe abfragen. Bewahre das Rohmodell separat auf. Ein konkretes Modell, ein Preis oder eine frühere Freigabe gilt nicht automatisch für weitere Tiere.

## Verbindliche Qualitätskriterien

- **Die Körperhülle ist geschlossen und deckend.** Prüfe Lage, Flächenausrichtung und gemeinsame Kanten über UV- und Materialgrenzen hinweg. Doppelte Nahtpunkte brauchen übereinstimmende Positionen und Bewegungsgewichte. Getrennte Lidflächen und bewusst offene Membranen einzeln beurteilen. Keine Löcher, fehlenden Teile oder Durchblicke im Körper, auch beim Drehen, Blinzeln und an maximalen Bewegungspositionen.
- **Pigment folgt der Oberfläche.** In der Ansicht ohne Texturen dürfen Farbmarkierungen keine Buckel oder sternförmigen Schatten erzeugen. Bereinige Relief und Normalen vor der Vereinfachung und kontrolliere sie danach erneut. Bewahre die echte Anatomie. Prüfe ohne Licht auf gelbe Streifen in Punkten, dunkle Striche und UV-Nähte. Gleiche beide Seiten der Naht ab und teste auch verkleinerte Texturen und Mipmaps.
- **Materialien folgen ihrer Funktion.** Unterscheide Haut, Augen, Mundraum, Lippen und Membranen. Halte feste Lichtreflexe aus der Grundfarbe heraus. Vermeide doppelte Glanzpunkte. Teste Iris, Pupille und Mundkontrast unter neutralem Licht und im Riff mit Bloom. Nur passende Membranen teilweise durchscheinend gestalten. Ansatz und Strahlen kräftiger, zum Rand weicher. Prüfe beidseitige Sichtbarkeit, Tiefentest und überlappende Flossen. Die Spielvorschau nutzt dafür bei Bedarf einen zusätzlichen Tiefendurchgang.
- **Die Bewegung passt zur Art.** Prüfe die Geometrie vor dem Rigging. Inspiziere bei Animation Anfang, Ende, Zwischenstellungen und Extremposen. Prüfe auf klaffende Ansätze, invertierte Flächen, durchdringende Lider und Sprünge am Schleifenübergang. Keine universelle Schwimm- oder Blinzelanimation für alle Arten.
- **Abnahme am tatsächlich ausgelieferten Modell.** Vergleiche mit dem Blatt von vorne, hinten, beiden Seiten, oben, unten und schräg. Drehe einmal vollständig unter seitlichem Licht. Prüfe Nahaufnahme, Spielgröße, Pause und Zeitlupe. Für Cubi die echte Game-Over-Runde nach dem Tod prüfen. Für andere Tiere die relevanten Kameras, Gruppen und Interaktionen im Spiel prüfen. Ein sauberer Kantenbericht allein belegt keine fehlerfreie Darstellung.


### Required material and fin review for every export

- Read the approved reference and list the visible pectoral, pelvic, dorsal, anal and caudal fins or species-specific limbs. Check paired symmetry, silhouette, thickness, fin rays, spines, streamers and attachment points. Mark which regions are fleshy, pigmented, translucent or absent. Keep spines and solid limbs opaque.
- Inspect actual GLB materials, textures and vertex colors in the renderer. Check nonmetallic skin, roughness, normal detail, UV seams, markings, lips and a single aligned pupil per eye. Compare neutral, grazing and unlit views at close range and game scale. Watch for painted reflections, repeated highlights, muddy stripes and hard alpha bands.
- Check every intended membrane has effective partial opacity, with stronger roots and softer webs. Inspect both faces against light, dark and contrasting backgrounds, including edge-on, overhead, underside and overlapping fins. Look for clipped tips, floating roots, depth sorting errors, gaps and flicker. Keep a separate closed opaque body wherever transparent membranes are used. Check its topology without membranes and repeat the interior and rotation leak tests below. Synthetic probes alone cannot verify membrane appearance.
- Repeat on the delivered version after each material or geometry change. For animated assets include extreme poses, slow playback and loop boundaries. Record observations per species, remaining limitations and exact tested file versions. Do not mark an untested condition as passed.

## Sichtbare Übergänge und richtige Prüffassung

Vor jeder Übergabe [Fin continuity and review evidence](../../../docs/CHARACTERS.md#fin-continuity-and-review-evidence) anwenden. Flossenstrahlen vom Ansatz bis zur Spitze in Nahaufnahme verfolgen. Sichtbare Trennlinien, hervorstehende Kappen und flackernde Übergänge auch bei fehlerfreien Kantentests korrigieren. Den genauen Zeitpunkt aus dem Feedback mit den benachbarten Posen als Regressionstest übernehmen. Für jede Stufe die tatsächlich geladene Datei samt SHA-256 prüfen, insbesondere nach dem Wechsel zwischen Animation und Spieloptimierung.

## Mandatory eye gate

The owner found doubled pupils on eight of the 49 models handed over on 22 December 2026. The front concept view looks forward and the side view looks sideways, so Meshy paints one pupil per view onto the same eyeball. Expect this on every generated animal with eyes. Contact sheets hid it, because each eye was only a few pixels wide.

1. Before any handoff open an unlit close-up of each eye, left and right, plus the front view. The eye must fill most of the picture. Never judge eyes from an overview.
2. Record the eye in assets/eyes.json as seen straight from the side, or "none" for animals without eyes. Then run `node tools/check-eyes.cjs --sheet <file.jpg> <slug>` and look at the sheet yourself. Exactly one pupil, one iris, one gaze.
3. Repair with `node tools/repaint-eyes.cjs <slug>`, check `<slug>=work/trials/<slug>/studio-eyes.glb`, then compare with the concept from both sides and the front.
4. `tools/model.cjs install` refuses studio models whose eyes are missing from the list or fail the check. Never bypass it. Repeat the check after changes to textures, animation and optimization.

A numeric pass does not replace looking. The first version of the check passed the seahorse, whose two dark pupils sat on a dark iris.

The same applies to every small or defining feature: coral tips, transparent ends, markings and undersides. Compare each at close range with the matching concept view, and correct differences or list them as open. Do not present a model as matching from an overview.

Order of the local steps: prepare-studio, match-colors, paint-fixes, finish-concept or split-membranes, repaint-eyes, install. Every cut between a solid and a clear part must share its edge points (`tools/repair-fins.cjs`). Then run `node tools/check-cracks.cjs <slug>:<stage>` on each stage and compare with the version before. Draw fins with their real one-sided material. A scan with two-sided fins missed the surgeonfish's tail gap.

## Mandatory fin continuity gate

**Visual acceptance is an independent check.** The giant puffer passed body tests while visible lines cut across its dorsal and anal rays. Study the [owner screenshot and failure criteria](../../../docs/FIN-CHECKS.md#visual-acceptance) before evaluating fins. Inspect each textured fin at high magnification yourself. A small contact sheet, a clean mask or matching boundary edges cannot establish visual continuity. Record visual evidence separately from automated results. Resolve technical defects before asking the owner to judge artistic direction.

Use the [fin audit runbook](../../../docs/FIN-CHECKS.md) before every handoff. Run the following checks separately and preserve evidence for each version.

1. Establish an unposed baseline before rigging. Compare the studio mesh, rig bind pose and animation frame zero. Inspect attachments, cap overlap, seam weights and the membrane between rays on each fin.
2. After animation export, check the whole loop at native sample frequency or higher, including the wrap and interpolation around failures. For supported GLBs use `node tools/fin-audit.cjs <character slugs>` with the correct stage. Compare isolated web, visible web over skin and combined silhouette. Keep separate body-only topology and marked-fin depth checks. An opaque trunk can coexist with a detached near fin.
3. Repeat on the actual optimized export and in the delivery renderer. Inspect front, rear, both sides, above, below, oblique and edge-on with motion on and off, real materials and high contrast. Test all clips, morphs and slow playback. Resolve even single-frame flags in close-up and at game size. Check for cuts reaching the silhouette, alpha seams and flicker manually.
4. Save matched before/after evidence and reviewed hashes. Include original-22 overhead 4.00 s, original-11 overhead 3.20 s and original-21 overhead 0.60 s plus adjacent frames when those fish or their shared processing change. Preserve prior reports and approvals. Withhold technical sign-off for unresolved gaps, incomplete coverage or unexplained diagnostic failures. State exactly what remains unverified.

## V2 backup and handoff

Before every model change use [versioned staging and restoration](../../../docs/WORKFLOW.md). Never overwrite an active model directly. Require a verified pre-change copy and abort on backup failure. Validate the body using scripts/check-body.cjs with mesh index 0. Save matched visual evidence under docs/evidence. Verify the actual delivered bytes, motion, game performance and remaining limitations before sign-off.
