# Voyage web

Voyage pairs piano performances with continuous journeys through space. Keep the player calm and let the music lead. Read docs/maintenance.md for the existing workflow.

## Find the right files

- src/main.tsx handles navigation, deep links, library and controls.
- src/flight.js draws the journey and synchronizes the piano.
- src/pianoSound.ts handles piano mixes. UI order is Intimate, Classic, Concert. The audio channel pairs are Classic, Concert, Intimate. Preserve saved choices and use Intimate for new listeners.
- src/catalog.json and src/tracks/<id>.json define journeys. Preserve existing IDs and routeIndex values so shared links keep working.
- For new music, check source attribution, public/CREDITS.md, public/credits.html and social cards. Keep source performances and rendering experiments in the studio workspace. Use Git LFS for published media per .gitattributes.

## Preserve the experience

- Keep the camera independent of pointer movement. Check the first seconds of play and resume for stalls and sudden planet appearances.
- Notes travel continuously. Brightness follows the performance, holds during sustained notes and fades on release without slowing their movement.
- Show note labels only in Score with controls visible. Keep Immerse free of the keyboard.
- Check piano changes mid-phrase for gaps or a playback restart.

## Verify the change

- Run npm run build for web changes. For browser tests run npm run dev at http://127.0.0.1:5187/ and use npm test or npm run test:piano as appropriate. These tests use Chrome.
- Check the affected song via its direct URL. Moonlight Sonata is a useful playback reference.
- For missing media, check Git LFS with git lfs pull and git lfs fsck.
- Keep deployment credentials private. Follow docs/maintenance.md for a requested release.

See [creative direction](docs/creative-direction.md) for visual, musical and listening goals.
