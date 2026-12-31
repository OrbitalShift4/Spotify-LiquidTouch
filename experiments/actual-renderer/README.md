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
