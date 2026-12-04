# LiquidTouch Alpha 3 release and validation

Version **2.0.0-alpha.3**, revision **1**, build **2026-12-04-alpha.3.r1**. The base is approved Alpha 2 r2, build **2026-12-04-alpha.2.r2**. Alpha 3 targets Preview and uses the v1.9.13 updater bridge.

## Release notes

- **Quick Controls** opens from the toolbar and Now Playing. It shows Spotify's playback state, volume, shuffle and repeat, plus the existing device picker, lyrics toggle, appearance presets, Low-RAM and Reduce Motion. Edit controls to reorder or hide items. Dimming affects LiquidTouch and moves in 5% steps.
- **Resume listening** saves a throttled per-profile checkpoint for supported playlists, albums and Liked Songs. It shows the saved position and active device before starting. The runtime confirms the track and its occurrence before seeking to the checkpoint.
- **Sleep timer** accepts whole minutes from 1 to 1440 and supports extension and cancellation. It checks the deadline against wall-clock time and scopes playback changes to the active session and device. End-of-song mode stays with the current occurrence.
- **Queue** adds a touch drag grip and Move up or down buttons for adjacent manually queued items with unique occurrence IDs. A native move sends the existing entries in a new order, with the original prior tracks and Spotify's queue revision. LiquidTouch checks Spotify's resulting order and redirects lyric prefetch to the confirmed next song.

## Automated test evidence

| Suite | Scenarios passed |
| --- | ---: |
| Alpha 3 Quick Controls, resume, sleep and native queue | 11 |
| Upgrade from exact Alpha 2 r2, rollback and Release channels | 10 |
| Alpha 2 preset visuals and personalization, Home and backup | 10 |
| Alpha 1 selectors, accessibility, Recents and diagnostics | 6 |
| Context playback, album and playlist replay and duplicates | 13 |
| Search, startup, recommendations and card gestures | 9 |
| Lyrics prefetch, rapid skips, timing and Low-RAM | 13 |
| Spotify Connect, queue Play and Remove, shuffle and repeat | 4 |
| Search fallback, held Backspace and artwork drag | 12 |
| **Total** | **88** |

The Alpha 3 suite exercised M3-001 through M3-015 with the bundled runtime in Chromium. The Spotify host, native queue adapter, touchscreen and delayed clock were simulated. The Release channel suite covered CH-01 through CH-13 and CH-15. CH-14 compares the live feeds after publication.

## Manual checklist

Install from **Settings → Updates → Preview → Check now**. Confirm build **2026-12-04-alpha.3.r1** before entering results. [Alpha 3 checklist](https://docs.google.com/spreadsheets/d/1277ZDky6urxyVCikjYXiKlDG9EkVtvzdSGxcv6c6a-Y/edit#gid=4003)

| ID | Test on Spotify desktop |
| --- | --- |
| M3-001 | Open Quick Controls. Use Play/Pause, Shuffle, Repeat, Mute and Volume. Change the same controls in Spotify and check that the panel reflects them. |
| M3-002 | Choose an available device, toggle lyrics, apply a preset, change Low-RAM and Reduce Motion, and move the interface dimming slider. |
| M3-003 | Move and hide a control, then restart Spotify. Check the order and visibility. Close the panel and pull down for Quick Search. |
| M3-004 | Play partway through a playlist song and restart. Open Resume listening, confirm the device and verify the context, song and saved position. |
| M3-005 | Use a playlist with the same song twice. Save playback on its second occurrence and verify Resume and Next follow that row. |
| M3-006 | Open Resume while a remote device is active. Check the confirmation before proceeding. For an unavailable song or context, verify that it never seeks on a different song. |
| M3-007 | Start a one-minute sleep timer, extend it and cancel it. Check the countdown and confirm playback continues past its original deadline. |
| M3-008 | Let a timer expire during playback. Repeat with the computer asleep across the deadline and verify the intended session pauses with the same queue. |
| M3-009 | Use End of this song with Repeat one. Seek forward near the end, then repeat using a manual skip and verify it cancels the second timer. |
| M3-010 | Start a timer and switch playback devices. Repeat with a Spotify restart across the deadline. Check that unrelated playback continues. |
| M3-011 | Manually queue three songs. Drag one using the grip and compare the order in Spotify's native queue. Check the playing track. |
| M3-012 | Queue the same song twice with a different song between the copies. Use Move up or down and confirm the chosen copy moves. |
| M3-013 | Change the queue in Spotify during a drag. Verify the move is cancelled and the panel reconciles to Spotify's order. |
| M3-014 | Check a session without verified reorder support. The reason should be visible and existing Play and supported Remove actions should work. |
| M3-015 | Change the first upcoming track with a native move. Skip forward and check that the lyrics correspond to the new track. |

## Known limits

- Native queue writes depend on Spotify's desktop client exposing a matching Spicetify queue and revision. Moves are limited to adjacent groups of explicitly queued items with unique IDs. Host compatibility awaits real Spotify testing. [Spicetify Queue reference](https://spicetify.app/docs/development/api-wrapper/properties/queue)
- Sleep timers belong to the running Spotify session. End-of-song mode targets the last 300 milliseconds of the same occurrence and clears if it observes a different occurrence first.
- Resume requires an identifiable occurrence and a confirmed playback device. Some Spotify sessions cannot supply both. Real Spotify desktop and physical touchscreen retests are pending.

- Update package SHA-256: `feb1baf34fa69ebf00b07d66fc77865271ce57688cd71fc7a0e3a429a62f6222`
- Runtime JS and CSS SHA-256: `93bc9add189145efc4b5879f4506085d85929177f416728ee47ccedb506f9b87`
