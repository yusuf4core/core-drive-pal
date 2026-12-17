# Neutral-grip pull-up

Status: **needs coach review**. Clip id: `neutral-grip-pull-up`. Library id: `neutral-pullup`. Bodies: male and female.
Evidence: one short written description (StrengthLog, a commercial app’s exercise page) and one measured study of
muscle activity across grips (Dickie 2017, abstract, found through PubMed). Two other pages found (Fitbod, Mirafit)
refuse automated reading. Builds on `specs/chin-up.md` and the pull-up spec: the same hang, rise, legs and tempo.

## Positions

- **Start:** hanging from two parallel handles, palms facing each other, about shoulder-width apart. Arms fully
  extended. Legs together, a little bent, feet off the floor.
- **Pull:** chest up, elbows close to the body, until the chin is over the handles.
- **Top:** a short pause, chin above the handles.
- **Lower:** with control until the arms are fully extended again.

## Bar or hand path

The hands do not move. The body rises between the handles and a little behind them, so the face clears.

## Tempo

1.2 s up, 0.3 s at the top, 1.8 s down, 0.5 s hanging. Loop 3.8 s. Every move eases in and out. Lowering is never
faster than lifting. StrengthLog says only “with control”: these are the chin-up clip’s numbers.

## Breathing cue points

- Out on the way up.
- In on the way down.

This is the general rule from the NSCA text, as in the pull-up and chin-up specs. StrengthLog says the opposite
(breathe in pulling up, out lowering). For the coach to decide.

## Common faults the clip avoids

- Kipping or swinging.
- Stopping short of a full hang at the bottom.
- Chin not reaching the handles.

## On these characters

- **How high.** StrengthLog allows chin over the bar or bar to the upper chest. The clip does the first.
- **Handle spacing.** “About shoulder-width”: the handles sit over the shoulder joints.
- **The station** is a plain one in the kit’s style: a beam in front of the lifter and above the hands, with two handles
  hung from arms that run back from it. No real station was copied.
- **Elbow range, drift behind the handles and legs** are the chin-up’s. Dickie 2017 found muscle activity over a full
  repetition much the same across overhand, underhand, neutral and rope grips, except the middle trapezius, which
  worked harder overhand than neutral. It gives no positions.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Full hang at the bottom: elbow | 2.2 to 2.3 | 2.3 to 9.4 | 0 to 15 at hang |
| Chin clears the handles at the top (cm above the top of the handles) | 3.0 | 3.0 | 0.5 to 12 at top |
| Neutral grip: palms face each other (° from facing straight in) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 25, every frame |
| Handles about shoulder width apart (handle width / shoulder width) | 1.0 to 1.0 | 1.0 to 1.0 | 0.85 to 1.25, every frame |
| Elbows close to the body at the top, not flared (cm outside the shoulder joints) | 3.8 to 3.9 | 3.3 to 3.3 | -8 to 8 at top |
| No kipping: hip angle change | 4.8 | 5.2 to 5.2 | at most 10 |
| No swinging: trunk angle change | 8.2 | 7.8 | at most 15 |
| Head and body stay clear of the beam (cm) | 34 to 52 | 37 to 50 | 0.5 to 999, every frame |
| Head passes between the handles and their arms without touching (cm) | 12 to 99 | 6.6 to 99 | 0.5 to 999, every frame |
| Feet off the floor (cm) | 7.0 to 68 | 10 to 67 | 5 to 999, every frame |
| Hands stay put on the handles: knuckle drift (cm) | 0.2 | 0.0 | at most 1.5 |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.6 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 7.0 | 10 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 280°/s (upperarm_twist_01_l, frame 25) | 284°/s (upperarm_twist_01_r, frame 19) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- StrengthLog. [Pull-ups with a neutral grip](https://www.strengthlog.com/pull-ups-with-a-neutral-grip/). Read 17 December 2026. A commercial page. Neutral grip about shoulder-width, chest up, pull until the chin is over the bar or the bar touches the upper chest, lower with control to fully extended arms.
- Dickie JA, Faulkner JA, Barnes MJ, Lark SD. Electromyographic analysis of muscle activation during pull-up variations. *J Electromyogr Kinesiol* 2017;32:30-36. Found through PubMed, abstract read. [DOI](https://doi.org/10.1016/j.jelekin.2016.11.004)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Breathing rule. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
