# Push press (barbell, standing)

## Sources
- [The Push Press, CrossFit](https://www.crossfit.com/essentials/the-push-press): hip width stance, legs and hips extended, bar racked high on the shoulders, full grip just outside the shoulders, elbows down and out slightly in front of the bar; dip is a smooth, controlled shallow quarter squat with the torso vertical and weight toward the heels; drive through the heels with no pause at the bottom; the arms press only after the legs and hips fully extend; the bar passes very close to the face and finishes directly overhead. Faults: forward lean in the dip, no hip hinge, pressing early, pausing in the dip.
- [Push Press Points of Performance, TrainHeroic](https://www.trainheroic.com/blog/push-press-points-of-performance): bar at mid-chest in the rack, overhand grip just outside the shoulders with vertical forearms, elbows under and slightly in front of the bar, chest upright; dip straight down with a slight knee bend, torso upright, "don't dip so deep that it becomes a quarter squat"; drive hard, press as the knees straighten, head back as the bar passes the face, bar over the midfoot, do not re-bend the knees.
- [Push Press, BarBend](https://barbend.com/Push-Press): feet hip width, torso tall, upper back tight, bar on the front of the shoulders; elbows should not drop at all in the dip; dip to a quarter squat with the hips straight down a few inches and the chest up; extend ankles, knees and hips as the bar leaves the shoulders; the legs drive the bar past the head before the arms engage; finish with arms and legs straight overhead. Muscles: quadriceps, glutes, shoulders, triceps, core.
- [The push press: peculiarities and pitfalls, Breaking Muscle](https://breakingmuscle.com/the-push-press-peculiarities-and-pitfalls/): keep the abs and back rigid from dip to lockout and do not back-bend; drive close to the face in a narrow straight groove; no dip depth or angle given.

## Where sources disagree
- Dip depth: CrossFit and BarBend call it a quarter squat; TrainHeroic says a slight knee bend and not so deep that it becomes a quarter squat. Breaking Muscle gives no depth. Chosen: shallow, knees about 130 to 160 inside angle (10 to 50 degrees of bend), the middle of the two readings.
- Torso in the dip: CrossFit wants the hips pushed back slightly with the torso vertical; BarBend and TrainHeroic say hips straight down and chest up. Chosen: torso within a few degrees of vertical, a small forward lean allowed (to 10), hips down and a touch back.
- Grip and elbows: all agree on just outside shoulder width with the elbows in front of the bar. BarBend wants a relaxed open grip; the others a full grip. Chosen: full grip, elbows slightly in front.
- Head at lockout: TrainHeroic moves the head back as the bar passes then returns the neck to neutral; the others say only to keep the bar close to the face. Chosen: head neutral in all three stills.

## Start position
Standing tall in the front rack. Feet hip width, knees and hips straight (170 to 180), glutes and abdominals braced, neutral spine. Bar on the front of the shoulders just above the collarbones, over the midfoot. Grip just outside the shoulders, forearms close to vertical, elbows under and slightly in front of the bar, elbow bent about 35 to 75. Chest up, chin slightly drawn back.

## Middle position (the dip)
A short, straight-down dip. Knees and hips bend together to a shallow quarter squat (knee about 130 to 160, hip about 140 to 165), heels down, weight toward the heels, torso still upright (trunk -3 to 10). The elbows and bar stay where they were on the shoulders (elbow and shoulder unchanged from the start). The bar moves straight down with the body, still over the midfoot.

## End position
Locked out overhead. Knees and hips straight (170 to 180), arms straight with the biceps beside the ears (elbow 168 to 180, shoulder 160 to 180), bar over the midfoot and the back of the head, shoulders shrugged slightly into the bar. Trunk vertical, head neutral, no back arch.

## Camera
Side view, azimuth 90, elevation 5. The dip depth, the upright torso, the vertical bar path over the midfoot and the lockout all read in the sagittal plane.

## Common faults
- Leaning forward in the dip, bar drifting in front of the body.
- Dipping too deep (a squat) or pausing at the bottom.
- Pressing with the arms before the legs and hips finish extending.
- Re-bending the knees after the drive (turns it into a push jerk).
- Elbows dropping in the dip; bar sagging on the shoulders.
- Leaning back or arching the lower back at lockout.
- Bar looping out in front of the face.

## Primary muscles
quadriceps, glutes, anterior deltoid, triceps

## Confidence
Medium. Rack, dip direction, torso and lockout are agreed by four sources. The dip depth is disputed and no source gives an angle, so the knee and hip numbers for the dip are derived.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Dip depth, the upright torso and the vertical bar path over the midfoot are all sagittal."},
  "symmetric": true,
  "muscles": ["quadriceps", "glutes", "anterior deltoid", "triceps"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-7, 3], "elbow": [35, 75], "shoulder": [20, 60], "spine": "neutral", "load_fwd_cm": [-3, 8]},
  "middle": {"standing": true, "knee": [130, 160], "hip": [140, 165], "trunk": [-3, 10], "elbow": [35, 75], "shoulder": [20, 60], "spine": "neutral", "load_fwd_cm": [-3, 8]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "elbow": [168, 180], "shoulder": [160, 180], "spine": "neutral", "load_fwd_cm": [-5, 5]},
  "confidence": "medium",
  "coach_to_check": [
    "dip knee [130, 160]: CrossFit and BarBend say quarter squat, TrainHeroic says less; no angle in any source",
    "dip hip [140, 165]: derived from a quarter squat with the torso near upright",
    "dip trunk [-3, 10]: small forward lean allowed, derived",
    "start elbow 35 to 75 and shoulder 20 to 60: same geometric estimates as the overhead press rack",
    "trunk lean back to -7 at the start, as in the overhead press"
  ]
}
```

The "middle" block is the dip.
