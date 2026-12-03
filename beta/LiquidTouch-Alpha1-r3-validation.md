# LiquidTouch 2.0.0-alpha.1 revision 3

Build `2026-12-03-alpha.1.r3` uses the existing Preview channel and the v1.9.13 updater bridge with protocol 2.

## Selector fix

The earlier shared picker repeated the field title at the top of six Settings and Listening history menus. The Release channel picker already opened directly to its options. Every menu now opens to its options and retains its accessible name, selected checkmark and keyboard controls. Existing Close buttons sit below the options.

## Automated validation

| Suite | Checks passed |
| --- | ---: |
| Shared selectors, focus, Home recents and diagnostics | 6 |
| Release channels, install integrity and rollback | 9 |
| Search, Home, native popup, card press and Go to artist | 9 |
| One-song-ahead lyrics, rapid skips and timing offsets | 13 |
| Spotify Connect transfer, queue, shuffle and repeat | 4 |
| Context playback and playlist duplicates | 9 |
| Search, held Backspace and artwork drag | 12 |
| **Total** | **62** |

Chromium reproduced the duplicate headings in the exact revision 2 fixture, then verified all seven entry points in revision 3. The picker checks covered selected values and checkmarks, accessible naming, touch emulation, keyboard selection, outside and Close dismissal, small-screen scrolling and reduced motion. The offline updater test installed the exact revision 3 update JSON over revision 2 and restored revision 2 with the Preview selection, settings and history intact. The fixture also exercised the v1.9.13 bridge, rejection of corrupt and incompatible updates, custom feeds and return to Stable.

## Manual retest in Spotify

1. Select Preview in Updates, check for updates, confirm the install and verify build `2026-12-03-alpha.1.r3` in Settings.
2. Open Touch controls, Glass tint, Clock format, Recently played card limit, and Saved song limit from Settings and Listening history. Open Release channel in Updates. Check that each menu opens directly to options and marks its current value. Change a value and reopen its menu to check the selection.
3. Dismiss a menu with its Close control, by tapping outside, and with Escape or Back. On a small display with large text, scroll through the card limit menu and check that the final option is reachable.

The automated scenarios used an offline Spotify fixture and simulated touch. Physical touchscreen and Spotify desktop validation of revision 3 are open.
