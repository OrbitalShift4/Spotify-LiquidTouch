# LiquidTouch hybrid performance — Alpha 4 Revision 2

Baseline source: Spotify-LiquidTouch Preview 2.0.0-alpha.3 revision 4,
commit `319ec4b084578c77c351a6f6ddb7092c6f135696`. Revision 2 is based
on the earlier R1 optimization and owner reports of persistent swipe CPU
spikes and higher total Spotify memory.

## Update

On the existing 1.9.13+ loader choose **Settings → Updates → Preview →
Check now** and confirm. Nothing else needs to be downloaded or installed.
Restore previous runtime returns to the previous installed build. Stable
and the separate Native project are not changed.

## Revision 2

- **Lightweight page transitions** default on (Settings → Appearance & glass).
  A tab swipe animates just the navigation indicator until release and
  slides the actual destination in once, rather than building/moving two
  page DOM trees. Now Playing uses a shorter single-surface transform instead
  of clipping and moving several layers. Motion-only CSS briefly avoids dynamic backdrop sampling during
  transitions; settled glass, wallpaper, typography and layout are preserved.
  Disable the switch to restore the previous two-page gesture and reveal.
- Retain at most one bounded detached Library page, up to 600 descendant
  nodes. Large Home/Library/detail/result DOM trees are not retained between
  tabs. Remove the R1 weak per-card cache, restore Library scroll independently.
- Normal mode initially renders 48 cards per shelf, 8 native Home shelves
  and 100 detail tracks; existing Show more controls expose all loaded items.
  Low-RAM mode remains available with smaller limits. Search/filter still
  sees all loaded metadata. Reduce artwork, lyrics, search and details cache
  high-water marks; discard abandoned queued artwork work, and avoid decoding
  adjacent tracks merely because the player opens with lightweight motion.
- Original Spotify playback, catalog APIs, lyrics, account, updates,
  user collections, settings and persistence remain unchanged.

## Revision 1 optimization retained

Scoped Spotify catalog observation; defer catalog scans while gestures
settle; cached gesture geometry and registry of navigation nodes; reduce
unchanged CSS writes. Linear Library duplicate elimination; update only
previous and next active lyric line; correct lazy artwork observer lifecycle.
A lazy Rust WebAssembly UTF-16 exact substring search runs in a local worker
for 1,024–10,000 listening-history rows. No network or credentials; worker
terminates when dialog/query closes, and equivalent cached JavaScript
fallback preserves all results. Rust is for off-main-thread history work,
not control over Chromium's renderer.

## Reproduce

From this directory (Node, Rust with wasm32-unknown-unknown target, unzip,
Playwright and compatible Chromium are developer-only dependencies):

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

The build verifies the original R4 runtime checksum, applies exact source
anchors, embeds the WASM, appends transition-only CSS, validates JS and
recalculates integrity hashes. Staging does not publish a feed. See release
validation notes for measurements. Tests use fictional metadata and an offline
simulated Spotify host; real process CPU, GPU, RAM and physical touchscreen
performance need the actual Windows device. Chromium and Spotify's own
audio/UI processes remain present; lower JS heap does not guarantee lower
whole-process RSS.
