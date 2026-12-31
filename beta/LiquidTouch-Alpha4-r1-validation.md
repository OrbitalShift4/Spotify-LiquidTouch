# Alpha 4 Revision 1 — hybrid performance Preview

Date: 2026-12-31. Original Alpha 3 R4 source: 319ec4b084578c77c351a6f6ddb7092c6f135696.
Existing Spotify Desktop/Spicetify runtime, original CSS and update protocol retained.
No standalone engine or extra installation. Stable is not part of this publication.

## Controlled performance comparison

Chromium headless fixture, 1024 × 600 viewport, 130% text / 120% UI scales,
4× emulated CPU slowdown; identical original and candidate fixture, synthetic
native catalog activity and eight touch swipes. Three player open-close cycles
are measured separately. External network blocked; fictional metadata only.
CDP measures main renderer tasks, not whole-process CPU or physical GPU load.

| Measurement | Alpha 3 R4 | Alpha 4 R1 |
|---|---:|---:|
| Idle irrelevant host mutations, catalog scans (1.8 s) | 9 | 0 |
| Idle script execution (seconds) | 0.3384 | 0.0465 |
| Eight swipes, cumulative script execution (seconds) | 1.0682 | 0.3976 |
| Eight swipes, aggregate renderer task time (seconds) | 5.8327 | 4.4508 |
| Eight swipes, frame interval p95 (ms) | 50.0 | 33.4 |
| Eight swipes, page preview JS method time (ms, inclusive) | 415.4 | 181.1 |
| Eight swipes, settlement JS method time (ms, inclusive) | 602.2 | 266.4 |
| Three player open/close cycles, renderer task time (seconds) | 3.2049 | 2.1303 |
| Three player open/close cycles, script time (seconds) | 0.5789 | 0.3381 |
| Three player open/close cycles, reveal JS calls | 82 | 12 |
| Player frame interval p50 (ms) | 33.3 | 16.7 |
| Player frame interval p95 (ms) | 83.4 | 83.4 |

These are a single final controlled pair, not a statistically robust guarantee.
Earlier runs also showed consistently reduced catalog/gesture JS work but noisy
frame timing. In particular, the player p95 did not improve in this run.
The candidate temporarily retained more DOM nodes and JS heap during the swipe
scenario; these are not process RSS or a measured sustained memory reduction.
Raw data and methodology are in experiments/rust-hybrid/performance-comparison.json
and tests/performance.cjs. No real mini-PC Task Manager CPU or memory result is
claimed. Spotify renderer, audio and Chromium remain present.

## Validation

- 3 Rust tests pass.
- 2 Node checks pass: exact CSS/integrity/loader/version compatibility; Rust and
  JS worker ordered search parity, fallback and generation replacement.
- 7 Chromium browser test groups pass, including exact search with 10,000
  fictional rows and four locales; normal Settings Preview-update path through
  the existing 1.9.13 loader, preferences/history retention, Library filters,
  stale query cancellation, blocked worker fallback, reload and rollback.
- 9 targeted regression groups pass: scoped catalog observation; real title/
  DOM mutations; library-only updates; swipe/scroll/interruptions; player
  reveal reversal; synchronized lyrics/seek/reset; native modal rescue;
  root replacement; low-memory pagination.
- Four settled screenshots (Home, Search, Library, Now Playing) are pixel
  identical in this fixture. Original CSS is byte-for-byte identical.
- Update bundle uses SHA-256 integrity, valid JS syntax and the original
  release ordering. Rust/WASM payload is 21,131 bytes before encoding.
- No automatic main-branch publishing workflow is triggered by the beta
  branch publication. No external engine or user API key is introduced.

Live Spotify playback, physical touchscreen/GPU performance, total Spotify
process memory and prolonged Windows mini-PC operation remain unverified.
This is a Preview, not a Stable promotion.
