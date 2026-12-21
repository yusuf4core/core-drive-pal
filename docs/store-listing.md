# Store listing

Copy for the App Store and Google Play listings. Only the parts that are decided are here; the rest of the listing
(subtitle, description, keywords, screenshots) is still to write.

## Free for everyone

The spec (v2, Pricing) says the listing and onboarding both say this. Onboarding shows the same lines on the plan
screen (`packages/core/src/free-forever.ts`). `packages/core/tests/free-forever.test.mjs` fails if the two drift apart.
Never say “forever” in member-facing copy: the same test checks every language file and the list below.

Free for everyone
- Barcode scanning
- All logging: food, water, workouts and runs
- Generated and custom plans
- The workout logger
- Friends, groups and leagues

These are never behind a paywall.
