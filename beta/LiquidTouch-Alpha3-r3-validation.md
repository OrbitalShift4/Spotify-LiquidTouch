# LiquidTouch 2.0.0-alpha.3 revision 3

Preview build `2026-12-04-alpha.3.r3` follows `2026-12-04-alpha.3.r2` and uses the v1.9.13 updater bridge.

## Release notes

- Queue drag and Move use Spotify’s native reorder command on clients that expose it. LiquidTouch sends the source and destination occurrence IDs and verifies Spotify’s resulting order. The current song and context tracks stay in place.
- Selecting a queue row selects that existing occurrence in Spotify’s queue. Spotify continues through its native queue and preserves the selected Repeat setting. A session that exposes only Next can play the first upcoming item from this panel.
- Lyrics prefetch follows the confirmed next song.

## Automated validation

The exact r2 runtime was exercised in a simulated Spotify host modeled on the current client. It disabled reordering and started a standalone track when a queue row was selected. The r3 retests cover native drag and Move, selecting the second copy of a duplicate, continuation through the queue, stale and unconfirmed commands, and the first-item fallback.

| Automated suite | Scenarios passed |
| --- | ---: |
| Alpha 3 Quick Controls, resume, sleep and native queue | 17 |
| Release channels, runtime integrity, exact upgrades and rollback | 12 |
| Alpha 2 presets, Home and backup | 10 |
| Alpha 1 selectors, accessibility, Recents and diagnostics | 6 |
| Context playback, album and playlist replay and duplicates | 13 |
| Startup, search, recommendations and gestures | 9 |
| Lyrics prefetch, rapid skips, timing and Low-RAM | 13 |
| Spotify Connect, queue Play and Remove, shuffle and repeat | 4 |
| Search fallback, held Backspace and artwork drag | 12 |
| **Total** | **96** |

The Spotify host, touch events and sleep clock were simulated. Desktop Spotify, physical touchscreen and live lyric provider checks remain manual. The updater suite covers CH-01 through CH-13 and CH-15. CH-14 compares the live feeds after publication.

## M3-011 manual retest

1. In **Settings → Updates → Preview**, check for updates and install build `2026-12-04-alpha.3.r3`.
2. Play a playlist with Repeat off. Manually queue three different songs. Move one by dragging its grip, then test Move up and Move down. Verify the order in Spotify’s native Queue and check that the current song stays fixed.
3. Put songs A, B, A, C in the manually queued section. Tap the second A from LiquidTouch. Verify that it plays in the existing context, then let it finish or press Next. Check that C plays and the native queue shows only its normal remaining items.

Queue reorder requires a verified native queue with at least two adjacent, manually added entries with unique occurrence IDs.

## Integrity

- Update package SHA-256 `500b377c72a39014fab7723972d64a48a96742657277ebcf0ef12b158f42725a`
- Runtime JS and CSS SHA-256 `a17c7c5e520af1716788563b8b04610de906a9f01783eb6d8a8b6e43504985be`
