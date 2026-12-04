# LiquidTouch Alpha 2 validation

Version `2.0.0-alpha.2`, revision 1, build `2026-12-04-alpha.2.r1`. Built on approved Alpha 1 r4 `2026-12-03-alpha.1.r4`. This package targets Preview and requires the v1.9.13 updater bridge.

## Changes

- **Appearance** adds Liquid Glass, Minimal, OLED, Immersion and Performance. Custom presets can be saved, renamed, duplicated, applied, deleted and exchanged as JSON. Applying a preset keeps Low-RAM, Reduce Motion and text accessibility settings.
- **Home** adds an editor for moving shelves, choosing which ones to show and restoring the default order. Hold an album, artist or playlist card to pin it. Pin order and rotation of Spotify recommendations work independently.
- **Profile backup** exports selected categories and previews merge or replacement before saving. Replacement and imports from a different or unrecognized profile require confirmation. History keeps distinct plays of the same track. The import journal recovers changes if a write fails partway or the app closes before commit.

## Automated results

| Suite | Passed |
| --- | ---: |
| Alpha 2 appearance, Home, backup and interruption recovery | 9 |
| Updater, Release channel, package integrity and rollback | 9 |
| Alpha 1 selectors, accessibility, Recents and diagnostics | 6 |
| Context playback, album and playlist replay and duplicate rows | 13 |
| Search, startup, Home recommendations and card gestures | 9 |
| Lyrics prefetch, rapid skips, timing and Low-RAM | 13 |
| Spotify Connect, queue, shuffle and repeat | 4 |
| Search fallback, held Backspace and artwork drag | 12 |
| **Total** | **75** |

Chromium used an offline Spotify fixture with touch emulation. The keyboard and artwork-drag suite used a simulated host in Node. The updater suite upgraded the exact approved r4 package to Alpha 2, restored r4, exercised the v1.9.13 bridge and checked the Release channel behaviors in CH-01 through CH-13 and CH-15. CH-14 uses the live feed and branch verification after publication.

The backup tests covered distinct plays of the same recording, importing a file twice, a second profile's history, file validation, profile confirmation, an IndexedDB transaction abort and recovery of an uncommitted import at startup.

## Manual checklist

On Spotify desktop, open **Settings → Updates**, choose **Preview**, check for updates and confirm **2.0.0-alpha.2**. Match the running build to `2026-12-04-alpha.2.r1` before filling the [Alpha 2 checklist](https://docs.google.com/spreadsheets/d/1277ZDky6urxyVCikjYXiKlDG9EkVtvzdSGxcv6c6a-Y/edit#gid=4002).

| IDs | What to test |
| --- | --- |
| M2-001 through M2-004 | Try the five presets with Low-RAM and Reduce Motion enabled. Check a migrated custom appearance, change a single setting, then save, rename, duplicate, export, delete and reimport a custom preset. |
| M2-005 through M2-007 | Move or hide a recommendation shelf, restart Spotify and refresh Home. Pin an album, artist and playlist from their card menus, then reorder and unpin them in Edit Home. Check playback during editing and restore the default shelf order. |
| M2-008 through M2-012 | Export selected categories and inspect the JSON. Preview a merge and a replacement with test data. Reimport the same file and check repeated plays. Try a malformed or wrong-profile backup. The storage interruption tests were exercised with the simulated host. |
| M2-013 through M2-037 | Retest the inherited playback, search, touchscreen, lyrics, queue, accessibility, Recents and update behaviors that matter to your setup. |
| CH-01 through CH-15 | Exercise Stable, Preview and Advanced custom feeds. Verify immediate checks, persistence, stale-response handling and the confirmation for return to Stable. |

## Limits and choices

- Spotify desktop file dialogs, actual playback and physical touchscreen behavior await manual validation.
- Home uses native shelf IDs where Spotify provides them and otherwise uses the shelf title. Spotify can temporarily withdraw or rename a recommendation shelf.
- Profile backups are limited to 32 MiB per file. They omit credentials, executable content, custom feed URLs, update preferences and the saved play limit. An import that would exceed the local saved play limit requires a higher limit or a smaller selection.

## Release integrity

The checksum file includes the manifest, update JSON, this report and the Chromium idle sample. The manifest records both transition-file hashes. The source patch applies to the approved Alpha 1 r4 working tree.

- Update package SHA-256: `bec08fb80464337b46c5311ffa972c1e230aff19477990cff24c2196da828761`
- Runtime JS and CSS SHA-256: `37f907c5cfb3e903e5c1318dd57d83ae8bceae568ea91e50ac0f516c7dbfedc4`
