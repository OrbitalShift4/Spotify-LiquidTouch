# LiquidTouch 2.0.0-alpha.3 revision 2

Preview build `2026-12-04-alpha.3.r2` follows `2026-12-04-alpha.3.r1` and uses the v1.9.13 updater bridge.

## Release notes

- Queue drag and Move up or down use the native queue state exposed by current Spicetify runtimes and recognize eligible entries by occurrence. LiquidTouch submits the existing native entries with Spotify’s revision and checks the resulting order. The playing track and context rows stay in place.
- After a confirmed move, lyrics prefetch follows the first upcoming song and discards obsolete results.
- Sessions without verified native reordering display an explanation. Play and supported Remove actions remain available.

## Test evidence

The exact r1 build reproduced the failure in Chromium against a simulated Spotify host using the current queue shape. Drag and Move were disabled while Remove worked. The r2 build confirms drag and Move through the same native queue path. The fixture includes duplicate song URIs with different occurrence IDs, same-revision acknowledgments, stale and rejected moves, and an obsolete lyric response.

| Automated suite | Scenarios passed |
| --- | ---: |
| Alpha 3 Quick Controls, resume, sleep and native queue | 13 |
| Release channels, runtime integrity, exact upgrades and rollback | 11 |
| Alpha 2 preset visuals, personalization, Home and backup | 10 |
| Alpha 1 selectors, accessibility, Recents and diagnostics | 6 |
| Context playback, album and playlist replay and duplicates | 13 |
| Search, startup, recommendations and card gestures | 9 |
| Lyrics prefetch, rapid skips, timing and Low-RAM | 13 |
| Spotify Connect, queue Play and Remove, shuffle and repeat | 4 |
| Search fallback, held Backspace and artwork drag | 12 |
| **Total** | **91** |

Chromium used a simulated Spotify host, touch events and system sleep. The updater suite exercised CH-01 through CH-13 and CH-15 on r2. CH-14 compares the live feeds after shipment.

## Manual retest

Open **Settings → Updates → Preview → Check now** and confirm installation of build `2026-12-04-alpha.3.r2`. Run these checks in Spotify desktop. Real Spotify, physical touchscreen and live lyric availability remain to be validated.

| ID | Retest |
| --- | --- |
| M3-011 | Explicitly add three tracks to the queue. Drag one by its grip, then move it with the Up and Down buttons. Check the order in Spotify’s native Queue after each move and confirm the playing track stays fixed. |
| M3-012 | Queue songs A, B, A, C, then move the second A down. Check the native order A, B, C, A and verify playback has continued on the same track. |
| M3-015 | Move a different song with known lyrics to the first upcoming position. Use Next and confirm its lyrics load. Repeat while lyrics are still loading for the previous candidate if possible. |

Queue reordering requires a verified native state and at least two adjacent manually added entries with unique occurrence IDs. Spotify’s native context recommendations stay in their existing order.

## Integrity

- Update package SHA-256 `415d079815f39513a08ee892ea7852f64bd5b0a1ad37cb9e94659b5bebcc8f8b`
- Runtime JS and CSS SHA-256 `5e0453d1a373697ab98273d33e9fa7b6c52bb9b3d22bc6de04c31e12a2855329`
