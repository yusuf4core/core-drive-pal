# 4Core gamification and social: part 3 (social)

## Pure social rules and store
- [x] Create `src/lib/fc/social.ts` (friends, contacts demo, requests, feed + privacy filtering, reactions, report/block, challenges, train together, crews, 16+ age gate, 1/day push & 1/hr reaction batch rules)
- [x] Update `src/lib/fc/game.ts`, `src/lib/fc/notifications.ts` and `src/lib/fc/store.ts` (v10 migration, Jake seed: 6 friends, 1 incoming request, live duel + collapsed history, Cambridge Lifters 12-member crew, wallet items, 5 social demo controls)

## Screens and components
- [x] `AddFriendsSheet.tsx`: Contacts (explainer -> permission -> Add/Invite), Search username, My QR code, Share invite link
- [x] `SocialSheets.tsx`: Friend profile (with Report & Block), Create challenge, Train together, Crew view (with partner badge slot)
- [x] Update `Squad` (16+ gate, League/Friends/Challenges/Crews, 600px+ side-by-side list & detail), `Today` (live challenge card only when live), `Train` (Train together), `Rewards` (Points/Wallet/Offers/Foundation with Claim & Redeem), `Profile` (social notifications + 5 demo controls)

## Verification
- [x] Unit tests for social privacy/block filtering, challenges XP (no points), crew streak half-threshold, under-16 lock, push daily cap & reaction hourly batch (6/6 social + 6/6 game + 5/5 cores pass)
- [x] Browser audit at 390x844, 673x841 and 1180x820 in light and dark across all social flows (all passed, 0 console errors, 0 overflow, 0 text below 13px)
