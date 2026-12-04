# LiquidTouch 2.0.0-alpha.3 revision 4

Preview build `2026-12-04-alpha.3.r4` follows `2026-12-04-alpha.3.r3` and uses the v1.9.13 updater bridge.

## Release notes

- Queue drag and Move use Spotify desktop’s revisioned queue and native reorder method. LiquidTouch sends the source and destination occurrence IDs and verifies Spotify’s resulting order.
- Queue row taps select a verified existing occurrence, preserving the playback context and Repeat setting. The app can use a track URI when the native queue identifies only one match. It asks the user to choose in Spotify if a later occurrence is ambiguous.
- Queue refreshes wait for a press to finish. Results and errors appear above the scrolling list. Lyrics prefetch follows the confirmed next song.

## Automated validation

The exact r3 build was exercised against a simulated host modeled on the queue interfaces inspected in Spotify Windows 1.3.12 and Linux 1.3.4. The fixture reproduced disabled reordering, first-item-only playback with a display view lacking occurrence IDs, and a refresh detaching a pressed button. The r4 cases cover native drag and Move, later items and duplicates, ambiguous rows, queue refresh during touch, and feedback visibility.

| Automated suite | Scenarios passed |
| --- | ---: |
| Alpha 3 Quick Controls, resume, sleep and native queue | 21 |
| Release channels, runtime integrity, exact upgrades and rollback | 13 |
| Alpha 2 presets, Home and backup | 10 |
| Alpha 1 selectors, accessibility, Recents and diagnostics | 6 |
| Context playback, album and playlist replay and duplicates | 13 |
| Startup, search, recommendations and gestures | 9 |
| Lyrics prefetch, rapid skips, timing and Low-RAM | 13 |
| Spotify Connect, queue Play and Remove, shuffle and repeat | 4 |
| Search fallback, held Backspace and artwork drag | 12 |
| **Total** | **101** |

The Spotify host, touch events and sleep clock were simulated. Desktop Spotify, physical touchscreen and live lyric provider checks remain manual. The updater suite covers CH-01 through CH-13 and CH-15. CH-14 compares the live feeds after publication.

## M3-011 manual retest

1. In **Settings → Updates → Preview**, check for updates and install build `2026-12-04-alpha.3.r4`.
2. Play a playlist with Repeat off. Manually queue three different songs. Move one by dragging its grip, then test Move up and Move down. Verify the order in Spotify’s native Queue and check that the current song stays fixed.
3. Put songs A, B, A, C in the manually queued section. Tap the second A from LiquidTouch. Verify that it plays in the existing context, then let it finish or press Next. Check that C plays and the native queue shows only its normal remaining items.
4. Scroll down in a longer queue and tap a later song. If Spotify changes the queue while you press, check for feedback above the list and verify the revised order before retrying.

Queue reorder requires a verified native queue with at least two adjacent, manually added entries with unique occurrence IDs.

## Integrity

- Update package SHA-256 `7abfa1efb8b38b17dd29e4c1bab5e68bdd8a73008a48b543884a2028de98af64`
- Runtime JS and CSS SHA-256 `f8b0c128842ea4725e4ed1770badf5de711fe8db3811c28bec68dba119e9e708`
