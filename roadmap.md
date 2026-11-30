# 4Core gamification and social: part 2 (game layer)

## Core game engine
- [x] Pure `src/lib/fc/game.ts` with XP events, caps, idempotency, 24h guard, levels, streaks, freezes/repairs, milestones, quests, badges and leagues
- [x] Store integration (v9 migration, Jake seed: L12 Contender ~7,000 XP, 23d streak / best 31, 1 freeze, 9 badges, Gold 6th, 2/3 quests)
- [x] XP toast merger (2s above tab bar, merges within 5s) and celebration queue (max 1 full-screen per session)

## Screens and flows
- [x] Streak screen (`/streak`) linked from header chip with month calendar, freeze buy (100 pts), repair (200 pts / 48h / monthly) and milestones
- [x] Today updates: compact quest strip + Quests sheet, evening recap card (21:00), missed-day freeze/repair card, progressive disclosure intros
- [x] Squad: You card (level, title, XP bar, streak, badge count, Profile gear), League (30 users, 6 tiers, promo/demo bands, Sunday results), Friends, Challenges (daily, weekly, community Foundation) and hexagon Badge grid
- [x] Rewards wallet milestone items + Privacy and sharing in Profile + 6 new Demo controls
- [x] Streak-at-risk 19:00 push opening Quick log with quickest options first

## Verification
- [x] Unit tests for XP caps, idempotency, 24h cutoff, scan = 0 XP, levels, streaks/freezes/repairs, leagues (6/6 game tests + 5/5 4 Cores tests pass)
- [x] Browser audit at 390x844 and 1180x820 in light and dark across all new and existing flows (all passed, 0 console errors, 0 overflow, 0 undersized text)
