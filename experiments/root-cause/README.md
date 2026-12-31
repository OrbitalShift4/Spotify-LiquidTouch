# Alpha 3 Revision 4 root-cause investigation (test only)

**Release gate:** No changes to Preview or Stable unless the same behavior and
visuals are preserved and an improvement is repeatable. This source-only
experiment is based on the exact R4 restored tree
`fab7efc4e60a645278848aa9f2335a862b090293`, beta
`9fdaf5e468ae74b27489ea0867b185e0a721ddd8`.
All changes are confined to this folder; no patch is injected into Spotify.

## Test environment and method

Existing headless Chromium on Linux, ANGLE Google SwiftShader (software renderer).
Original R4 exact JS and CSS inside the original local gallery fixture, with a
test hook exposing the controller; 1024x600, 130% text / 120% UI scale, identical
synthetic artwork, paused fixture playback, no network access for the gallery.
CDP touch events, 2x CPU throttle; held horizontal gesture (24 touch updates),
two committed horizontal swipes, two open/close cycles, held partial vertical
player reveal. Verify live incoming preview, actual page routing, and original
partial clip/reveal geometry. Captures before and during gestures. No Spotify
credentials, physical touchscreen, embedded desktop browser, or Windows GPU.
No external music, CI runs, production release, or owner testing.

One-factor diagnostic ablations only: disable backdrop filters; artwork filter;
incoming/outgoing preview paint (still build and route); player clip; nav update;
background render timer; shadows; then separately freeze fractional nav color
updates or selection pill translation. Effects remain present in all candidate
optimizations. All ablations are **rejected as production options**.

Metrics: CDP accumulated renderer task time and style/layout times, rAF interval
p95 (not physical displayed frame timing), DOM counters and post-GC JS heap (not
Spotify total RAM). Separate trace series adds devtools.timeline, cc and user
timing markers; count complete events per scenario and sum their thread-time
(tdur) where available. RasterTask sums across workers, can exceed elapsed wall
time, and do not represent Windows Task Manager percentage. Trace adds overhead;
compare traced runs only with bracketed traced controls, not untraced runs.
The first screening rAF sampler could retain a previous callback briefly; use
its task measurements for screening only. Fixed sampler token in subsequent
runs. Baseline timing variance is substantial, so no isolated favorable run
qualifies as a release.

## Findings

### 1. Player expansion/collapse: filtered album artwork is a major raster cost

Original CSS: `.lt-player-wallpaper img` has blur(28px) saturate(1.1), full-size
artwork and scaling. Ambient artwork has blur(30px) saturate(1.15).
The reveal animates a full-window clip and three child transforms. Both
effects together cause high raster workload in the software renderer.

Original bracketed trace runs 40/44:
- Player open/close cycles: mean 7,520 ms RasterTask worker thread CPU time
  (6,735 and 8,306), compared with ~62 ms Layout thread time.
- Removal of artwork blur/saturation only: 2,278 ms raster CPU time (~70% lower).
- Held vertical reveal: 3,636 ms mean vs 616 ms without artwork filter (~83% lower).
- Removing only the player clip reduced main-thread task time in both screening
  and confirmation, but is a visual break and not a release fix.

### 2. Swiping: dynamic navigation colors trigger repeated paint/style updates

The sliding navigation pill and label/icon colors are driven by fractional
index. `placeNavigation` originally writes an inherited --lt-nav-weight
custom property; CSS color-mix updates both the button and its icon.
`drawPagePreview` also reads getBoundingClientRect() every frame even when
the preview already exists, and rereads button offsets because normal preview
returns before the fallback code caches navigation geometry.

Screening: baseline 390 ms held-swipe renderer task time average; no navigation
updates 145 ms (-63%). In the targeted series, controls 374 ms average; frozen
fractional colors 150 ms (-60%), frozen fractional pill translation 292 ms
(-22%). Do not interpret these single-factor values as additive.

Traced ablation: mean bracketed baseline 212 Paint events during held swipe;
16 with fractional nav colors frozen (-92%). Style recalculation events:
132.5 vs 51 (-62%). RasterTask count: 261 vs 119 (-54%), but the worker
thread raster CPU time itself did not fall in this particular held-swipe
trace. Both task timing and event counts support a paint-invalidation problem,
not proof that the nav color mix is the entire CPU spike on real hardware.

### 3. Other suspects

Removing incoming page preview paint reduced committed-swipe task time in
screening, not held-swipe cost; destroying the desired effect is unacceptable.
Backdrop blur removal alone did not improve overall screening transitions.
Shadows and clock are not supported as major causes in this fixture.
Geometry read/write interleaving is a real source-level inefficiency, but
the geometry-only patch had pixel-identical screenshots and did not deliver
a repeatable material end-to-end performance improvement.

## Candidate optimization paths

All use original motion durations, visual styles and live page previews.
- Geometry caching and stable gesture attribute (pixel-identical in tested states).
- Original CSS filter with artwork layer hints; both artwork layers or player only.
- Separate nav button/pill layers.
- Registered non-inherited navigation color property and explicit local SVG updates.
- Direct equivalent CSS color-mix on text and SVG during fractional gesture.
- WAAPI clip and transform reveal using the original mathematical easing curve,
  preserves JS gesture handler, no reduction of duration. This is experimental;
  interruptions and resize/feature breadth have not received production validation.
- Full-resolution browser-native canvas filter cache: fixture experiment only,
  not production lifecycle (artwork changes, resize, visibility, error recovery).
  No shaders, no quarter-res approximation, no disabling original visual effect.

Results are under results/*.json. The report only asserts what these laboratory
comparisons establish. The full real Spotify renderer and its Windows GPU driver
remain untested; this is an identified cause in the reproducible R4 fixture,
not exact attribution of the owner's Task Manager spike or 1.2 GB total RAM.

## Reproduce

Use existing Node+Playwright and Chromium, unzip; Python Pillow/NumPy for pixel
audit. Supply existing browser executable with LT_CHROMIUM. Each harness supports
LT_PLAN (JSON array of [mode,scale,run]) and LT_RESULT_NAME. See data for exact
run order. No new app dependencies, installer or user downloads.

```sh
node screening.cjs
node benchmark.cjs
node trace.cjs
node native-cache.cjs
python pixel-audit.py
```

Use distinct run IDs/output names and the plans listed in the evidence; default
plans are screening plans. PNG captures are local reproducible artifacts and
not included in this source checkpoint.

## Final result and release disposition — HOLD

44 completed benchmark runs across seven sequential batches. The candidate
with native canvas prefiltering looked promising in the isolated fixture:
mean player cycle task time 2,583 -> 1,221 ms (-53%), p95 rAF 183.3 -> 141.7 ms.
Held vertical task time 341 -> 233 ms. One full 1024x600 RGBA cache is
2,457,600 bytes (~2.34 MiB) plus browser overhead; filtering submission took
22–60 ms in those two initial runs. Capture differences in settled player
mean 0.235 on 0–255 with max 5; held capture differences include movement
timing variation. Not pixel-identical.

A real lifecycle candidate was then implemented within this experiment
(`artwork-cache.js`, source integration in `candidate.cjs`) with idle
generation, source invalidation, resize, original CSS fallback,
low-memory/DPR/size guard and teardown. Both lifecycle runs passed
art replacement, release of old canvas, single-surface check, 900x550
resize, low-memory fallback and destruction.
However, with this more complete implementation, the bracketed controls vs
two lifecycle candidates were:

| Scenario | Baseline mean task ms | Candidate mean task ms | Baseline mean rAF p95 ms | Candidate mean rAF p95 ms |
|---|---:|---:|---:|---:|
| Held horizontal | 592 | 529 | 33.3 | 16.8 |
| Two page swipes | 1053 | 1149 | 66.6 | 83.4 |
| Two player open/close cycles | 1790 | 1685 | 125.0 | 125.0 |
| Held vertical reveal | 335 | 309 | 41.6 | 33.3 |

The large initial player improvement was not reproduced with lifecycle
integration. The cumulative release gate fails: only ~6% player task reduction,
no player frame timing improvement, committed swipes regress, and exact
pixel identity was not established. Cached layer memory adds ~2.34 MiB at the
test viewport, and real GPU/Windows/Spotify total memory remain unknown.
No permanent feature removal. No changes to original update bundle, feed,
Stable or Native. Keep original Alpha 3 R4; preserve diagnostic source and
results for next work.

Additional lifecycle reproduction: run `node lifecycle.cjs` with
LT_PLAN='[["base",1,60],["candidate-cache-lifecycle",1,61],["candidate-cache-lifecycle",1,62],["base",1,63]]'.
