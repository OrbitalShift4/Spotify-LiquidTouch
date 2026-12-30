# LiquidTouch Native Port — authoritative r4 reference

Owner-selected target: **2.0.0-alpha.3 revision 4**, build `2026-12-04-alpha.3.r4`, branch `beta`, commit `319ec4b084578c77c351a6f6ddb7092c6f135696`.

The full private handoff archive, `Spotify-LiquidTouch-Native-Port-Reference.zip`, contains 137 static PNG screenshots and 12 interaction sequences (68 PNG frames), covering 17 screenshot groups and five viewport sizes. It also includes the exact published JS/CSS, source index, 31 original MIT SVG icons, computed geometry, original offline fictional host, extended synthetic r4 fixture, searchable offline gallery, source provenance, manifest hashes, and capture tooling. Extract the archive and start with `native-port-reference/gallery/INDEX.html`. Images, executable galleries, and fixture source are delivered in the archive rather than committed to this public documentation branch.

- [Design](DESIGN_SPECIFICATION.md)
- [Interaction](INTERACTION_SPECIFICATION.md)
- [Functionality](FUNCTIONAL_SPECIFICATION.md)
- [Component inventory](COMPONENT_INVENTORY.md)
- [Coverage and open validation](COVERAGE_REPORT.md)
- [Source provenance](provenance/SOURCE_PROVENANCE.json)
- [QA report](provenance/QA_VALIDATION.json)
- [Fixture documentation](fixtures/README.md)

All 205 PNGs validate against manifest dimensions and hashes; the original runtime matches the published r4 bundle exactly. Both runtime galleries mount at r4 and the offline index has 149 reference entries. No live Spotify session, private data, audio, or commercial cover assets were used. Queue, devices and lyric provider states are synthetic. Windows DPI, physical touch and live backend validation remain owner-side gates; see the coverage report.

Only documentation changes were committed on this branch. No main/beta runtime changes or release deployments.
