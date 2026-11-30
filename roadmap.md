# 4Core gamification and social: part 1

## Typography
- [x] Load Saira and Geist from Google Fonts and remove Coolvetica, Bebas Neue and Inter
- [x] Update shared type helpers, data numerals and celebration-only OCR-A use

## Navigation and Squad
- [x] Replace mobile Coach tab with Squad and add Squad to desktop navigation
- [x] Add streak chip to the shared header and remove the avatar
- [x] Add Squad with League, Friends, Challenges, You card, XP and badges placeholder

## 4 Cores
- [x] Add exact nested HexCores with light and dark colours, animation and accessible labels
- [x] Calculate Energy, Performance, Hydration and Recovery from existing app data
- [x] Rebuild Today in the new order with core detail links
- [x] Add water and recovery sheets
- [x] Add once-a-day perfect-day celebration, +50 XP, streak state and demo control

## Responsive and verification
- [x] Add bottom tabs below 600px, side rail at 600px, full sidebar at 1200px
- [x] Add foldable-safe card grids, dashboard layouts and centred dialogs at 600px
- [x] Test core rules and existing smoke flows
- [x] Test light and dark at 390x844, 412x915, 673x841, 820x1180, 1180x820 and 1440x900
- [x] Check console, build log, typography, overflow, touch targets and commit

## Test results
- 5 core-rule unit tests pass.
- 120 screen audits pass across 10 routes, 6 viewport sizes and 2 themes with no overflow, visible text below 13px, undersized targets or console errors.
- Water and recovery sheets, Squad segments and badges, rest-day logging, custom water, notifications, scan points and perfect-day flows pass.
- Perfect-day XP is granted once per day. The celebration covers the full viewport and does not repeat on reload.
- Saved v7 data migrates to v8 with existing points, logs and personalisation intact.
- Preview build is OK.
