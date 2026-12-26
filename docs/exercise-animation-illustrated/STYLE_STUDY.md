# Style study and sources: the muscle-map figures

December 2026. For the redesign asked for after the review of all 71 exercises. Six exercises are the pilot: back
squat, bench press, Romanian deadlift, push-up, lateral raise and lat pulldown.

## What was looked at

<https://www.hevyapp.com/exercises/>, in Chrome, December 2026, by eye only. Optional cookies were
declined. Nothing was downloaded, saved, traced, measured or copied, and none of its images, videos or models are used
anywhere in our pipeline.

## What we take from it

General points about what makes an exercise picture easy to read. The drawing is our own.

| What reads well there | What we do |
| --- | --- |
| A pale, neutral body with clear lines between muscles | Every muscle is a flat region in the muscle map’s own neutral, with one line width everywhere |
| One strong accent, on worked muscles only | The muscle map’s “trained” purple for primary; its light lilac, softened towards resting muscle, for secondary. The same meaning in light and dark |
| Fingers visibly closed round the bar | A grip worked out from each hand’s own size: four fingers one way, the thumb the other |
| Plain, dark equipment on an empty background | Flat charcoal equipment (light grey in dark mode), no scenery |
| Three-quarter views when the side view hides the muscle | All six have a camera of their own for these figures. The lat pulldown is seen from behind and to the side, so the lats and the bar both show |
| Start and end both shown | Unchanged: our two stills and the crossfade |

## What we do not take

Their figures, faces, poses, colours, shading, line work, layouts and motion. Our colours come from our own muscle
map, our poses from our own specs and both coach reviews, our cameras from which of our regions each view shows.

## Where the muscle shapes and colours come from

The in-app muscle map is the only source. `tools/muscle_map_export.ts` reads it out of the app into
`tools/muscle-map.json`; nothing is retyped.

| What | Read from |
| --- | --- |
| Regions and names | `packages/core/src/muscle-regions.ts`, `MuscleZone` in `exercises.ts` |
| Colours | `packages/core/src/muscle-colours.ts` |
| Shapes | `react-native-body-highlighter`, the package the map draws |
| Primary and secondary | Each exercise in `packages/core/src/exercises.ts`, weighed as the map weighs them |

`tools/tests/muscle-map.test.ts` runs with `bun test` and fails if the app’s map and the figures ever differ.

The map is a flat front and back drawing. `tools/figure_regions.py` wraps those shapes round the body by landmarks
(collarbone, chest, navel, knee, elbow, wrist), eases the borders over 14 mm and draws the lines again at 4 mm. Down the
sides, where the front and back drawings meet, the shapes are only as exact as a flat map allows.

One correction, approved by Yusuf on 26 December 2026 and in the app on the PR 74 branch: the app’s female back draws the lats in to the spine, its male back does not.
`tools/map_proposal.py` holds six corrected shapes, and the figures are painted from them. `tools/muscle-map.json` stays an
exact copy of the app.

Heads are one smooth form with the hair painted on as a flat shape (`tools/figure_head.py`), in the same style as the
muscles. The app’s map has no colour for hair, so its grey is ours. Traps and inner thighs have no zone of their own in the
app, so they are coloured only where the map gives them full weight.

## Every source, with its licence

| Source | Used for | Licence |
| --- | --- | --- |
| 4Core muscle map (this repository) | Regions, names, colours, which muscles work | Our own |
| react-native-body-highlighter 3.2.0, Hicham Elabbassi | The outlines of the regions | MIT, notice in `apps/mobile/THIRD_PARTY_NOTICES.md` |
| MakeHuman base mesh, shape targets and `game_engine` rig | Both bodies and their skeleton | CC0 |
| MakeHuman `shoes06` | Shoes, made rigid with a flat sole | CC0 |
| Hair, bars, plates, benches, dumbbells, machine | Made in our own code | Our own |
| hevyapp.com | Style reference by eye only | Nothing used |
| Gray’s Anatomy plates and other CC0 anatomical models | Allowed, not needed, not used | None |
| Meshy | Not used for these figures | None, 0 credits |

Why no Meshy: the faults were in the skin weights, joints and grips. A generated mesh has uneven loops that bend worse,
and fused fingers. The CC0 body has clean loops and real, separate fingers.
