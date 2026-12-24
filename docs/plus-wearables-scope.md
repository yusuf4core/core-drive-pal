# 4Core Plus: Whoop and Oura scope

Status: scope only. Nothing is built, no account is open and no terms are accepted. The owner asked for “scope them
(API access, approval needed, effort) and add to the plan; build behind the Plus flag only after I approve the scope.”

Researched on 24 December 2026 from each company’s developer documentation and API terms (sources at the end). Where
a page could not be read, the statement is marked **(unverified)** and rests on memory or on a third-party write-up.
This is not legal advice. The API terms quoted here change often: read the live versions before accepting them.

## Summary

| | Whoop | Oura |
| --- | --- | --- |
| API | API v2 (v1 is gone). OAuth 2.0 authorisation code with a client secret, no PKCE in the docs. Scopes for recovery, cycles (strain), sleep, workouts, profile and body. Webhooks (IDs only) for recovery, sleep and workouts. 100 requests a minute, 10,000 a day per app. | API v2 (v1 is gone, personal tokens gone since December 2025). OAuth 2.0 authorisation code with a client secret, PKCE recommended. Scopes: `daily`, `heartrate`, `workout`, `spo2`, `session`, `tag`, `personal`, `email`, `heart_health`. Webhooks for every data type. A free sandbox with fake data. |
| Readable | Recovery score (0 to 100), HRV (RMSSD), resting heart rate, SpO2 and skin temperature (4.0 bands), sleep stages and performance, day strain, workout strain. | Readiness score and contributors, temperature deviation, sleep stages, average HRV, lowest heart rate, SpO2, stress, resilience, cardiovascular age, VO2 max, workouts, activity. |
| Approval | Self-serve sandbox for 10 members. Then a manual review per tier (100, 1,000, 5,000, unlimited), each needing half the current tier connected. No fee today. | 10 users until Oura approves the app, then no limit. No fee today. Criteria and timing not published. |
| Member needs | A Whoop account, in practice a paid Whoop membership **(unverified)**. | An Oura account. Gen3 and Ring 4 owners need an **active Oura Membership**, or the API returns nothing. |
| Charging for it | Allowed for “functionality not provided by the WHOOP Platform”. Reselling Whoop’s own content is not. | **Not allowed without Oura’s prior written consent** (API Agreement 4(a)(xiii)). |
| AI coach (OpenAI) | Not banned outright. Needs explicit opt-in to share with a third party, and no training. | **Banned** through the API (4(d)): data may reach a model only through Oura’s own MCP server. |
| Storing it | No “permanent copies” and no building databases (4.2(2)). Delete on termination. | Only as long as “strictly necessary”. Delete within 72 hours of a member’s request. |
| Owner’s steps | Whoop account, developer team and app, accept API terms, paste the secret, 5 test members, tier request. | Oura account, developer app, accept the API Agreement, paste the secret, written consent to charge, approval request. |
| Effort | About 8 builder-days on its own. | About 6 builder-days after Whoop (about 8 on its own). |
| Main risk | Terms forbid a stored database of Whoop data; we would keep a short rolling window only. | The terms forbid both the paywall and the AI coach unless Oura agrees in writing. |

Recommendation in one line: build Whoop first, as a Plus feature, with no AI coach use and no social use. Hold Oura until
Oura gives written consent to charge for it, or ship Oura free.

## What the owner is asked to approve

Pick one option. Each holds the same safety rules (listed after the options).

1. **Whoop now, Oura after written consent (recommended).** Build Whoop behind the Plus flag (about 8 builder-days).
   The owner writes to Oura’s API support for consent to charge. Oura starts only once that consent is in writing.
2. **Whoop in Plus, Oura free.** Build both (about 14 builder-days). Whoop is a Plus feature; Oura is a free connection
   like Strava and Google Health, so 4(a)(xiii) does not bite. Plus can still use Oura data for Plus-only 4Core features
   only if Oura agrees; until then, nothing Oura feeds sits behind the paywall.
3. **Both free, no Plus.** Build both as free connections (about 14 builder-days). Lowest terms risk, but nothing for
   Plus. Whoop’s data still cannot be stored long, and stays away from the AI coach as in every option.
4. **Neither for now.** Members get sleep, heart rate and some HRV from Whoop and Oura through Health Connect,
   once the Health Connect reader is finished (its native part is not in the build today), and through Apple Health later. Keep the paywall row
   as “Coming later”.

Rules that hold in every option (the owner is asked to confirm them):

- Whoop and Oura data never reaches the AI coach or AI logging, as with Strava. A later Whoop-only opt-in can be scoped
  separately.
- It never reaches other members: no leagues, 1v1s, challenges, Squad, share cards or Training together.
- A device score never closes a core and never earns XP, as the monetisation proposal already says. It shows on the
  Recovery sheet and Metrics, and it can lighten a session in adaptive training.
- Where a device is a Plus feature, it is adults only and behind the Plus flag (under 18s never see Plus). Where an
  option makes a device a free connection, the owner also decides whether members of 16 and 17 may connect it.
- Disconnect, account deletion and a member’s deletion request delete everything from that device within 72 hours,
  and revoke our access at the service.
- No health claims. Their scores are shown as theirs, named as they name them (“Recovery” for Whoop, “Readiness” for
  Oura), with no medical advice.

## Whoop

### API access

- **API:** WHOOP API v2. v1 endpoints and v1 webhooks have been removed. Base `https://api.prod.whoop.com`.
- **Auth:** OAuth 2.0 authorisation code. Authorise at `/oauth/oauth2/auth`, token at `/oauth/oauth2/token`. The token
  exchange and refresh use the client secret, and the docs say the secret must stay on a server, never in an app. PKCE
  is not mentioned. So the secret lives in a Supabase edge function secret, as Strava’s does.
- **Tokens:** access tokens last about an hour (`expires_in` 3600 in the example). A refresh token comes only with the
  `offline` scope. Each refresh invalidates the old access and refresh tokens, and two refreshes at once can fail, so
  refresh must be single-flight per member.
- **Revoke:** `DELETE /v2/user/access` revokes the member’s token and stops their webhooks.
- **Scopes:** `read:recovery`, `read:cycles` (day strain), `read:workout`, `read:sleep`, `read:profile` (name and email),
  `read:body_measurement` (height, weight, max heart rate), plus `offline`. We would ask for recovery, cycles, sleep,
  workout and offline. Not profile: we have the member’s name already.
- **Data:** recovery has `recovery_score` (0 to 100), `hrv_rmssd_milli`, `resting_heart_rate`, `spo2_percentage` and
  `skin_temp_celsius` (both 4.0 bands only), `user_calibrating` and a `score_state` (scored, pending, unscorable).
  Sleep has performance and time per stage. Cycles have day strain. Workouts have activity strain and heart rate.
- **Webhooks:** `recovery`, `sleep` and `workout`, each `updated` or `deleted`. The body holds IDs only, so we fetch the
  record afterwards. Signed with HMAC-SHA256 over timestamp plus body, keyed with the app secret. Five retries over about
  an hour. No webhooks for day strain or cycles, so strain needs a daily poll.
- **Rate limits:** 100 requests a minute and 10,000 a day per app, by default. Higher limits by request in the developer
  dashboard. At 2 to 4 calls per member per day, 10,000 a day covers roughly 2,500 members before an increase.
- **Test data:** no fake-member sandbox for the member API. The “Sandbox” tier means 10 real members. Testing needs a
  real Whoop band and account.

### Approval needed

- **Programme:** a Whoop account signs in to the developer dashboard, creates a team, then up to 5 apps. The app needs
  a name, scopes, redirect URLs, contact email and privacy policy URL.
- **Review:** apps start at Sandbox (10 members). Build (100), Growth (1,000), Scale (5,000) and Production (unlimited)
  need a manual request, one tier at a time, with designs and specific answers, and at least half the current tier
  connected (5 members to ask for Build). No published timescale. Chasing staff outside the dashboard can get the app
  disabled.
- **Fees:** the API is free today. Whoop may charge later with notice (terms 1.12).
- **Member requirement:** an active Whoop membership in practice, since the band does not work without one
  **(unverified: no developer page says so)**.
- **Charging for it:** 3.1(2) bars reselling access to Whoop’s content, but allows “charging a fee for the provision of
  functionality not provided by the WHOOP Platform”. So Plus must sell 4Core features that use the data (recovery-aware
  training, trends beside our own logs), not a paid window onto Whoop’s own score. Worth confirming with Whoop in the
  approval request.
- **AI and third parties:** 4.2(3) bars using Whoop data to create, train or improve any AI model or system. 4.2(1) bars
  exposing it to other users or third parties without the member’s explicit opt-in. Sending it to OpenAI for a coach
  reply is not named, but is a third-party disclosure at least, and the “create, develop” wording is wide. Keep it out.
- **Other members:** only with explicit opt-in (4.2(1)). We keep it out entirely.
- **Storage:** 4.2(2) bars scraping, building databases or “permanent copies”, and cached copies beyond the cache header.
  So we keep a short rolling window of daily values (proposal: 30 days), never a history, and confirm the window with
  Whoop in the approval request. 2.4: encrypt in transit and at rest, tell Whoop of a security incident within 48 hours.
- **Deletion:** delete stored content when access ends (7.1). We also delete on disconnect.
- **Health claims:** no medical device features and no medical or professional advice (3.1(10), 3.1(11)).
- **Brand:** may say we use the Whoop API, but nothing implying partnership or endorsement (5.1). Any public statement
  naming Whoop, such as a store listing line or a post, needs Whoop’s written approval first (5.2). Whoop data in adverts
  needs written consent (2.5). Logos and colours follow the Brand and Design Guidelines PDF, which could not be read
  here **(unverified)**.
- **Competing:** nothing that replicates the API or competes with Whoop (3.1(5), 3.1(16)). A recovery-aware training
  app that uses Whoop’s score is the intended use; a 4Core-made “strain score” from Whoop data would be risky.
- **Minors:** the terms say nothing on age. Plus is adults only, so this does not arise.

### Via Health Connect and Apple Health instead

Whoop’s own help pages did not load (the support site needs a browser), so this rests on third-party write-ups
**(unverified)**:

- **Health Connect (Android):** Whoop writes workouts, a sleep summary, resting heart rate, respiratory rate and blood
  oxygen. HRV is not confirmed. Recovery and strain are not written.
- **Apple Health (iOS):** Whoop writes sleep (asleep and awake), one resting heart rate a day, workouts with heart rate,
  active energy, and on 4.0 bands respiratory rate and blood oxygen. Not HRV: Apple uses SDNN, Whoop uses RMSSD.
- **Lost that way:** the Recovery score, day and workout strain, Whoop’s HRV and sleep performance. Sleep and resting
  heart rate arrive free once our Health Connect reader is built.

### Effort (Whoop on its own)

Built on the existing `connections` edge function, `health_tokens` and the Strava webhook pattern.

| Part | Builder-days |
| --- | --- |
| OAuth connect and disconnect in `connections`: secret held there, single-flight refresh, revoke on disconnect and on account deletion | 1.5 |
| Webhook receiver (signature check, fetch by ID), first 30-day backfill, daily poll for strain and missed events | 1.5 |
| Migration: a `wearable_days` table (member, source, day, scores), RLS own-row read, function-only writes, 30-day purge job, `rls.ts` case, types | 1 |
| Core: pure mapping into the Recovery sheet and adaptive training (low recovery lightens the session), with tests; no core closing, no XP | 1 |
| App: Plus-gated connect screen in Connected apps, Recovery sheet and Metrics rows, disconnect, language file strings | 1.5 |
| Privacy copy, privacy policy section, data export, deletion within 72 hours, coach exclusion test | 0.5 |
| Tests: fake Whoop on the local stack for `test:functions`, refresh race, webhook signature, deletion | 1 |
| **Total** | **about 8** |

Store review: Google Play Data safety form gains health and fitness data from a partner; no new Android permission. The
App Store listing may not name Whoop until Whoop approves it in writing. No native module, so it ships as an update once
the back end is live (from main, after merge).

## Oura

### API access

- **API:** Oura API v2, the only version. Base `https://api.ouraring.com`. Personal access tokens ended in December 2025,
  so OAuth is the only way in.
- **Auth:** OAuth 2.0 authorisation code (`/oauth/authorize`, `/oauth/token`), with the client secret on the token
  exchange and refresh. PKCE (S256) is recommended on top. An implicit flow exists but has no refresh token and puts the
  token in the URL, so it is not for us. The secret lives in an edge function, as for Whoop.
- **Tokens:** refresh tokens are single use: each refresh returns a new one, so refresh must be single-flight. Revoke at
  `/oauth/revoke`. Every request needs a `User-Agent` header.
- **Scopes:** `daily` (readiness, sleep and activity summaries), `heartrate`, `workout`, `spo2`, `session`, `tag`,
  `personal`, `email`, and `heart_health`. Members can untick scopes, so the app must cope with any missing. We would
  ask for `daily`, `spo2` and `workout`.
- **Data:** daily readiness (score, contributors such as HRV balance, resting heart rate, previous night, recovery index,
  temperature deviation), sleep (stages, average HRV, lowest heart rate, efficiency), daily SpO2, stress, resilience,
  cardiovascular age, VO2 max, workouts, activity and heart rate.
- **Webhooks:** subscriptions per data type (create, update, delete), managed with the client ID and secret, renewed
  before they expire. Events carry IDs; we fetch the record. About 30 seconds after the ring syncs. Sleep arrives only
  once the member opens the Oura app.
- **Rate limits:** per token and per app, figures not published; a 429 carries `Retry-After`. Oura says webhook users do
  not hit them.
- **Sandbox:** sandbox routes give fake data for every type without an Oura account, which suits our tests.

### Approval needed

- **Programme:** an Oura account registers an API application in the developer portal. No fee today; Oura may charge
  later, including tiered business pricing (3(h)).
- **Review:** 10 users until Oura approves the app, then no limit. Criteria and timing are not published.
- **Member requirement:** Gen3 and Ring 4 owners need an active Oura Membership, or neither they nor any partner app can
  read their data through the API.
- **Charging for it:** 4(a)(xiii) bars “charging Users in any manner” for services or functionality related to the Oura
  API, unless Oura gives prior written consent. Read plainly, putting the Oura connection, or features built on its
  data, behind Plus needs Oura’s written consent first.
- **AI:** 4(d) says a developer may use Oura data with a large language model only through Oura’s MCP server, and may not
  use the API to “prompt, or otherwise provide input or data to any AI Model or AI Platform”. Training and fine-tuning
  are banned outright (4(a)(iii), 6(g), a material breach). So Oura data must never reach our coach or AI logging.
- **Other members:** no one but the member may see their data without their express consent (5(j)). We keep it out.
- **Storage:** data may be kept only as long as “strictly necessary” (3(m)); no retention beyond the agreement’s
  periods (4(a)(x)). Same 30-day rolling window as Whoop.
- **Deletion:** within 72 hours of a member’s deletion request, and stop processing at once on an opt-out (5(f)). On
  termination, stop and delete everything (14(d)).
- **Data protection:** each party is a separate controller under GDPR (15(e)). Report a data incident within 24 hours
  (9(b)). Oura may audit on five business days’ notice (9(h)).
- **Brand:** no Oura name or mark in our product name or logo (6(e), Branding Guidelines), and nothing implying Oura’s
  endorsement without written consent (4(f)).
- **Competing:** nothing that “competes with or replicates the Oura Platform” (4(a)(ix)).
- **Health claims:** no specific clause, but outputs must not mislead (5(e)) and must follow the law (8(a)). We are
  responsible for anything we derive from the data.
- **Minors:** the 18+ clause (12(a)(viii)) is about the developer, not members. Plus is adults only anyway.

### Via Health Connect and Apple Health instead

From Oura’s own help pages:

- **Health Connect (Android):** Oura writes active calories, distance, exercise, steps, height, weight, sleep, heart rate
  and heart rate variability. Needs a Gen2 ring, or Gen3 or later with an active membership.
- **Apple Health (iOS):** Oura writes active energy, heart rate (one-minute), height, mindful minutes, nighttime
  respiratory rate, sleep with stages, steps, weight, workouts and routes. HRV is not listed.
- **Lost that way:** the Readiness score and its contributors, temperature deviation, SpO2, stress and resilience. On
  Android, HRV and sleep stages do arrive, which is most of what adaptive training needs.

### Effort (Oura)

| Part | After Whoop | On its own |
| --- | --- | --- |
| OAuth connect, disconnect, revoke, single-flight refresh | 1 | 1.5 |
| Webhook subscriptions (create, renew, verify), backfill, daily poll | 1.5 | 1.5 |
| Migration and RLS (reuse `wearable_days`) | 0.5 | 1 |
| Core mapping and tests | 0.5 | 1 |
| App screens and strings | 1 | 1.5 |
| Privacy copy, export, deletion | 0.5 | 0.5 |
| Tests against Oura’s sandbox routes | 1 | 1 |
| **Total** | **about 6** | **about 8** |

## What only the owner can do

Build agents never open accounts, accept terms, handle secrets or contact companies. For each service:

**Whoop**

1. Sign in with a Whoop account (in practice a member’s account and band) at the developer dashboard and create a team.
2. Read and accept the WHOOP API Terms of Use.
3. Create the app: name (not containing “Whoop”), scopes, the redirect URL and webhook URL the build gives, the contact
   address and the privacy policy URL.
4. Paste the client ID and secret into the Supabase function secrets (local stack first, live only from main after
   merge).
5. Connect 5 real Whoop members (Sandbox allows 10), then request the Build tier with screens and answers, and ask in
   the same request about the storage window and Plus.
6. Get Whoop’s written approval before any store listing or public post names Whoop.

**Oura**

1. Write to Oura’s API support asking for prior written consent to offer the connection as part of a paid tier (option 1
   or 2 above). Keep the reply.
2. Sign in with an Oura account at the developer portal and register the application.
3. Read and accept the Oura API Agreement.
4. Set the redirect URL and scopes; paste the client ID and secret into the Supabase function secrets.
5. Test with up to 10 real Oura members, then request approval.

**Both:** update the privacy policy and DPIA for health data from a new source (special category data under UK GDPR
Article 9, explicit consent at connect time), and complete the Google Play Data safety form.

## Risks

- **Oura’s paywall clause.** Without written consent, an Oura connection inside Plus breaches 4(a)(xiii). This is the
  strongest argument against putting Oura in a paid tier.
- **Paying for someone else’s score.** Whoop allows charging only for our own functionality. If Plus looks like a paid
  window onto Whoop Recovery, that is “selling access” (3.1(2)). The Plus value must be what 4Core does with it.
- **Members already pay twice.** Whoop and Oura members pay a membership already. A second charge just to see their own
  data in 4Core may read badly in reviews. A free connection plus paid 4Core features is easier to defend.
- **Fair play.** If a device score closed the Recovery core, payers would close cores, earn XP and score in leagues and
  1v1s that others cannot. It also exposes derived data to other members, which both terms restrict. Hence the rule
  that it never closes a core.
- **Storage limits.** Whoop forbids permanent copies and Oura allows only what is strictly necessary. Trends over months
  are out; a 30-day window must be agreed.
- **AI coach.** Oura bans it outright. Whoop needs explicit opt-in at least. A member will ask the coach about their
  Recovery score; the coach must say it cannot see it.
- **Approval stalls.** Neither company publishes a timescale. Whoop needs 5 connected members before the first request,
  and the owner must find them. Members past 10 cannot connect until approval, so the Plus screen must say “full” rather
  than fail.
- **Terms change.** Both can change terms or end access at any time, and both may start charging. Plus must not depend
  on either for its core value.
- **Testing needs hardware.** Whoop has no fake-member sandbox. Oura’s sandbox covers the code but not a real connect.

## Recommendation

1. **Order:** Whoop first, then Oura. Whoop’s terms allow a paid tier for our own functionality; Oura’s do not without
   consent, and Oura has more data via Health Connect already.
2. **Cut for the first version:** strain, workouts import, SpO2, skin temperature, heart rate series and history beyond
   30 days. Keep the daily score (Recovery or Readiness), HRV, resting heart rate and sleep duration. Show them on the
   Recovery sheet and feed adaptive training. No core closing, no AI coach, no social, no share cards.
3. **Meanwhile:** finish the Health Connect reader. It brings Oura’s HRV and sleep, and Whoop’s sleep and resting heart
   rate, free for every member, which is the honest baseline the paid connection must beat.
4. **Paid tier:** the safest shape is a free connection with Plus features that use it (recovery-aware training,
   trends beside our logs). If the owner wants the connection itself in Plus, do it for Whoop only, and for Oura only
   with written consent.

## Sources

- [WHOOP developer platform introduction](https://developer.whoop.com/docs/introduction)
- [WHOOP OAuth 2.0](https://developer.whoop.com/docs/developing/oauth)
- [WHOOP getting started](https://developer.whoop.com/docs/developing/getting-started)
- [WHOOP app approval](https://developer.whoop.com/docs/developing/app-approval)
- [WHOOP rate limiting](https://developer.whoop.com/docs/developing/rate-limiting)
- [WHOOP webhooks](https://developer.whoop.com/docs/developing/webhooks)
- [WHOOP recovery data](https://developer.whoop.com/docs/developing/user-data/recovery)
- [WHOOP API reference (scopes, v2 paths, revoke)](https://developer.whoop.com/api)
- [WHOOP design guidelines](https://developer.whoop.com/docs/developing/design-guidelines) (the linked PDF was not read)
- [WHOOP API Terms of Use (effective 6 October 2026)](https://developer.whoop.com/api-terms-of-use)
- [WHOOP Google Health integration for Android](https://support.whoop.com/s/article/Google-Health-Integration-For-Android) (could not be read)
- [Third-party: Whoop Health Connect integration (2023)](https://gadgetsandwearables.com/2023/07/14/whoop-health-connect-integration/)
- [Third-party: Whoop Apple Health integration (2022)](https://dcrainmaker.com/2022/02/whoops-health-integration.html)
- [Oura API v2 documentation](https://cloud.ouraring.com/v2/docs) and its [OpenAPI spec 1.44](https://cloud.ouraring.com/v2/static/json/openapi-1.44.json)
- [Oura API authentication](https://cloud.ouraring.com/docs/authentication)
- [Oura API Agreement (effective 8 June 2026)](https://cloud.ouraring.com/legal/api-agreement)
- [Oura help: The Oura API](https://support.ouraring.com/hc/en-us/articles/4415266939155-The-Oura-API)
- [Oura help: Health Connect by Android](https://support.ouraring.com/hc/en-us/articles/10786105824531)
- [Oura help: Apple Health](https://support.ouraring.com/hc/en-us/articles/360025438734)
- [Third-party: Oura API terms and AI apps](https://tryterra.co/blog/oura-api-ai-apps-access-permissions-commercial-restrictions) (used only as a lead; each point was checked against the agreement)
