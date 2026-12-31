# Actual renderer investigation (R4 — not a release)

This branch starts from the exact Alpha 3 R4 rollback. The Preview and Stable feeds are not modified. The owner-provided diagnostic report stays private; no hardware identifiers or raw device reports are committed.

## Four workstreams

* Hidden native rendering: a **diagnostic-only** CSS variant skips the already invisible native main subtree during a held tab gesture. Native library measurement is kept intact, and native modal / fallback pages are excluded. This is not included in the combined candidate; virtualized native content may depend on the original geometry and must be verified on hardware.
* Page lifecycle: speculative page previews no longer write page-wide custom-page state; redundant native layout attributes and repeated geometry reads are removed. Catalog mutation refreshes are delayed until the incoming/outgoing transition finishes, not discarded. Full page cache/rebuild policy is unchanged pending specific attribution.
* CSS invalidation: non-inherited navigation weights are applied only to the original button and SVG consumer, preserving their same color-mix formulas, label inheritance and animations. No extra surfaces, artwork cache or replacement visuals.
* Timed animation: Web Animations interpolates the original clip and three transforms with the mathematically equivalent cubic ease-out curve. Interactive drag still uses the original implementation. Interruption, unsupported animations and low-memory mode return to the original path. GPU compositing is not guaranteed for clip-path.

## Validation

The Linux Chromium fixture uses synthetic data and software rendering. Nine variant runs passed actual held/committed gestures, player open/close, partial reveal, interruption and cleanup. Timing results are mixed: they do not establish a meaningful combined improvement on physical hardware. First runs include screenshot overhead. The curve test checks 25%, 50% and 75% reveal positions across three viewport sizes; after warming the player content, the nine comparisons were pixel-identical. Eight other screen comparisons had at most 0.0295% of pixels differing by more than five channel values. The live injection test performed eight successive mounts and restored the original R4 on reload without page errors. These are regression checks, not a claim of exact visual parity across every Spotify state.

The standalone Windows runner embeds SHA-256-verified, compressed runtime-only variants; it never calls the updater, writes a Spotify installation file, or changes a release feed. It reloads the original R4 between passes and afterward, and launches the diagnostics listener on loopback only. Version 1.1.3 closes the diagnostic Spotify session without relaunching after collection, retains audible prompts and a distinct completion cue, and writes only a local Desktop ZIP (TEMP fallback). No cloud sync, upload, or account setup is performed. The first pass mounts into the verified newly launched original R4; later passes schedule a document reload, reconnect only to the verified original R4 target, and reject stale contexts using a page-local marker. An owner report from 1.1.2 contained zero benchmarks; it failed before the first measured phase, but did not record the exception. Version 1.1.3 records sanitized stage/exception metadata, valid phase counts and uses descending failure tones instead of the completion cue for incomplete reports. This is a runner reliability change, not an optimization result. All variants use identical numeric method instrumentation. Two instrumented R4 controls bracket two combined runs; separate single-factor tests and CPU sampling profiles isolate remaining causes. Profile URLs, stack strings and raw events are not written. Windows PowerShell and physical GPU testing are not available in this development environment; the user previously successfully ran the parent diagnostic utility, but this new runner is not yet Windows-validated. If the connection drops or the script is interrupted, fully quit/restart Spotify normally to restore its installed runtime and remove debugging.

Generate:
```
node generate-runner.cjs /path/to/LiquidTouch-Renderer-Experiment.ps1
```

## Release gate

No Preview publication authorized by these fixture results. Compare unprofiled base and combined runs using per-phase Windows CPU, p95/p99 frame intervals, peak private commit and working set; exclude CPU intervals crossing boundaries. Require repeatable significant improvement (target at least 20% reduction in gesture CPU or high-percentile latency without regression in the other), no material memory increase, valid gestures and an original-build restore. Use measured per-method counts and inclusive timings/profile attribution to select isolated changes rather than keeping an ineffective combined candidate. Do not treat native hidden diagnostic as a permanent change without content, accessibility and native fallback validation.

## Player-preparation follow-up (diagnostic 1.2.0)

The completed owner A/B established that local navigation colour invalidation and page lifecycle are useful candidates, but the old combined build did not pass the complete release gate. This follow-up retains the original timed and finger-following player animation implementations, native dialog semantics, CSS, artwork, lyrics, and playback-provider calls. It excludes the experimental WAAPI settle and hidden-native suppression from the new refined candidate.

Isolated changes:
- `player-prep`: skip geometry reads for the **hidden** quick-search results (the real reveal always calls the geometry updater); guard redundant keyboard, quick-search, lyrics state, timing-label and ARIA writes. Keep cancellation, focus, dialog and lyrics operations. Guard already-empty reveal transforms without changing the original transform or interpolation.
- `player-paint`: distinguish a change in modal visibility from a change in media metadata. Continue painting current progress, recording history, checking playback/sleep policy and handling explicit render invalidations. Avoid redundant full control paints when metadata is unchanged.
- `player-focused`: both player changes.
- `refined`: both player changes plus prior CSS colours and lifecycle candidate, with additional idempotent page heading/nav/visibility writes. No WAAPI substitution or hidden-native change.

`node player-preparation-test.cjs` executes actual extracted controller methods against a deterministic mock DOM, checking preserved control-state output, player reveal, modal/focus calls, history/lyrics/progress operations, visible search bounds, keyboard parenting, timing restrictions, full repaint on metadata change and explicit invalidation. The stable player opening path reduced counted mock writes from 72 to 26 (prep), 47 (paint), and 1 (combined), and removed three hidden-panel geometry reads. These are **operation counts, not timing or a measured CPU savings**. Test asserts the original timed animation function is unchanged and no new CSS is introduced beyond the already-tested local navigation weights. Browser tests require an executable Chromium installation; the current workspace lacks its binary, so new screenshot/gesture comparisons and real Windows/CEF timing are outstanding. The previous fixture results are not reused as proof for this new code.

The 28-phase 1.2.0 runner has two R4 and two refined controls, isolated preparation/paint/combined-player and local-colour passes, plus separate base/refined CPU profiles. It records numeric substeps (including native player `showModal`) and pass-level memory snapshots before/after an attempted GC, outside all measured phases, to separate retained memory from collection timing. No GC is requested during measured gestures and no process trimming is used. Unknown host CPU costs still require the actual session.

Release gate remains unchanged: no Preview update until meaningful repeatable physical CPU or high-percentile frame-latency gains without regressions in other interaction types, no material memory regression, and visual/functional parity. Compare all phases, and do not extrapolate mock operation reductions to physical performance.

## Completed 1.2.0 benchmark and next experiment (1.3.0)

All 28 owner benchmark phases completed, no warnings, original R4 restored and
Spotify shut down. For untraced phases, sum all Spotify process CPU per
same-phase sample, time-weight by interval; average the two baseline phases
and two refined phases for each interaction. Peak is the mean of each run's
sampled maximum. Frame p95/p99 are averages of each run's quantile, not pooled
frame distributions. Method times are inclusive and overlap.

| Interaction | Mean CPU base/refined (%) | Peak CPU base/refined (%) | Frame p95 base/refined (ms) | p99 base/refined (ms) | Mean private MiB base/refined |
|---|---:|---:|---:|---:|---:|
| Held swipe | 21.89 / 21.32 | 44.86 / 33.48 | 17.00 / 16.90 | 33.40 / 33.40 | 1057 / 1020 |
| Committed swipe | 23.67 / 24.20 | 43.05 / 42.53 | 41.80 / 41.75 | 117.05 / 133.75 | 1051 / 1033 |
| Player cycles | 23.03 / 22.51 | 40.81 / 42.63 | 21.35 / 19.65 | 200.55 / 208.95 | 1087 / 1089 |
| Held player | 25.21 / 21.08 | 43.17 / 31.46 | 92.00 / 91.85 | 225.65 / 200.35 | 1101 / 1109 |

Held-player CPU is noisy: original A/B run means were 31.8% and 18.6%; refined
21.5% and 20.6%. The refined candidate fails the release gate: no repeatable
material end-to-end navigation or repeated player improvement, and committed
swipe p99 regresses. Isolated local colours did not repeat the large prior gain.
The refined held preview construction time decreased 88.0 to 30.0 ms (-66%);
committed keyboard method time decreased 221.6 to 0.3 ms (-99.9%), but
settlePageGesture stayed near 392 ms. For held player, preparePlayer declined
572.1 to 520.4 ms, of which native showModal accounted for 566.45 and 518 ms
respectively. The cycle timings did not improve. Native modal activation is
the next target, not the reveal interpolation. Its exact internal contribution
(inertness, focus, style/layout, other native host work) remains unknown.

After GC, baseline end private memory was 1031/1019 MiB; refined 1014/1044 MiB.
No evidence of a large retained-memory regression in these short tests; this
does not establish absence of long-running leaks or exact physical memory.
Raw diagnostic archives and user-specific data are not checked into Git.

1.3.0 defaults to a shorter 11-phase experiment: ABBA baseline and modal-focus
player cycles/held tests, two separately traced held-player phases and a
24-sample synchronous diagnostic-only modal microbenchmark. `-FullComparison`
retains the 28-phase previous matrix. The modal-focus variant keeps native
showModal, original CSS and animation, and synchronously transfers focus to
the original close control after native activation; it separates modal
activation and explicit focus timing and records the final focus and modal
state. Temporary autofocus changes are restored even if opening fails. Focus
event ordering may differ, so this variant is not accepted for production.
The microbenchmark compares actual player, preflushed player, split focus,
minimal native modal, nonmodal and pre-inert already-hidden native surfaces.
It records setup, open, close and cleanup separately so moved work does not
count as a gain. The nonmodal and inert ablations are **not proposed features**;
all calls are synchronous open/close without a visible animation and restore
prior focus/inert attributes. Actual CEF behavior must be measured; mock DOM
checks prove only restoration and unchanged source animation/CSS. No preview
or stable update.
