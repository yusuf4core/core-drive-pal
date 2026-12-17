# Diamond push-up

Status: **needs coach review**. Clip id: `diamond-push-up`. Bodies: male and female.
Evidence: two measured studies of hand position (Cogley 2005 and Youdas 2010, according to PubMed, abstracts only), ACE’s push-up page for the shared technique, and one news article posted by ACE for the hand shape. No technique page for this exercise could be read. Treat the hand position as the part most in need of a coach.

## Positions

- **Start:** hands together under the upper chest, turned in so the thumbs and first fingers make a diamond. Arms straight but not locked. One line from head to heels, on the toes, legs straight.
- **Descent:** the body lowers as one piece. Elbows bend back and stay near the body.
- **Bottom:** chest just off the hands’ floor (5 cm in the clip).
- **Press:** push the floor away until the arms are straight but not locked.

## Bar or hand path

The hands and toes do not move. The shoulders travel down and slightly forward, then back.

## Tempo

1.6 s down, 0.2 s at the bottom, 1.1 s up, 0.4 s at the top. Loop 3.3 s. Every move eases in and out. Lowering is never faster than lifting. None of the sources gives a tempo; this is the push-up clip’s.

## Breathing cue points

- In on the way down (frame 0 to 1.6 s).
- Out on the press (from 1.8 s).

None of the sources gives a breathing cue for this exercise. This is the general rule in the NSCA text, as in the push-up spec: breathe out through the hardest part and in on the way back.

## Common faults the clip avoids

- Hips sagging.
- Hips piking up.
- Head dropping or craning.
- Half reps.
- Elbows flared straight out.

## On these characters

- **How close the hands are.** Both studies compared a narrow base with shoulder width and a wide base, and found more triceps activity with the narrow base. Their abstracts do not say how narrow. The article ACE posted describes the diamond of thumbs and first fingers under the upper chest, and that is what the clip draws. The hands are turned in 42° and sit 3.4 cm (him) and 3.6 cm (her) apart, close enough to read as together at app size without the fingers passing through each other.
- **The hand rule changed.** The first draft asked for the wrists within 0.6 of the distance between the shoulder joints. Hands 17 to 19 cm long, turned in until the fingertips meet, cannot do that on either body: he measures 0.8 and she 0.9. The rule now measures the gap between the hands (0 to 5 cm) and asks only that the wrists are inside the shoulders. That is a rule changed after a clip had failed, and it is yours to accept or reverse.
- **Depth.** As the push-up: 5 cm short of the floor. The depth rule takes the nearer of the chest and the head, as for the two box push-ups.
- **Even elbows.** One hand sits about 1 cm further towards the feet than the other, so both elbows reach the same angle at the top. On the push-up the same correction is made sideways; with the hands together, sideways changes the reach too little.
- **Elbows.** ACE’s push-up page allows a flare and gives the tucked version as easier on the shoulders. The article describes the classic push-up with the elbows tight to the body. The clip keeps them well inside 60° from the trunk.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 180 to 180 | 179 to 180 | 170 to 180, every frame |
| Arms straight at the top: elbow | 4.7 to 5.3 | 4.9 to 5.2 | 0 to 12 at top |
| Elbows bend to a right angle or more at the bottom | 118 to 120 | 121 to 123 | 90 to 130 at bottom |
| Chest or head just off the surface under the hands at the bottom (cm, the nearer of the two) | 5.0 | 5.0 | 2 to 8 at bottom |
| Head and chest clear of that surface (cm) | 5.0 to 23 | 5.0 to 24 | 2 to 999, every frame |
| Elbows not flared at the bottom (° between upper arm and trunk) | 29 to 30 | 36 to 36 | 0 to 60 at bottom |
| Hands under the chest at the top (cm towards the feet from the shoulder joints) | 9.4 to 11 | 8.5 to 10 | 2 to 20 at top |
| Hands together: gap between them (cm) | 3.4 to 3.4 | 3.6 to 3.6 | 0 to 5, every frame |
| Wrists inside the shoulders (hand width / shoulder width) | 0.8 to 0.8 | 0.9 to 0.9 | 0.3 to 1.0, every frame |
| Hands stay put: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on their surface (cm, lowest point of the hands) | -0.2 to -0.2 | -0.2 to 0.2 | -0.6 to 0.5, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on their surface (cm, lowest point of the feet) | 0.0 to 0.0 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.4 to 9.5 | 0 to 20, every frame |
| Only hands and toes touch: trunk and legs clear of the floor (cm) | 5.0 to 15 | 5.0 to 14 | 2 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.1 s up | 1.6 s down, 1.1 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 96°/s (upperarm_twist_02_r, frame 76) | 108°/s (upperarm_r, frame 75) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Cogley RM, Archambault TA, Fibeger JF, Koverman MM, Youdas JW, Hollman JH. Comparison of muscle activation using various hand positions during the push-up exercise. *J Strength Cond Res* 2005;19(3):628-633. [PubMed](https://pubmed.ncbi.nlm.nih.gov/16095413/), [doi:10.1519/15094.1](https://doi.org/10.1519/15094.1). Abstract read.
- Youdas JW, Budach BD, Ellerbusch JV, Stucky CM, Wait KR, Hollman JH. Comparison of muscle-activation patterns during the conventional push-up and Perfect·Pushup exercises. *J Strength Cond Res* 2010;24(12):3352-3362. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20664364/), [doi:10.1519/JSC.0b013e3181cc23b0](https://doi.org/10.1519/JSC.0b013e3181cc23b0). Abstract read.
- ACE Exercise Library: push-up, for what the variation shares with it. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/). Read 17 December 2026.
- Digap E. What muscles do pushups work? Tips how to do them correctly. HealthNews, 15 February 2023, as posted in the ACE press room. [acefitness.org](https://www.acefitness.org/about-ace/press-room/in-the-news/8284/what-muscles-do-pushups-work-tips-how-to-do-them-correctly-healthnews/). Read 17 December 2026. A news article, not a technique page.
- ExRx refused the request, so its page was not read.
