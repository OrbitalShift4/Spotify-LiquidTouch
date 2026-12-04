# LiquidTouch Alpha 2 revision 2

Version `2.0.0-alpha.2`, revision 2, build `2026-12-04-alpha.2.r2`. This Preview release builds on Alpha 2 revision 1 and requires the v1.9.13 updater bridge.

## Appearance presets

| Preset | Appearance |
| --- | --- |
| Liquid Glass | Rounded translucent surfaces with artwork tint |
| Minimal | Warm flat surfaces and subtle dividers |
| OLED | True black with monochrome controls |
| Immersion | Violet lighting and a larger album cover on wide Now Playing layouts |
| Performance | Flat slate panels, square edges and cyan accents |

Existing appearance preferences carry forward. Select a preset to apply its updated look. Custom presets and profile backups save the surface style. Low-RAM, Reduce Motion and keyboard focus remain independent settings.

## Validation

| Suite | Checks passed |
| --- | ---: |
| Preset visual comparison on Home and Now Playing with Low-RAM on and off | 1 |
| Alpha 2 personalization and backup | 9 |
| Update bridge, Release channel, exact r1 upgrade and rollback | 10 |
| Alpha 1 selectors, accessibility, Recents and diagnostics | 6 |
| Context playback, album and playlist replay and duplicate rows | 13 |
| Search, startup, recommendations and card gestures | 9 |
| Lyrics prefetch, rapid skips, timing and Low-RAM | 13 |
| Spotify Connect, queue, shuffle and repeat | 4 |
| Search fallback, held Backspace and artwork drag | 12 |
| **Total** | **77** |

The Chromium fixture applied all five presets to the same music and screens. It verified the palette, monochrome OLED background, larger Immersion artwork on a wide display, Performance wallpaper behavior and the Low-RAM and Reduce Motion controls. The exact r1 package upgraded to r2 and restored r1 with a saved custom preset, history and Preview selection. Spotify desktop and physical touchscreen validation remain open.

## Manual retest

Install from **Settings → Updates → Preview** and confirm build `2026-12-04-alpha.2.r2`. In **Appearance & glass**, apply each preset. Compare Home, Settings and Now Playing with the same song. Repeat with Low-RAM enabled. Change one appearance preference and verify the selector says Custom while the surface style stays active. Save and reapply that appearance after restarting Spotify.

- Update package SHA-256: `1423240582930002eee198a01b258955e9c59cb210f275c4af09fe84b99667a6`
- Runtime JS and CSS SHA-256: `def183786fb7eada590aa945894d85cca323021d57b1bb6f2283f2b97aa81c81`
