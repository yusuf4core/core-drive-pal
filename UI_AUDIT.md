# UI and UX audit, December 2026

Walked on the iPhone 17 simulator with a seeded member (meals, workouts, an imported Strava run, friends), in light
and dark, at the default and the largest text size. Three passes, each item marked with the skill that flagged it.

## Which skills were used, honestly

- **/ui-ux-pro-max**: loaded in the first pass, but its search tool and checklists were not run then; its priority
  table was used from the skill text alone. In the second pass its `references/quick-reference.md` and
  `references/pro-rules.md` checklists were read and applied. Item 3 of the Low list (raw hex) is its anti-pattern
  “Raw hex in components”, word for word.
- **/emil-apple-design**: loaded and used. It has no tools or reference files to run, so its guidance was applied from
  the skill text (press on touch-down, springs, reduced motion, materials, typography).
- **/apple-design**: the third pass, below. The plugin carries only its curated `liquid-glass.md`, not Apple’s HIG
  pages, so the other citations name the page and heading from Apple’s guidelines without being checked against the
  page text, as the skill asks you to say.

In the first two tables, “Flagged by” is as recorded at the time. In the Low list it was added afterwards, by which
skill’s rule the item matches.

## High (fixed)

| Screen | Issue | Flagged by | Fix |
| --- | --- | --- | --- |
| Fuel | Carbs and fat bars under 3:1 non-text contrast (light 2.81 and 1.71, dark fat 2.73) | ui-ux-pro-max | New grey tokens: light 5.1 and 3.45, dark 7.17 and 4.22 |
| Train | At the largest text size the “55 min · Medium session” pill runs off the card | both | The header row wraps |
| Logger | View toggle, Start and Add set are 36pt with no extra hit area | both | 44pt, or hit slop to 48pt |
| All | Loading shows spinners where content has a known shape | emil-apple-design | Skeletons (Part B) |

## Medium (fixed)

| Screen | Issue | Flagged by | Fix |
| --- | --- | --- | --- |
| All | Press feedback is an opacity change at five different values (0.6 to 0.85), and only on release | emil-apple-design | One `PressableScale`: 0.97 scale in 120 ms on press-in, dims instead with Reduce Motion. Buttons, cards, icon buttons, 4 Cores tiles |
| Train | Today’s session card is pure black: in dark mode its edge disappears | ui-ux-pro-max | Hairline border in dark |
| Squad | A post’s open area had a hint but no label for VoiceOver | ui-ux-pro-max | Labelled with the post title |
| Workout (imported) | An imported run shows “Set 1 · 31 min” | emil-apple-design | No set list for imports (on the health imports branch) |
| Logger | “Add set” had no label naming the exercise | ui-ux-pro-max | “Add a set to {exercise}” |

## Low (for you to pick from)

1. **Fixed** (promoted, commit 5c37a8d). ui-ux-pro-max (touch and safe areas). The floating + button covered content
   at the largest text sizes (the Recovery tile on Today). At accessibility sizes the 4 Cores tiles go to one column
   and every tab screen keeps a side lane clear of the button; the bottom room was already there.
2. **Fixed** (promoted, commit 1ecead4). emil-apple-design (typography). Section headers in sentence case
   everywhere (“Up next”, “Copy yesterday”), one `section` text style, and marked as headings for VoiceOver.
3. **Fixed** (promoted, commit 7cdaa6a). ui-ux-pro-max (“Raw hex in components”). Every colour in screens and
   components now comes from `src/ui/tokens.ts`. `tests/raw-hex.test.ts` fails on any raw hex outside that file.
4. ui-ux-pro-max (feedback). Connected apps: an app with no sync yet shows no “Synced” line. “Not synced yet” would be
   clearer.
5. emil-apple-design (materials). Profile uses the custom back-button header, Settings screens too, while tabs use the
   native large title. Fine as is, but the native header would give the glass bar and the swipe-back title for free.

## Brand suggestions only (not changed)

- **Accepted** (commit 7a5ee83). ui-ux-pro-max (contrast). Energy orange #D45A00 on white is 3.99:1 and Recovery
  green 4.17:1. Text now uses `coreText`: light Energy #B84E00 (5.09 on white, 4.67 on the page) and Recovery
  #1A7A3A (5.40, 4.95). Dark mode text already passed (4.68 to 10.76) and is unchanged. Rings and icons keep the
  original colours. `tests/text-contrast.test.ts` checks every pair.
- emil-apple-design. The launch now draws the 4 like a pen (see Motion below).

## Third pass: /apple-design (Apple’s Human Interface Guidelines)

Every tab and the screens they open, in light and dark, at the default and the largest text size, with Bold Text,
Increase Contrast, Reduce Transparency and VoiceOver. Ranked the same way. High and Medium are fixed.

### High (fixed)

| Screen | Issue | Guideline | Fix |
| --- | --- | --- | --- |
| All | Bold Text did nothing: every weight is fixed in the font name, so iOS could not make text heavier | `accessibility.md › Vision`, `typography.md › Supporting Dynamic Type` | With Bold Text on, every Geist and Saira weight steps up one (`BOLDER_FONT` in core). Commit e648bfa |
| All | Increase Contrast did nothing: muted text and hairlines stayed light | `accessibility.md › Vision`, `color.md › Contrast` | Darker muted text, stronger borders and tracks with Increase Contrast on (`increasedContrast` tokens). Commit e648bfa |
| All | Toasts with an action (Undo) closed after 5 s, often before VoiceOver had read them, and were never announced | `voiceover.md`, `accessibility.md › Interactions` | Toasts are announced. With VoiceOver on, a plain toast stays 8 s and a toast with an action stays until dismissed; the escape gesture closes it (`toastDuration` in core). Commit e648bfa |
| All | Section headers were not headings, so VoiceOver’s rotor could not jump between them | `voiceover.md`, `typography.md` | `accessibilityRole="header"` on section and heading text. Commit 1ecead4 |
| Today | At the largest text sizes the + button covered the Recovery tile | `layout.md › Guidelines`, `liquid-glass.md › Review checklist` | One-column tiles and a clear side lane. Commit 5c37a8d |

### Medium (fixed)

| Screen | Issue | Guideline | Fix |
| --- | --- | --- | --- |
| Core detail | Energy and Recovery text under 4.5:1 in light mode | `color.md › Contrast` | Text-only core colours. Commit 7a5ee83 |
| All | Uppercase tracked section headers read as shouting and are harder to read at large sizes | `writing.md`, `typography.md` | Sentence case. Commit 1ecead4 |
| All | Colours hard-coded in screens can drift from light, dark and Increase Contrast | `color.md › Best practices`, `dark-mode.md` | All colours from tokens, with a test. Commit 7cdaa6a |

### Checked, nothing to change

- Reduce Transparency: every glass surface (tab bar, + button, headers) is native Liquid Glass, which turns frosted
  by itself. No custom blur to adjust. `liquid-glass.md › Review checklist`.
- Glass stays on the floating layer only (tab bar, + button, bars), never on content. `liquid-glass.md`.
- Reduce Motion: every animation has a still or cross-fade (from the second pass). `motion.md`.
- Tab bar: four single-word tabs, native, never hidden. `tab-bars.md`.

### Low (for you to pick from)

1. Icons inside text rows (tile icons, list chevrons) stay the same size at the largest text sizes. Scaling them
   with the text would keep the balance. `typography.md › Supporting Dynamic Type`, `icons.md`.

### Brand (suggestions only, not changed)

- None beyond the earlier brand items: this pass found nothing brand-related to change.

## Motion and loading (Part B)

All motion runs on the UI thread (Reanimated 4), uses the tokens in `apps/mobile/src/ui/motion.ts`
(120 to 320 ms, strong ease-out) and turns into a cross-fade or a still with Reduce Motion.

- Launch (redone twice): a new launch mark, used only here. The 4 floats in a pointy-top hexagon, the same way up as
  the 4 Cores rings, at 57% of its height and centred on its ink (the centre of its filled area). The hexagon’s
  line is as wide as the 4’s strokes. One line joins them: the 4’s upright carries straight on past its tip to the
  exact middle of the hexagon’s upper-right edge (chosen from three stills; a diagonal-to-corner or stem-to-corner
  join cannot land exactly with the 4 centred).
  - The drawing: the splash’s 4 slides 12 pt into place and dims to a guide, a thin pen traces its outline from the
    foot of the upright, round and back, then carries on as a full-width line up the upright, out to the hexagon and
    round, closing at the join. The 4 fills as the line leaves it. A short glow, then a fade into Today: 1.18 s in
    all, with Today loading underneath.
  - Reduce Motion: the splash’s 4 fades out and the finished mark fades in. Those two fades always run: Reanimated
    skips timing animations under Reduce Motion by default, which had made the cover vanish at once.
  - The geometry is `launchMark` in `packages/core/src/launch-mark.ts`, with tests. The app icon and logo files are
    unchanged.
- Skeletons in the shape of Today, Fuel meals, the Squad feed, the league table, Profile and chat.
  Pull to refresh on Profile (the other live screens already had it).
- Rings fill on load and on change. A core closing on screen sends a band of light out from its ring,
  and waits until the Log sheet has gone. All four closing adds confetti and a success haptic.
- Press-scale on buttons, cards, icon buttons, the 4 Cores tiles and the + button.
- Segments slide their pill with a selection tick.
- Sets, meal items and drinks rise in when added and fade when removed; the rest close up.
  Chat messages push the others up smoothly.
- The 4 Cores percentages and kcal left count up; the kcal ring fills with them.
- Sheets are native form sheets, so they already spring and follow the finger. Not rebuilt.
- Milestones keep their existing big moments (level up, league promotion, badges, PRs). Checked the league
  promotion on the simulator.

Today loading was checked with the cache cleared: the tile numbers show placeholder bars and the rings bare tracks
for about half a second. Next up is already filled, because the plan loads before the launch cover lifts.

Not checked here: frame rates on a real iPhone and on Android. The simulator is not a performance
environment and there is no Android toolchain on this Mac.
