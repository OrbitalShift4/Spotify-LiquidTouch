# LiquidTouch hybrid performance — Alpha 4 Revision 1

Baseline: Spotify-LiquidTouch Preview **2.0.0-alpha.3 revision 4**, commit
`319ec4b084578c77c351a6f6ddb7092c6f135696`. This is an optimized version
of the existing Spotify/Spicetify extension, not the standalone Native player.

## Update

On an existing 1.9.13+ loader, open **Settings → Updates → Preview → Check now**,
then confirm the available update. Nothing else needs to be downloaded or
installed. The existing update protocol validates the bundle. Use Settings →
Updates → Restore previous runtime to return to the previous installed build.
Stable is not changed by this release.

## Optimization scope

- Original UI, CSS, Spotify Desktop integration, lyrics/provider access,
  profile storage, themes and settings remain in place.
- Eliminate unnecessary catalog scans triggered by unrelated Spotify DOM
  changes. Scope real catalog refreshes to Home or Library, defer while
  gestures settle, avoid redundant layout reads, and reuse extracted card data.
- Cache gesture geometry and navigation nodes, avoid rewriting unchanged
  styles, and animate owned pages without cloning/reparenting the outgoing
  page. Defer destination rendering until transition settlement; preserve scroll.
- Cache player reveal targets. Browser-driven open/close animations preserve
  the original geometry and cubic easing and synchronize when interrupted;
  the original frame-driven path remains available for unsupported/low-memory
  configurations.
- Improve artwork observer lifecycle and bounded Library card reuse. Use
  linear deduplication, skip empty filters, and update only old/new active
  lyric lines rather than iterating every line on each lyric tick.
- Lazily run Rust WebAssembly UTF-16 exact substring search in a local Web
  Worker for 1,024–10,000 listening-history rows. Preserve locale-specific
  dates, order and duplicate plays. No credentials or network requests in the
  worker; terminate when no query or dialog closes. Cached JavaScript fallback
  preserves all rows if the worker/WASM is unavailable or history is outside
  the supported size range. No worker runs at idle.
- Diagnostics expose `hybridHistoryBackend`, `hybridHistoryWorkerActive`
  and `hybridHistoryWorkerMs`.

## Reproduce

From this directory (Node, Rust with the wasm32-unknown-unknown target, unzip,
Playwright and compatible Chromium are development-only dependencies):

```sh
cargo test --offline
cargo build --release --offline --target wasm32-unknown-unknown
node build.cjs
node stage-preview.cjs
node tests/node.cjs
LT_CHROME=/path/to/chromium node tests/browser.cjs
LT_CHROME=/path/to/chromium node tests/regression.cjs
LT_CHROME=/path/to/chromium node tests/performance.cjs
```

The builder verifies the original runtime checksum, applies exact source-level
patch anchors, embeds the WASM, verifies unchanged CSS, validates JavaScript
and recalculates release checksums. Staging does not publish a feed.
See the release validation document for measurements. Tests use fictional
metadata and a simulated host, not real Spotify authentication or audio.

## Limitations

The browser and Spotify's own rendering/audio processes still run. WebAssembly
offloads large history indexing/search; it is not necessarily faster than
cached JavaScript for the small search kernel. Most UI improvements come from
doing less renderer work, not from changing programming languages.
The controlled Chromium comparison is not a real Windows mini-PC benchmark,
and no real CPU, GPU, frame rate or total memory savings are guaranteed.
