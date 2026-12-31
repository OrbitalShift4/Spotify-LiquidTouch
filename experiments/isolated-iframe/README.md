# Isolated document experiment — Alpha 3 Revision 4

**Research implementation complete; not a release candidate.** Based on the exact R4
bundle (SHA-256 checked by the shared candidate builder). Neither Preview nor Stable
is changed. LiquidTouch Native is not involved. No GitHub Actions or paid services.

## Architecture

The original R4 JavaScript/controller, frontend markup, CSS, animations, gesture
thresholds, APIs, updater and account/profile storage are retained. The controller
continues to execute in the parent Spotify document, so authenticated calls and
native window IPC do not leave that document. An initially blank, same-origin
iframe contains only the original owned UI and duplicated original theme CSS.
It is a document boundary, not guaranteed process/thread isolation, and is not a
security boundary. No external endpoint, new credential, token relay or separate
engine is introduced.

All original owned nodes are adopted into the child document on owned pages. One
controller and its existing node-level listeners, caches, preference/history state
and API subscriptions survive this adoption. Document/window input listeners are
routed to the active document; lifecycle events remain parent-owned. Native DOM
discovery, catalog, fallback search, native modals and native chrome measurements
remain parent-owned. Parent native branches are made inert once per isolated
session, not once per modal. Original document mode is restored for native fallback
routes, detected native modals, disabled touch mode, unavailable native chrome,
or the absence of a compatible frame. Entry into the isolated surface is deferred
until an existing native-to-owned page gesture settles. Open owned native dialogs
are not adopted while open; a requested fallback waits for closure unless native
modal handoff closes them using original R4 logic. Unexpected frame removal forces
recovery into the parent document, restoring native interaction and resetting the
lost presentation state. A simulated creation failure leaves the original R4
surface active.

The initial about:blank frame was in quirks mode, moving Search upward by 8 px;
a fixed standards-mode document corrected it. Native dialog activation remains
actual HTMLDialogElement.showModal, not an emulated popover. No original visual
features are intentionally removed. The `iframe-refined` variant combines earlier
research-only optimizations for comparison; it is not a selected shipping build.

## Evidence and release decision

Refer to results.json for all local numeric samples, including incomplete-run
notes. With synthetic native DOM approximately 5400 main and 1500 library nodes,
2x CPU-throttled Chromium 146 headless ABBA (two per variant) improved renderer
task duration by 40.5% held swipe, 32.0% committed swipe, 26.1% player cycle,
26.8% vertical gesture. Average p99 intervals improved 34.8%, 38.9%, 18.2%, 55.0%.
One player p99 repetition was worse. Modal activation during the player cycle
averaged 316.1 ms → 96.6 ms (69.4% reduction). These are local task durations,
not Windows CPU utilization. Later throttled runs failed a committed swipe in
both baseline and iframe; one recorded iframe gesture was 2824 ms before
pointer release, exceeding the unchanged original R4 2500 ms threshold. Those
runs are retained as failure notes, not cherry-picked into successful timings.

Normal-speed (1x, eight committed moves, separate baseline bracket) yielded
19.3%, 39.4%, 65.8%, 61.7% task duration reduction for the plain iframe. Refined
variant yielded 53.8%, 56.6%, 59.7%, 44.4% in one run. Both had lower average
p99 than the bracket. No repeat or full visual/memory validation for refined;
do not promote it. The final recovery-only change was made after benchmark
collection and separately tested; no performance claims specifically ascribed
to that change. Highly variable hosted timings and small sample counts do not
establish repeatability on the user's N150.

Fresh browser ABBA process memory, sampled after GC and including CDP-reported
browser/renderer/GPU/utility processes, showed 215.96 → 217.25 MiB PSS at Home,
234.75 → 234.30 MiB Library, 250.79 → 251.99 MiB player, 247.69 → 249.57 MiB
closed player. Private memory grew 0.48–1.85% by state. JavaScript heap was
slightly higher. No meaningful combined memory saving is demonstrated, and the
browser fixture does not represent the Spotify process footprint on Windows.

27 fixed-state screenshots at 1024x600, 600x1024 and 1123x657, plus two actual
held-touch screenshots: 18/29 pixel-identical, worst difference over 5 channel
levels affected 0.02783% of pixels (native fallback). Actual held horizontal
page translation (incoming -760px, outgoing 240px, navigation position 1.76)
and live vertical player reveal (0.5910416667, clip 245.375px) were identical.
Held horizontal pixels differed only below the 5-level threshold; vertical
exact. All fixture interactions passed after repair, including original
play/pause, search, library filter/pagination, synced lyric data, queue viewing,
revisioned queue move and true touch queue drag preserving duplicate occurrences,
device transfer mock, settings persistence, keyboard rescue, native modal
handoff, native fallback, disable/re-enable, nested settings, Escape, teardown,
simulated iframe failure and unexpected removal with an open player. The last
recovery check first failed, then passed after adopting nodes before resetting
modal state in the live parent. All of these use an offline fixture, not Spotify
authentication or audible music.

**Release gate remains closed.** No validated Windows CEF session or physical
touchscreen/CPU/GPU/RAM measurements, no genuine catalog/Connect/lyrics/queue
service verification, no actual loader live update or OS window dragging
verification. Portrait custom titlebar drag relies on CEF app-region behavior
across frames; real OS-level parity is unknown. Native page transitions that
request fallback while a sheet is open are deferred until closure, so live
mixed native/owned visual and assistive technology behavior still requires
verification. This is not proof of total visual or functional equivalence.
The prior 40% gesture, 50% peak CPU and 20% memory goals are not established on
hardware. No Preview update, install package, owner diagnostic request, or
unverified performance claim.

## Reproduce (internal)

Requires Node, Playwright, Chromium 146 or compatible, and checked-in original
demo release ZIP. Pass LT_CHROMIUM for local executable. Execute sequentially,
not concurrently. All server access loopback only, all non-local requests
blocked. The scripts use synthetic metadata and no real account or audio.

- node experiments/isolated-iframe/gesture-fixture.cjs (LT_PLAN, LT_THROTTLE, LT_OUT)
- node experiments/isolated-iframe/parity-fixture.cjs (LT_SIZES, LT_VARIANTS, LT_PARITY_OUT)
- node experiments/isolated-iframe/features.cjs (unprobed original runtime with test handle)
- node experiments/isolated-iframe/gesture-visual.cjs
- node experiments/isolated-iframe/memory-fixture.cjs

Build function in candidate.cjs returns the original CSS and source-derived
candidate; build('iframe',{probe:false}) is the uninstrumented research runtime.
No release version is assigned and no feed is generated.
