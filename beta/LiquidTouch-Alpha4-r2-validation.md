# Alpha 4 Revision 2 — renderer and memory correction

Owner report after R1: CPU still spikes noticeably during swiping; whole
Spotify RAM increased. R2 targets renderer workload and live DOM retention,
not merely moving more JavaScript into Rust.

## Changes

- Default lightweight transitions move the navigation indicator during drag
  and slide the real destination into place on release. No second page DOM
  preview during a lightweight gesture. Moving browse glass temporarily
  avoids dynamic backdrop sampling. Now Playing uses a shorter single
  translate transform rather than clip-path plus three transform animations.
  Disable Lightweight page transitions in Settings → Appearance & glass to
  restore the earlier full preview and reveal. The settled visual design is
  unchanged. This is a deliberate animation behavior trade-off.
- Only one bounded detached Library fragment, up to 600 descendant nodes,
  can be retained. Remove R1's weak card reuse; avoid retaining large
  detached pages. Initial 48 cards per shelf, 8 native Home shelves and
  100 detail tracks, with existing Show more controls keeping loaded content
  accessible. Full loaded metadata remains searchable. Lower cache limits;
  discard abandoned queued artwork; no eager adjacent-track decode when
  lightweight transitions are enabled.
- Rust history worker, existing Spotify APIs, persistence, playback,
  settings and existing update/rollback protocol are retained.

## Controlled Chromium comparison: exact R1 versus R2

1024×600 fixture, 130% text and 120% interface scale, 4× emulated CPU
slowdown, fictional metadata, network blocked. CDP renderer measurements,
not Windows Task Manager percentages or GPU/process RSS.

**Held drag probe**, 45 touch movements while Library is open; no route
commit or screenshot capture in timed interval. Alternating R1/R2/R2/R1
runs; mean of two runs each.

| Metric | R1 | R2 |
|---|---:|---:|
| Renderer task time / elapsed time | 39.61% | 13.33% |
| Renderer task duration (s) | 1.186 | 0.312 |
| Style recalculation duration (s) | 0.2070 | 0.0085 |
| Style recalculation count | 182 | 5.5 |
| Incoming preview trees during drag | 1 | 0 |
| Mounted Library cards (initial batch) | 103 | 48 |

The task fraction decreased by 66%. This is a controlled workload fraction,
not a claim of a 66% drop in physical machine CPU utilization.

**End-to-end fixture**, eight touch swipes and three player open-close
cycles, one final comparison pair:

| Metric | R1 | R2 |
|---|---:|---:|
| Eight swipes: total renderer tasks (s) | 5.7093 | 3.4956 |
| Eight swipes: script time (s) | 0.5686 | 0.3272 |
| Eight swipes: style recalculation (s) | 1.3626 | 0.2848 |
| Eight swipes: frame interval p95 (ms) | 50.0 | 49.9 |
| Three player transitions: renderer tasks (s) | 2.2482 | 1.6776 |
| Three player transitions: frame interval p95 (ms) | 100.0 | 116.7 |
| Retained DOM nodes after GC | 3804 | 3144 |
| JS heap after GC (MiB) | 13.33 | 4.16 |
| Cached detached pages | 2 | 1 |

Swipe p95 is effectively unchanged. Player p95 was worse in this sample
despite lower aggregate task time and shorter animations. Frame timing
varied considerably across preliminary runs; no guaranteed FPS or peak
CPU improvement is claimed. Retained node and JS heap metrics exclude
decoded artwork, GPU allocation and other Spotify processes. Total Spotify
RAM and physical mini-PC performance remain unverified. The original
Spotify Desktop/Chromium/audio processes are still required.

Four settled 1024×600 screenshots compared after motion cleanup: Home,
Search, Library and Now Playing. Mean absolute per-channel differences
were respectively 0.00103, 0.00111, 0.00090 and 0.0191 out of 255
(very small differences in timing-sensitive progress/text); layout and
original settled CSS are preserved. Motion CSS is appended only for
the temporary browse transition state. No visual substitution.

## Validation

- 3 Rust unit tests and 2 Node test groups passed; checksum and original
  CSS plus motion-only rules, revision ordering and worker fallback verified.
- 7 browser groups passed including R1→R2 same-version revision update
  through the existing Preview feed via Settings, history/preferences
  retention, reload, rollback and localized Rust/JS history results.
- 12 regression groups passed: scoped catalog changes, Library filtering,
  single-page and alternate full-fidelity swipes, scroll restoration,
  interrupted/reversed and vertical player gestures, 400-item library
  synthetic bulk data with Show more and full metadata search, detached
  cache bounds, synchronized lyrics, native modal rescue, root replacement
  and low-memory pagination.
- Held drag probe passes in all four runs, including touch cancellation
  and overlay cleanup. Four settled-screen captures compared.
- Raw data: experiments/rust-hybrid/drag-r2-comparison.json and
  experiments/rust-hybrid/performance-r2-comparison.json.
- No new external engine, account, installation or GitHub Actions run.
  R2 is the Preview only; Stable remains unchanged.

After updating, fully exit/relaunch Spotify once before comparing fresh
process memory (the browser can keep allocations after a hot runtime swap).
The existing Lighter glass and Low-RAM options remain available separately
to diagnose persistent rendering or memory pressure on the actual device.
