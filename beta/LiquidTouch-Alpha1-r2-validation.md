# LiquidTouch 2.0.0-alpha.1 revision 2

The build is `2026-12-03-alpha.1.r2`. Preview installations use the v1.9.13 updater bridge with loader protocol 2.

## Fixes

- When lyrics are already open, Now Playing keeps the same layout during a skip while the next recording’s lyrics are pending. It clears the previous lines immediately and shows the loading status. Late responses for skipped tracks cannot replace the current lyrics. Saved offsets still apply to their own recording and source.
- Spotify Connect uses the available native transfer methods even when a separate API supplied the device list. It verifies the active destination. If native transfer fails or leaves playback on the original device, it tries the Web API where available. The picker shows when Spotify could not confirm the switch.

## Automated results

| Scenarios | Checks passed |
| --- | ---: |
| One-song-ahead lyrics, rapid skips, out-of-order results and per-recording offsets | 13 |
| Connect transfer, queued playback, shuffle and repeat | 4 |
| Context playback and playlist duplicates | 9 |
| Alpha 1 selectors, focus, recent contexts and diagnostics | 6 |
| Search, input, native popup, card press, Home and Go to artist | 9 |
| Search, held Backspace and artwork drag regressions | 12 |
| Upgrade, rollback, integrity and release channels | 9 |
| **Total** | **62** |

Chromium used an offline Spotify fixture. Both reported scenarios reproduced on the exact revision 1 fixture. The release checks also updated the original revision 1 through a simulated Preview feed using the staged revision 2 payload, then restored revision 1 with preferences, recents and history retained. The updater rejected a wrong checksum and an incompatible loader protocol. Delayed requests and downloads from a previous channel could not activate, and cancelled return to Stable preserved the current runtime.

The 10-second Chromium idle measurement recorded 20 render ticks and zero player updates, native scans, page builds or page reuses. The prior revision recorded the same fixture counters. Process CPU and memory are unavailable in this fixture.

## Manual retest in Spotify

1. On Preview, check for updates, explicitly install revision 2, and confirm the build in Settings. Check that the selected release channel, appearance and history persist through restart.
2. Open Now Playing with synced lyrics and set a timing offset. Tap Next several times quickly through songs with known lyrics. Check that the loading status appears in the open panel and that only the current song’s lyrics appear. Return to the first song and verify its offset. Try one song with no lyrics to verify the usual artwork layout.
3. Open Devices with two online Spotify Connect devices. Transfer to the other device and back. Check where the audio plays and which row shows “Playing here.” Try while paused, then exercise Queue Play, Queue Remove, shuffle and repeat.

Spotify desktop, physical touchscreen input, external lyric providers and physical Connect devices still need manual retesting. Live provider availability and whether a device accepts transfers depend on the Spotify session.
