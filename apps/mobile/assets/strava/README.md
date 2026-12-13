# Strava brand assets

Official files from Strava's developer brand guidelines (https://developers.strava.com/guidelines/), unmodified:

- `btn_strava_connect_with_orange_x2.svg`, `btn_strava_connect_with_white_x2.svg`: from
  https://developers.strava.com/downloads/1.1-Connect-with-Strava-Buttons.zip
- `api_logo_pwrdBy_strava_horiz_orange.svg`, `api_logo_pwrdBy_strava_horiz_white.svg`: from
  https://developers.strava.com/downloads/1.2-Strava-API-Logos.zip

Rules we follow: the button is 48 pt tall and starts Strava’s own OAuth page (`oauth/mobile/authorize`). The logo is
never changed, recoloured or animated, sits apart from the 4Core name and is never more prominent than it, and no part
of it is used as our icon. Components: `src/components/strava/StravaBrand.tsx`.
