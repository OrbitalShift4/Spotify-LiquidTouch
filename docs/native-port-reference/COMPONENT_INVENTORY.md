# Component inventory — exact source runtime
All original UI elements listed below are present in the r4 source. Some live-only states cannot be obtained from the offline host. Refer to COVERAGE_REPORT.md for what is actually captured; source-index.json maps individual methods, actions and CSS rules.

| Component family | Runtime selectors | States / content |
|---|---|---|
| App shell | #lt-shell, .lt-header, .lt-windowbar | toolbar, valid/disabled back, window minimize/restore/close, quick controls, settings, search field |
| Navigation | .lt-nav, .lt-nav-selection | Home/Search/Library active, inactive, navigation swipe, edge Back |
| Home | #lt-browse, .lt-home-hero, .lt-card, .lt-card-section | clock, greeting, Recents, Jump back in, Spotify recommendations, pins, edit layout, empty recents, scroll |
| Library | #lt-browse, .lt-library-controls, [data-library-filter] | all/playlist/album/artist, Liked Songs, saved collection, search, filter state, paging, empty |
| Search | #lt-search-form, #lt-search-input, #lt-search-preview | query, suggestions, filtered results, categories, loading, no matches, errors |
| Quick Search | #lt-quick-search, .lt-quick-backdrop, #lt-quick-input | open/closed, suggestions, keyboard, dismiss |
| Keyboard | #lt-keyboard, #lt-key-rows, .lt-key-popup | letters, numbers, shift, backspace hold, submit, hide, key popup |
| Detail | .lt-detail-hero, [data-detail-track], .lt-detail-* | playlist/album/artist/collection and supported media; metadata, header, artwork, Play/Shuffle, track rows, long names, scroll |
| Cards | .lt-card, [data-lt-card], [data-lt-card-open] | tap/double tap/open, hold/right-click, saved/unsaved, artwork and no artwork |
| Mini player | .lt-mini, #lt-mini-open, #lt-mini-art, #lt-mini-fill | cover, title/artist, progress, play/pause/next, unavailable, swipe up/left/right |
| Expanded player | #lt-now-playing, .lt-np-layout, .lt-np-record, .lt-np-controls | lyric-on/off, paused/playing, save state, title, artist, artwork transition, seek/volume, shuffle/repeat, devices/lyrics/queue/quick controls |
| Lyrics | #lt-lyrics-panel, #lt-lyrics-lines, #lt-lyrics-menu, #lt-lyric-timing | active/prior/upcoming line, tap seek, auto/manual scroll, loading/unavailable, timing, reload, source |
| Utility dialog | #lt-utility, .lt-utility-stage, .lt-utility-content | queue, devices, context, playlist, artists, confirmation, presets, home editor, Quick Controls, sleep/resume |
| Queue | .lt-queue-row, .lt-queue-grip, .lt-queue-move | Playing now, Up next, unique occurrences, disabled/enabled move/remove, verified result status, empty, scroll |
| Devices | [data-device-id], .lt-utility-option | active, available, restricted, connecting/error/empty, refresh |
| Quick Controls | #lt-utility[data-kind=controls], .lt-quick-control-range | play, shuffle, repeat, volume, dim, device, lyrics, preset, memory, motion, resume, sleep; edit order/hide |
| History | #lt-history, #lt-history-search, #lt-history-list | local play history, search, retention, confirm Clear, close |
| Settings | #lt-settings, .lt-settings-content, [data-settings-section], [data-settings-page] | 12 categories (below), nested page, scroll, back |
| Choice | #lt-choice, #lt-choice-options, .lt-choice-trigger | menu, checked selection, close, Back; no fake OS dropdown |
| Feedback | #lt-toast, #lt-startup-status, #lt-release, role=status | toast, startup failure, update patch notes, errors and loading |
| Inputs | .lt-toggle, .lt-range, .lt-scale-control, .lt-setting-text | checked/unchecked, 5% adjustments, direct drag, focus, pressed, disabled |

Settings pages: Text & accessibility; Appearance & glass; Now Playing; Lyrics; Home & clock; Touch & keyboard; Animation speeds; Swipe thresholds; Updates; Diagnostics; Profile backup; History & help. Each label, control min/max, default, note and source exact markup are in source/runtime.js 1031–1180, DEFAULTS 229–255. All original glyphs (31) in assets/icons. Full extracted source index and computed samples are authoritative for precise component properties.
