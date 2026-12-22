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
  "symmetric": true,
  "middle": false,
  "muscles": ["rear deltoid", "upper back", "trapezius"],
  "start": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [155, 180], "shoulder": [75, 100], "spine": "neutral"},
  "end": {"standing": true, "knee": [165, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [155, 180], "shoulder": [75, 100], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["fists 6 degrees below shoulder level", "all angle ranges are derived, not measured"]
}
```
