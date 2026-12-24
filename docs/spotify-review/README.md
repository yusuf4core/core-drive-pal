# Spotify Business access: resubmission notes

**Retired, December 2026.** Spotify grants Web API access only from 250k monthly users, so the Spotify sign-in and
controls were removed. These notes are kept for if that changes. Spotify now only opens (OPEN SPOTIFY), and on Android
it is controlled through its media session like any other app.

What to tell Spotify, and where the evidence is.

## App details

| | |
| --- | --- |
| Redirect URI | `fourcore://spotify-callback` (the only one, for iOS and Android) |
| iOS bundle ID | `com.fourcorenutrition.app` |
| Android package name | `com.fourcorenutrition.app` |
| Sign-in | Authorization code with PKCE. No client secret anywhere. Tokens stay in the phone’s secure store. |

The redirect URI is `SPOTIFY_REDIRECT` in `packages/core/src/music-player.ts`. It must be the only redirect URI on the
Spotify dashboard. The IDs are in `apps/mobile/app.config.ts`.

## Scopes

`SPOTIFY_SCOPES` in `packages/core/src/music-player.ts` (a test fails if it changes):

| Scope | Used for |
| --- | --- |
| `user-read-playback-state` | `GET /v1/me/player`: the track, artist, artwork and play state on the music card |
| `user-modify-playback-state` | `PUT /play`, `PUT /pause`, `POST /next`, `POST /previous` from the music card (and, once they are live, starting a public 4Core playlist by its link) |

Not requested: `user-read-currently-playing` (covered by `GET /v1/me/player`), `playlist-read-private` (4Core playlists
are public and started by link), `streaming`, `app-remote-control`, `user-library-*`, `user-follow-*`, `user-top-read`,
`user-read-recently-played`, `user-read-playback-position`, `playlist-modify-*`, `user-read-email`, `user-read-private`.

## Design guidelines

Checked against developer.spotify.com/documentation/design.

- **Logo.** The expanded card shows Spotify’s full logo (icon and wordmark), from the official 2024 asset, in white:
  the card is dark grey, not black, and the green logo is only for black or white. 88 points wide (minimum 70), with
  clear space of at least half the icon’s height. The slim bar has no room for the full logo, so it shows the icon
  alone at 21 points, the smallest allowed. Connected apps names Spotify in a settings list with its icon.
- **Artwork.** Shown whole (`contentFit="contain"`, never cropped), 4 point corners (the small-device value), nothing
  on top, not blurred or animated. Only Spotify’s own artwork and metadata, truncated with the full text available
  to screen readers.
- **Linking back.** Tapping the artwork or the track name opens that track in Spotify (its `open.spotify.com`
  link). The button uses Spotify’s approved wording: OPEN SPOTIFY when the app is on the phone, GET SPOTIFY FREE
  (to the App Store or Google Play) when it is not. The simulator has no Spotify app, so the demo shows GET SPOTIFY FREE.
- **Controls.** Play, pause, next and previous. Any that Spotify disallows for the track or account
  (`actions.disallows`) are greyed out. No seek bar.
- **4Core playlists** are off until their real links exist, so nothing links to a placeholder.
- Spotify content never appears on 4Core share cards (`apps/mobile/tests/share-no-spotify.test.ts`).

## Privacy

The privacy policy used to have a Spotify section, which said: playback state only, never stored, never used for
recommendations or marketing, disconnect any time. It was removed with the Spotify sign-in and controls, so its old
anchor (`#spotify`) no longer exists and nothing should link to it. The policy now has a Music controls section
(`/privacy#music`) for Android's media controls, which is a different thing, and one sentence on Spotify in older test
builds (`/privacy#older-builds`). A resubmission would need a Spotify section written again.

## Demo

- `demo.mp4` (89 s, iPhone 17 simulator, development build): Profile > Privacy and safety > Connected apps > Spotify >
  Connect, the Spotify consent screen, Agree, then the music card in a workout: the full Spotify logo, the track with
  its artwork, pause, play, skip, and a tap on the track that opens it on Spotify (open.spotify.com, as the simulator
  has no Spotify app). Then Disconnect. Spotify was playing on a phone on the same account; the card controls it
  through the Web API. The simulator recorder does not capture the system sign-in sheet, so the consent screen is
  shown as a 4 second still of `2-consent.png`, taken at that moment. The simulator has no App Store either, so the
  demo does not tap GET SPOTIFY FREE; on a phone it opens Spotify’s App Store or Google Play listing.
- `1-connected-apps.png`, `2-consent.png`, `3-music-card.png`, `4-disconnect.png`.
