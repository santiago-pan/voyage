# Maintaining Voyage

## Media and deployment

Run `git lfs pull` before building on a machine that skipped the initial media download. Check `git lfs fsck` before publishing.

The default build copies everything into `dist/`. Serve this directory at the root of a static HTTPS site with byte-range requests enabled for seeking. The films are large. To serve media separately, copy `public/audio`, `public/piano` and `public/films` to an object store or CDN under the same directory names. Set `VITE_MEDIA_BASE=https://your-media-host.example` in `.env.local` before building. With that configuration, omit `dist/audio`, `dist/piano` and `dist/films` from the web host upload. Serve stereo recordings as `audio/mp4`, piano mixes as `audio/flac` and films as `video/mp4`. Enable CORS for the site origin on a separate piano media host so Web Audio can read the channels. Keep the credits pages available with the release.

## Piano sounds

Each file in `public/piano` is a six-channel FLAC with three synchronized stereo pairs in Classic, Concert, Intimate order. Preserve the channel order, 48 kHz sample rate and embedded seek table when replacing files. Keep the matching stereo AAC file in `public/audio` for fallback. The player uses one playback clock and crossfades the stereo pairs through Web Audio.

Run `npm run test:piano` against the local dev server or set `VOYAGE_URL` to the deployed site root with a trailing slash. The test visits every interactive piece and checks that switching sounds keeps playback running.

## Playback on a locked phone

Phones stop a page soon after its music stops, so the next journey has to be ready before the current one ends.

- `src/screenWake.ts` keeps the screen on while a journey plays, so a phone locks only when the listener locks it. The system drops the wake lock when the page is hidden, and the player asks again when it returns. Wake Lock needs HTTPS or localhost.
- The player draws the next pianist early and loads that recording during the last 30 seconds. The same audio element becomes the next player. Chrome on Android drops background playback after 500 ms without a playing track.
- Safari, and every browser on iOS, only plays an element that a tap has started. There the player keeps one element and changes its source.
- `navigator.audioSession.type` is `playback` while the player is open, so iOS keeps the audio context running on lock. iOS 17.2 interrupts it anyway, and the player resumes it at once.
- iOS 17.2 sends `ended` about half a minute late for the six-channel recordings. The player moves on when the clock stops at the end.
- An element that was paused during an interruption stays silent afterwards. Play replaces it and keeps the place.
- Media Session handles the lock screen's title, play, pause, seek and track buttons. Its play action also resumes the audio context.
- A start refused while the phone was locked is retried when the page is visible again. Play reloads a recording whose connection was lost.
- iOS pauses films when the screen locks and continues them on unlock.

`node tools/background.mjs` checks this logic in desktop Chrome, which cannot lock a screen. After changing it, also lock the iOS Simulator during a journey, and try an iPhone and an Android phone.

## Maintenance

- `src/catalog.json` holds the browsing metadata. Each score has a matching file under `src/tracks`, loaded on demand, and a recording in `public/audio`. Keep routeIndex stable to preserve the camera path.
- `src/flight.js` handles Canvas projection, synchronization, glow, camera and the SVG keyboard. The media element owns the clock.
- `src/main.tsx` contains browsing, player controls and the list of films. Artwork is bundled in `public/art`. The optional artwork toolchain in `tools/art.py` and `tools/originals.py` uses NumPy and Pillow to rebuild the celestial cover art. It is not required for playback.
- With the local site running and Google Chrome installed, run `npm test` in a second terminal. The muted Playwright checks use the local server and cover all recordings and films, seeking, track changes, search and favorites.

## Deploying to AWS

https://voyage.pancarneiro.com uses Route 53 aliases for IPv4 and IPv6, a CloudFront distribution and a private S3 bucket in Frankfurt. CloudFront signs reads with its own origin access control. The bucket policy grants that distribution read access. The certificate is the existing wildcard certificate in us-east-1.

Run `./deploy.sh` from the project root with the AWS CLI signed in. The script builds, uploads changed static resources and media before the entry page, then requests a cache invalidation. It leaves previous hashed bundles available. The ignored `.deploy.env` contains resource identifiers only. To recreate it, use:

```sh
BUCKET=your-private-bucket
REGION=eu-central-1
DIST_ID=your-distribution-id
```

With Google Chrome installed, `VOYAGE_URL=https://voyage.pancarneiro.com/ node tools/camera.mjs` checks Moonlight Sonata at 0:29, verifies that pointer movement leaves the paused scene unchanged in both interactive views, and starts the first film.

## Deep links

Use the address bar to share the current view, or copy a card link from its context menu. All routes use the site root with a query string, so direct loads use the same static HTML entry point on S3 and CloudFront.

- `/?journey=moonlight-sonata-1` opens Immerse. Append `&mode=score` for the keyboard.
- `/?film=moonlight-sonata-planetary`, `/?film=deep-sky`, `/?film=clair-de-lune-milky-way`, `/?film=ground-in-c-minor-eclipse`, `/?film=daybreak-passage`, `/?film=the-shoreless-sea`, `/?film=kilonova` and `/?film=infall` open the films. The Shoreless Sea is the third version of the Ring Pass film; the earlier `/?film=until-the-sun-touches-the-sea-ring-pass` and `/?film=until-the-sun-touches-the-sea-ring-pass-ii` links open it too. Deep Sky carries Chopin’s Nocturne in B-flat minor; the earlier `/?film=clair-de-lune-deep-sky` link, from when it played Clair de Lune, opens it too. Daybreak Passage carries the electronic mix. Kilonova carries the cinematic mix of A Billion Years to Reach You. Infall carries the solo piano of After the Last Light in a wider space. Keep the four interactive recordings of both pieces piano-only.
- `/?page=quiet-classics` opens the ten-piece collection. Its queue follows catalogue order.
- `/?page=originals`, `/?page=journeys`, `/?page=cinema` and `/?page=saved` open the collections. Saved always shows the receiving browser's own list.
- `/?search=Chopin` restores a search. `/?featured=clair-de-lune` selects a featured slide.

Links open at the beginning. The browser may require a Play gesture. Within a player, mode changes and track changes replace the current URL so Back returns to the previous collection. The queue stays local to the history entry. Run `node tools/links.mjs` to test locally, or set VOYAGE_URL to a deployed site root including its trailing slash.

## Social previews

Each Cinema film has its own link preview: a title and line about the feeling of the film in `src/film-share.json`, a page under `dist/cinema/` built by `tools/share.mjs`, and a 1200 × 627 card at `public/share/film-<slug>.jpg`. The CloudFront function sends `?film=` links, earlier film links included, to those pages. A new film needs an entry in `src/film-share.json`; the build fails until it has one. To render its card, run the dev server and then `node tools/film-cards.mjs <slug>`, which draws it from the film's cover in `public/art`.

The homepage uses `public/share/voyage.jpg`. Each journey needs a 1200 × 627 JPEG under `public/share/<id>.jpg`. To render a new card, run the dev server and then `node tools/cards.mjs <id>` with Chrome installed. Review the title and note positions at feed size before committing. Without an ID the script regenerates every song card. It leaves the homepage image alone.

The build adds Open Graph and Twitter Card tags to the homepage and generates two static HTML files per journey in `dist/journeys`. The app and its asset URLs stay the same. CloudFront's `voyage-piano-journeys` viewer-request function selects the file for a recognized journey and mode before cache lookup. The browser keeps the original query string. Films and collections use the homepage card.

The AWS deployment uploads the cards and HTML before publishing any changed routing code. The deployer needs access to manage that CloudFront function and, on first setup, associate it with the distribution. A local Vite server does not run CloudFront routing.

After deployment and cache invalidation, run `node tools/check-share.mjs` to compare the live responses with the local build. Use [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) to refresh a previously cached link before sharing it.

## Search engines

The build writes `dist/sitemap.xml` and `dist/robots.txt` from the catalogue and `src/film-share.json`, so new journeys and films are listed automatically. The sitemap holds the homepage, each journey and each film. Google Search Console verifies `voyage.pancarneiro.com` through a `google-site-verification` TXT record in the domain's Route 53 zone. Keep that record.

## The Voyage Ensemble

Surprise me draws a virtual pianist on entry unless a favorite is stored in `voyage:favoritePianist`. Play this piece overrides that selection for the current journey only. Mid-piece changes align adjacent note attacks before crossfading, so the performances must retain matching note indices. Adrian Vale uses the original media and notes. The other three use matching subdirectories under both media roots (`elodie`, `luna`, `viktor`) and sparse replacement rows in `src/performances/<pianist>-<id>.json`. A row is the original zero-based note index followed by the five note fields used by flight.js. Keep the note order and regenerate these files together if the score changes. The studio scripts live in `experiments/pianists`. Include the nested media directories on the media host and run `npm run test:ensemble` with the dev server running.
