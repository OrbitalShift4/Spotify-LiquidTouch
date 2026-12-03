# LiquidTouch 2.0.0-alpha.1 revision 1

Build: `2026-12-03-alpha.1.r1`. The approved local starting build was v1.9.13 revision 1 (`2026-12-03-updater.2`). Install Alpha 1 through Preview with the existing v1.9.13 updater bridge.

## Changes

- Settings and Listening history share one styled picker. The Release channel picker shows the two choices without a duplicate heading.
- Keyboard focus indicators are off by default. Enable them under **Text & accessibility**. Cards keep their press effect.
- Recently played defaults to eight when no limit was saved. Changing the number shown keeps the retained cards. A rollback to the older bridge does not discard cards preserved by Alpha 1.
- Diagnostics can measure a 10-second idle baseline or record up to 60 seconds of activity. Reports are local and contain activity counters and supported resource metrics.

## Automated evidence

- Eight updater scenarios passed, including upgrade from the approved bridge, same-milestone ordering, checksum and compatibility rejection, channel request cancellation, and confirmed Stable return.
- Six foundation scenarios passed, covering all pickers, focus, recent-card retention, diagnostics export, and a real ten-second idle sample in Chromium with the offline Spotify fixture.
- Forty-two cumulative checks passed for browsing, touch, search, listening history, playback context, next-track lyrics, and native popup handling.
- The baseline in `LiquidTouch-Alpha1-r1-idle-baseline.json` is for the Chromium fixture. CPU and full process memory are unsupported; JavaScript heap figures are browser estimates when available. Reports stay in memory until exported or copied.
- Alpha 1 has not been exercised on the Windows Spotify desktop host. Synthetic alpha revisions were only used to exercise the updater.

## Manual checklist

1. On the approved v1.9.13 bridge, select **Settings → Updates → Preview → Check now → Update**. Verify build `2026-12-03-alpha.1.r1`. Check Stable and Preview once with automatic checks off, then leave the channel you want.
2. Open Release channel and verify it shows the two choices and a checkmark, without a duplicate heading. Try clock format, glass tint, touch size, and both saved song limit controls. Try arrow keys, Escape, Back, and outside dismissal. At a small size with enlarged text and Reduce Motion, scroll the Recently played limit menu.
3. Confirm cards still shrink on press. Turn on **Keyboard focus indicators**, tab through controls, and tap a card to check that touch produces no focus flash.
4. Play nine different playlists, albums, or artists, then replay one. Check the order, change the visible-card limit, and restart Spotify. Confirm the selection, recents, settings, and history are retained and that Jump back in is present.
5. In **Settings → Diagnostics**, measure idle, then start and stop a recording. Export or copy a report and check that it contains activity metrics with unavailable metrics labeled.
6. To test recovery, use **Restore previous runtime**, or select Stable and cancel **Return to Stable** before confirming that action. Confirm your settings and history are still present.

See `LiquidTouch-Alpha1-r1-SHA256SUMS.txt` for file checksums.
