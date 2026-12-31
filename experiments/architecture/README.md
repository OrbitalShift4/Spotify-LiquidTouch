# Architectural investigation — Alpha 3 Revision 4

**Decision: no release candidate.** Preview remains at original Alpha 3 Revision 4
(`892468b68382cf65b2cd017ae763441f32d9c9a6`). Stable and Native are out of scope.
These are discarded or research-only prototypes; do not incorporate them into update feeds.

## Root cause and evidence

The Intel N150 device diagnostic (renderer experiment v1.2.0, 28/28 completed samples)
confirmed D3D11 hardware acceleration. Native modal activation accounted for approximately
566 ms of the 572 ms inclusive held-player preparation measurement. The prior trace
showed substantial JavaScript/style/layout work on committed navigation (inclusive
FunctionCall 2538 ms, UpdateLayoutTree 1665 ms, layout 330 ms, paint 119 ms, raster
44 ms). These trace categories are not additive. This is not evidence of a raster-only
problem or a GPU acceleration failure.

Chromium 146.0.7680.0, Linux headless shell, offline original demo host, synthetic native
tree scaled to approximate the captured host size, 4x CPU throttle: modal open grew
from roughly 209 ms at the small tree to 354 ms at the reference-size tree and
772 ms at the stress-size tree. In a repeat with explicit focus restoration, the
player opened in 350 ms versus 300 ms for a nearly empty native modal. A bare nonmodal
opened in 21 ms but violates modal behavior. This isolates costly document-level
inertness, focus and style invalidation rather than merely complex player markup.

A separate controlled boundary microbenchmark (different setup; do not compare absolute
times with the above) measured median complete open/close/setup/cleanup: same document
188 ms, shadow DOM 171 ms, iframe alone 21 ms, iframe with explicit parent inertness
177 ms. A new document can isolate native modal work, but it does not supply equivalent
parent-document interaction/accessibility semantics for free. Shadow DOM is not an
independent document. The tiny hidden test dialog is not a replacement player.

## Architecture alternatives evaluated

- Native selector partition + catalog mutation-epoch index: preserves public route state,
  separates owned/fallback styles, avoids rescanning unchanged native trees. Mutating
  a real demo card invalidates the cache, updates its title and restores it. No
  repeatable broad performance advantage.
- Temporary native content fence around showModal/close: skipped hidden work but altered
  geometry temporarily, with possible synchronous focus-handler consequences. Initial
  combined renderer task reductions 13–20%; repeat regressed player and vertical
  gestures by 16–17%, committed page frame p99 by 75%. Reject.
- Deferred native route commit: isolated time reduction on held swipe but no broad
  improvement; vertical gesture regression and potential native history semantics change.
  Combined route candidate regressed committed and player tasks. Reject.
- Native top-layer nonmodal dialog + manual popover + explicit inert islands, guarded
  by support/visibility and native modal fallback. Initial run cut player renderer
  task duration 28%, vertical 27%, held/committed navigation about 10%; committed
  frame p99 worsened 13%. Full native-root isolation repeated with 38% worse held-swipe
  renderer task duration. Reject. Actual accessibility equivalence on Spotify CEF
  is not established. Initial isolated run predates a follow-up inert-node shortcut;
  its measurements are not attributable to the later revision.
- Shadow/iframe document boundary: above microbenchmark confirms the isolation opportunity
  and parent-inert cost. A complete independent renderer would need API/state bridging,
  focus/accessibility, native route integration, and original backdrop fidelity. Not
  implemented as a replacement frontend. This experiment does not establish its viability.
- Previous GPU rendering experiments are not a fix for the measured dominant
  JS/style/layout stages; hardware acceleration already works. Disabling visual
  effects, removing live transitions, arbitrary cache caps, and hiding active
  content are not acceptable optimizations.

## Validation

See `results.json` for numeric aggregates, baseline-bracketed comparisons and repeat
results. Gesture runs use 2x CPU throttle, synthetic Spotify host and 4 gesture
sequences. Frame p95/p99 is a local frame interval metric, not Windows CPU %. Small
sample counts, Linux software rendering and variation across brackets limit inference.
No physical RAM or CPU reduction is claimed. In particular prior native-vs-extension
memory snapshots were confounded by lifecycle/cache/GC; extension-only memory savings
cannot be derived from them.

135 local image comparisons at three viewport sizes, original animation fractions,
Home, Library, Search, Settings and native fallback; 119 pixel-identical. Original
three candidates had <=0.00391% pixels exceeding 5 channel levels; isolated-player
also <=0.00391%, isolated-root worst 6.68%. Interaction fixtures passed tested modal
handoff, Escape, fallback and teardown checks. These are not proof of full physical
Spotify or screen-reader parity. All candidate approaches failed the broad performance
gate; no additional owner diagnostic requested, no release publication.

## Reproduction (internal)

Use an available compatible Chromium executable, Playwright Node module and original
release package present in the repository. Scripts carry local defaults; use
`LT_CHROMIUM` to override. Run one benchmark at a time (not concurrently).
Inspect environment options in each script.

- `node experiments/architecture/modal-matrix.cjs`
- `node experiments/architecture/gesture-fixture.cjs`
- `node experiments/architecture/parity-fixture.cjs`
- `node experiments/architecture/document-boundary.cjs`

All access is loopback/offline synthetic fixture rendering. No private user trace,
account data, music files or device identifiers included. No CI, paid dependencies,
or releases required.
