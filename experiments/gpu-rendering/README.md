# GPU rendering experiment — NOT a release

**Decision: reject publication.** The original beta feed is not modified.
The test starts from the exact restored original Alpha 3 Revision 4 tree
(fab7efc4e60a645278848aa9f2335a862b090293; parent 9fdaf5e468ae74b27489ea0867b185e0a721ddd8).
No changes to loader, runtime update bundles, portals, Spotify APIs or Stable.

## Design and boundary

Chromium owns the Spotify DOM, layout, text, input and backdrop-filter compositing.
WebGPU and WebGL2 can accept image/canvas textures, not arbitrary DOM backdrop layers.
A full compositor replacement would require a separate scene implementation, or
capturing the UI, neither of which has been validated for fidelity. The isolated
candidate instead performs a cached, separable blur and saturation pass over the
two original artwork surfaces at quarter resolution, then composites the resulting
canvas at the original opacity and transform. It releases temporary GPU objects.
The original image is preserved; the harness only hides it on successful output.
No changes to live incoming page previews, touch drag, Now Playing reveal, glass
backdrop filters, controls, Spotify playback, queue or catalog. This is test-only
integration, not a production lifecycle for tracking album artwork changes,
resize, context loss or resource pressure. No browser flags are proposed for users.

## Compatibility

- Normal secure loopback Chromium: WebGPU was exposed, but requestAdapter returned
  null. WebGL2 rendered via ANGLE SwiftShader (CPU software).
- Explicit software-adapter laboratory flags: WebGPU adapter reported swiftshader
  and isFallbackAdapter=true. Rendering failed: Instance dropped in popErrorScope;
  device loss: Device was destroyed. WebGL2 generated visible output.
- Cross-origin artwork without permission was safely rejected; hidden surfaces
  were skipped. No security flags disabling origin enforcement were used.
- Real Spotify desktop's embedded Chromium, hardware drivers, video memory,
  GPU power usage and combined Spotify working set could not be measured.

## Measured comparison

1024x600 original gallery fixture, 130% text and 120% UI scale, same synthetic
artwork, original Alpha 3 R4 JS/CSS, touch input via CDP. Timing uses CDP 4x CPU
throttle and SwiftShader, not physical Windows hardware. Alternating sequence
baseline / WebGL2 / WebGPU (failed) / WebGL2 / baseline. Two completed timing
runs per baseline and GL. Renderer TaskDuration is accumulated main-thread
task time, not whole-process CPU utilization. Frame intervals are rAF, not
hardware presentation timing.

| Scenario | Original mean task ms | WebGL2 mean task ms | Original p95 frame ms (mean across runs) | WebGL2 p95 |
|---|---:|---:|---:|---:|
| 45 held swipe movements | 1059.1 | 1658.4 | 16.8 | 33.4 |
| Four committed page swipes | 2052.9 | 3994.0 | 41.7 | 83.3 |
| Three player open/close cycles | 2117.3 | 4101.6 | 291.7 | 341.6 |

First GL run modestly better in renderer task time; second substantially worse.
Large run-to-run variance and no demonstrated hardware acceleration: **fail**.
The two cached RGBA surfaces total 307,200 bytes, excluding temporary textures
and underlying browser memory. Mean post-GC JS heap 5.22 MB on both; not equivalent
to Task Manager RAM. No claim of reduced total memory.

## Visual comparison

Both GL runs preserved a live incoming page preview and the original held
vertical reveal (progress 0.653151; clip inset 208.109px). Mean RGB channel errors
out of 255 compared to same-run original: Home 0.069; Library 0.073; Player
0.134; held swipe 0.046; held player 0.097. p99 channel error <=1 in each. Held
player had 0.139% of pixels with any channel error >5. Baseline captures were
identical across the two runs. This is close, not pixel-identical, and only five
fixture states; it does not certify every effect or live Spotify behavior.

## Reproduce

Prerequisites: Node.js with Playwright and an available Chromium, unzip,
Python with Pillow and NumPy for pixel audit. No new runtime dependencies or
downloads for LiquidTouch. Supply an existing browser via LT_CHROMIUM if needed.
The benchmark software flags are confined to the harness.

```sh
node compatibility.cjs
node compare.cjs
python pixel-audit.py
```

See results/comparison.json, results/compatibility.json and results/pixel-audit.json.
The benchmark regenerates screenshots locally (not part of any release).
No owner testing requested. No GitHub Actions needed.

## Recommendation

Retain the exact R4 Preview. The promising next step, if pursued separately,
is profiling native Spotify compositor traces on actual hardware, batching layout
reads/writes while preserving the exact live gesture geometry, and inspecting
paint invalidation and backdrop-layer lifetimes. Do not assume moving a blur to
an explicit shader or adding Rust fixes layout, compositing or CPU spikes.
