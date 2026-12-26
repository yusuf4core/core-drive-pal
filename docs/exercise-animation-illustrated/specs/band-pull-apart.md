# Band pull-apart

Clip `band-pull-apart` (22 December 2026). For bodyweight plans with the optional resistance band. Nothing is anchored.

## Sources
- [Band Pull-Apart, Muscle and Strength](https://www.muscleandstrength.com/exercises/band-pull-apart): band at shoulder height, arms straight but not locked, hands about shoulder width apart, palms down; pull until the band reaches the chest.
- [Fukunaga et al. 2022, Band Pull-Apart Exercise: Effects of Movement Direction and Hand Position on Shoulder Muscle Activity, Int J Sports Phys Ther (PMC8975561)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8975561): 10 men; the posterior deltoid and upper trapezius were most active palm down, the infraspinatus and lower trapezius palm up.
- [Best rear delt exercises, BarBend](https://barbend.com/best-rear-delt-exercises/).

These were read as search summaries on 22 December 2026, not page by page.

## Where sources disagree
- Palm down (Muscle and Strength; most posterior deltoid) or palm up (more lower trapezius). Chosen: palm down.

## Start position
Standing tall, feet hip width. Arms out in front at shoulder height, elbows almost straight, fists about shoulder width apart, palms down, the band just taut.

## End position
Arms open to the sides, still near shoulder height, elbows with the same slight bend, the band across the chest. Shoulder blades together, shoulders down, ribs down.

## Camera
Front three-quarter, azimuth 30, elevation 12: the band, both arms and the chest all show.

## Common faults
- Bending the elbows to finish the rep.
- Shrugging, or leaning back.
- Letting the band snap back.
- A frayed band: check it before every session.

## Primary muscles
rear deltoid, upper back, trapezius

## Confidence
Medium. The shape is sourced; the angles are derived.

```pose-rules
{
  "camera": {"view": "front three-quarter", "azimuth": 30, "elevation": 12, "why": "Shows the band meeting the chest and both arms opening level."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 60, "elevation": 8, "why": "The whole band shows, short at the start and stretched across the chest at the end, and reads level. From behind the body hid the band; from higher up it looked diagonal (independent review, 26 December 2026)."},
  "symmetric": true,
  "middle": false,
  "muscles": ["rear deltoid", "upper back", "trapezius"],
  "start": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [155, 180], "shoulder": [75, 100], "spine": "neutral"},
  "end": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [155, 180], "shoulder": [75, 100], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["fists 6 degrees below shoulder level", "all angle ranges are derived, not measured"]
}
```

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 22 December 2026, against Best Rear Delt Exercises (BarBend); Band Pull-Apart Exercise: Effects of Movement Direction and Hand Position on Shoulder Muscle Activity (PMC8975561)
Issues:
- Both, end: the working muscles are almost invisible. Only a sliver of purple shows on the man and stray specks on the woman. Use a rear or rear three-quarter view, or add one, so the rear deltoids and upper back show. (BarBend: works the rear delts; PMC8975561: posterior deltoid and trapezius active)
- Woman, start and end: small stray purple specks by the neck, upper chest and waist. Remove them. (visual fault, no source needed)
Notes: The form is right: tall stance, palms down, arms near shoulder height with soft elbows, hands about shoulder width at the start, arms wide and band close to the chest at the end. The Muscle and Strength page refused to load (403). The PMC text does not describe exact arm positions, so form was judged mainly against BarBend.
Notes: No coach's correction note for this one.
