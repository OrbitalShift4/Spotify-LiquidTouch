# Focused R4 rendering optimization — Alpha 3 R5

## Decision

Local Preview eligibility is **PASS** for the bounded combination of grouped
navigation endpoint planes and a retained full-resolution artwork bitmap.
R4 is the exact original reference (beta 9fdaf5e, tree fab7efc4...). All other
runtime features and the update loader are retained. No claim of Windows GPU or
whole-process Task Manager CPU/RAM validation. Stable and LiquidTouch Native
are excluded. Real physical hardware validation remains open.

## Implementation

Only the two render bottlenecks identified in the prior experiment:
- Navigation: an isolated pair of fixed endpoint glyph/label layers per button;
  plus-lighter premultiplied opacity interpolation, original active-label CSS
  cascade and dynamic selection pill. Both original and duplicate icon pulse
  use the same existing timing. Duplicates are aria-hidden; actual button,
  label and navigation events remain. Cache geometry during a gesture and avoid
  redundant body attribute writes (existing geometry patch from root-cause).
  At Low-RAM, width <480 CSS pixels, text/UI scale >160%, or unsupported blend
  mode, restore the exact original DOM and color updates. No effect is removed.
- Artwork: same full-resolution object-fit crop, native Canvas blur/saturation
  and original opacity/transform, then transfer one immutable ImageBitmap into
  bitmaprenderer. Only the player wallpaper, not the current album cover or
  unrelated glass effects, is replaced on successful creation. No readback,
  serialization, additional network or permission. Create after settled open
  during idle, retain through close/reopen, invalidate on real source or
  viewport/preference changes, reject stale asynchronous work and zero old
  canvas dimensions on release. Original CSS image remains fallback for
  unsupported/failed/hidden/Low-RAM/high-DPI or over-size surfaces. No cache
  generation during an active gesture. One 1024x600 surface = 2,457,600 bytes
  (2.34 MiB raw, not total GPU/process memory); temporary buffers exist during
  build. The first open/first gesture after a track change may still pay
  original raster cost. DPR !=1 intentionally falls back; physical DPI
  variants need separate verification.

## Validation environment

Original R4 gallery fixture (no live Spotify session), Linux headless Chromium
ANGLE SwiftShader, no physical hardware GPU. 1024x600, 130% text, 120% UI,
same synthetic non-musical artwork, two-times CDP CPU throttle. Actual touch
input: held horizontal sweep, two committed page swipes, two player open/close
cycles, held vertical reveal. Alternate sequential controls/candidates.
RendererTaskDuration is not whole-process CPU utilization. rAF p95 is an
interval, not measured display presentation. CPU thread time sums across raster
workers, can exceed wall time; trace adds overhead and runs are compared only
within a batch. No Actions minutes or paid services consumed.

## Final guarded implementation: three runs per variant

| Scenario | R4 mean renderer task ms | R5 mean renderer task ms | R4 p95 interval ms | R5 p95 interval ms |
|---|---:|---:|---:|---:|
| Held horizontal swipe | 484 | 279 | 38.9 | 33.4 |
| Two committed swipes | 1123 | 876 | 88.9 | 66.7 |
| Two player open/close cycles | 1848 | 1672 | 172.2 | 144.4 |
| Held vertical reveal | 348 | 262 | 55.5 | 33.4 |

All three candidate runs retained one cached artwork surface (built once;
subsequent opens used cache hits). Full-interaction task time and rAF interval
means lower in every scenario. Variability remains, especially full player
open/close overhead not attributable solely to artwork. See final-confirmation.

## Final traced interaction runs: two per variant

| Scenario | R4 mean task ms | R5 mean task ms | R4 raster-worker CPU ms | R5 raster-worker CPU ms |
|---|---:|---:|---:|---:|
| Held horizontal swipe | 733 | 272 | 705 | 663 |
| Two committed page swipes | 1317 | 723 | 2024 | 2268 |
| Two player open/close cycles | 1909 | 1458 | 7078 | 2775 |
| Held vertical reveal | 561 | 349 | 3112 | 1086 |

Horizontal held navigation paint events 182 -> 16 (~91% fewer).
Player cycle raster CPU -61%; held vertical raster CPU -65%. Committed
swipe raster worker time increased in this traced pair despite lower renderer
task and p95 interval. Held vertical traced p95 was also higher (33.3 -> 41.7 ms)
despite reduced raster and main-thread time, whereas untraced p95 improved.
Do not conceal these residual tradeoffs or claim universal speedup.

Controlled 72-frame microtrace (micro2): bracketed base nav task 339.5 ms,
grouped combined candidate 202.7 ms (-40%); grouped isolated case 162.1 ms.
Baseline nav paint count 212, group combined 0; style task time 91.0 ms bracketed mean vs grouped combined 8.1 ms. Art bitmap-only
microtrace in micro: 790 ms raster CPU vs first 15,188 ms baseline; group
combined in micro2 1,225 ms vs bracketed mean 13,659 ms (~91% reduction).
The actual full gesture trace above is the stronger release measurement.

## Fidelity and lifecycle validation

58 exact-state comparison pairs in all five appearance presets at 1024x600 and
600x1024: 50 nav fractional states, 8 original player partial/full states.
Worst fraction of pixels with any channel discrepancy >5/255: 0.0975%.
Not pixel-identical; minor compositing/AA and native filter rounding differences.
No dimension mismatch; dynamic preview, real page navigation, clip and reveal
assertions pass in all completed full benchmarks. Existing label bright-until-
commit cascade caught and corrected in early screening. Artwork change and
previous surface release, retention across reopen, resize, Low-RAM fallback,
destroy and navigation route changes passed. Additional controlled synthetic
cross-origin artwork (no CORS permission) accepted without readback; simulated
unsupported renderer, compact, high-DPI and extreme-scale fallback passed.

Updater staged test: actual original 1.9.13 loader, R4 -> R5 through existing
Preview Settings check+confirmation; settings retained, R5 persisted after
reload, Restore installed version mounted exact R4. No real session or claims
of rerunning all historic R4 regression suites.

Initial screening/confirmation were experimental; one earlier full trial
run 35 was aborted after a source revision changed the cache scheduling and
timed out. Final-confirmation and final-trace use frozen candidate source and
include complete matched comparisons after the final idle/guard change.
All raw metrics, trace aggregates, visual diff and fallback/update evidence are
saved under results. PNGs regenerated by harness, omitted from remote source
checkpoint. Staging is generated by prepare-release.cjs, not a manual install.

## Reproduction

Use existing Playwright and Chromium (LT_CHROMIUM), unzip, Pillow/NumPy for
pixels.py. LT_PLAN supports arrays [mode,scale,run]. Example final confirmation:
```sh
LT_RESULT_NAME=final-confirmation.json LT_PLAN='[["base",1,50],["candidate-group-combined",1,51],["candidate-group-combined",1,52],["base",1,53],["base",1,54],["candidate-group-combined",1,55]]' node benchmark.cjs
LT_TRACE=1 LT_RESULT_NAME=final-trace.json LT_PLAN='[["base",1,60],["candidate-group-combined",1,61],["candidate-group-combined",1,62],["base",1,63]]' node benchmark.cjs
LT_PLAN='[["base",1,40],["candidate-group-combined",1,41]]' node audit.cjs
python pixels.py
node fallback.cjs
node prepare-release.cjs
node update-test.cjs
```
