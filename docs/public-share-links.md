# Public share links

A member (18 and over) can make a public page for a share card: `app.4corefuel.com/s/<id>`. Rules are in
`packages/core/src/share-links.ts`; links are made, deleted and taken down by the `squad` edge function; pages and
pictures are served only through the `share-page` edge function, which the site's Pages Functions call
(`apps/site/functions/s`).

## The one switch

`PUBLIC_SHARE_LINKS`, an Edge Function secret on the Supabase project. Only the value `on` turns links on.

- On: members can make links, and live pages and pictures show.
- Anything else, or unset: no new links, and every page shows “This link isn’t working” with no picture. Deleting
  links and taking them down still work.

The app also hides Share link until `FEATURES.publicShareLinks` is on, but the server switch is the one that counts.

## How to switch public links off in an emergency

1. Run `bunx supabase secrets unset PUBLIC_SHARE_LINKS` (or Dashboard > Edge Functions > Secrets, delete it).
2. Within a minute (the site caches pages and pictures for 60 seconds) every page and picture is gone. Nothing needs
   deploying, and the links are kept, so turning the switch back on brings them back.
3. To take down one page only, use Profile > Privacy and safety > Moderation > Take down a public page.

To turn links back on: `bunx supabase secrets set PUBLIC_SHARE_LINKS=on`.

## What the server can and cannot check about the picture

The server only ever sees a JPEG. It checks that it is a JPEG, exactly 1080 x 1920 or 1080 x 1350 and under 1.5 MB,
strips all metadata (EXIF, GPS), and runs it through the same AI image moderation as Squad post photos before it is
public; a flagged picture is held in the moderation queue. It refuses card kinds that may not have a link (the route
card, 4 Cores, photo, sticker, 1v1 and training together). It cannot see what the picture shows beyond moderation: the
app draws a link's picture with `forLink` (`scene.ts`), which never draws a route, and a test checks every card a link
may have.
