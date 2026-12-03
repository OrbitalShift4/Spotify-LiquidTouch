# LiquidTouch 2.0.0-alpha.1 revision 4

Build `2026-12-03-alpha.1.r4` uses the existing Preview feed and the v1.9.13 updater bridge with protocol 2.

## Album and playlist replay

A single tap on the card for the album or playlist already playing restarts it from its first playable entry. Tapping a specific song on the detail page begins at that occurrence and keeps the full context. Tapping a paused context resumes from its current position.

The revision 3 fixture reproduced the active album card staying on its third song without a new playback request. The revised card path resolves the first playable row and uses the same context playback command as a song tap. Replay verifies that the context has started near the beginning. If native playback acknowledges without restarting, the authenticated playback fallback uses the first playable row's original position.

## Automated validation

| Suite | Checks passed |
| --- | ---: |
| Context playback, active card replay, duplicate rows and paused resume | 13 |
| Shared selectors, keyboard focus, Home recents and diagnostics | 6 |
| Release channels, update integrity and rollback | 9 |
| Search, Home, startup popup, card press and Go to artist | 9 |
| Lyrics prefetch, rapid skips and timing offsets | 13 |
| Spotify Connect transfer, queue, shuffle and repeat | 4 |
| Search, held Backspace and artwork drag | 12 |
| **Total** | **66** |

Chromium used an offline Spotify fixture with simulated touch. Replay was exercised on album and playlist cards, a playlist with duplicate tracks, a playlist with an unavailable leading entry, and a paused album. The updater installed the exact r4 package over r3 and restored r3 with Preview, settings, recents and listening history preserved. The fixtures also exercised the updater bridge, explicit channel switching, custom feeds, corrupt and incompatible updates, and the return to Stable workflow.

## Manual retest in Spotify

1. In Settings → Updates, select Preview, check for updates and confirm installation. Verify the displayed build is `2026-12-03-alpha.1.r4`.
2. Start an album on a later song from its detail page. Open Home, Search or Your Library and single-tap the same playing album card. Verify the first playable entry starts from the beginning. Repeat with a playlist.
3. In a playlist that contains the same track twice, tap the later occurrence on the detail page. Verify playback starts at that occurrence and Next advances to the row after it. Pause partway through a song, then tap its context card to verify it resumes.

Spotify desktop and physical touchscreen validation of revision 4 are open.
