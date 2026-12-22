# VibeStream UI Upgrade Plan

**Goal:** Add seven button states + motion/feel upgrades + performance fixes (N+1, indexes, caching, lazy loading) without touching audio streaming, Supabase sync (cloudSync.js), or localStorage (STORAGE_KEYS in App.jsx).

**Stack:** React 19.1.0, Vite 6.3.5, Tailwind CSS v4, @supabase/supabase-js, vitest. Tests: `npm test` (vitest run).

---

## Current State (already exists — no new work needed)

### Button states (Part A) — all 7 CSS classes already defined in `src/index.css:285-361`
| State | Class | Status |
|-------|-------|--------|
| Default | base styling (bg/cursor) | Defined |
| Hover (lift) | `.btn-lift` | Defined index.css:287 |
| Press | `.btn-press:active` | Defined index.css:295 |
| Focus (ring) | `.btn-focus:focus-visible` | Defined index.css:300 |
| Loading (spinner) | `.btn-loading` | Defined index.css:306 |
| Disabled | `button:disabled` / `.btn-disabled` | Defined index.css:329 |
| Success (checkmark) | `.btn-success` | Defined index.css:343 |
| Reduced-motion guard | `@media (prefers-reduced-motion)` | Defined index.css:364 |

**Already applied:** Sidebar, TopBar modals, MainContent shelves use `btn-lift btn-press btn-focus`.

### Motion constants (Part B + C) — already defined in `src/lib/animations.js`
- Part B: press, tabIndicator, counter, cardExpand, magnetic, spotlight, iconMorph, expandingBtn, slide, sortRow, drag, interruptible, undo
- Part C: toggleSquash, holdConfirm, tabPillGlide, skeletonShimmer, btnToProgress, originMenu, searchExpand, velocityTilt, liquidHeart

**Not yet wired:** These JS constants are defined but not referenced by any component or CSS (CSS hardcodes durations instead).

### Performance baseline
- `supabase/schema.sql` — indexes on user_id/created_at, playlist_id/added_at, user_id (playlist_songs)
- `supabase/migrations/20261220_extend_schema.sql` — position column + `idx_playlist_songs_order`, indexes on followed_artists, saved_episodes, listening_history
- `src/lib/api.js` — exists; needs N+1 + caching audit

---

## Constraints (hard boundaries — do NOT modify)
1. `src/lib/cloudSync.js` — Supabase sync layer, unchanged
2. `src/App.jsx` — STORAGE_KEYS / localStorage, unchanged
3. Audio streaming layer (server/musicApi.js, youtubei.js usage, player state) unchanged

---

## File-by-File Task List

### 1. `src/lib/animations.js` — connect CSS to JS constants (no behavior change, just centralize)
- Replace hardcoded CSS durations in `src/index.css` button states with values referenced from ANIM.dur / MOTION.* (via CSS variables or keep CSS as-is and document the mapping).
- Rationale: single source of truth already exists; align CSS durations to ANIM/MOTION values.
- Risk: low — only duration/easing alignment.

### 2. `src/index.css` — apply missing button state classes + motion utilities
- Confirm all 7 button states are present (they are). Add any missing component-level usage classes:
  - `.btn-toggle-squash` (toggleSquash motion) — for toggle switches
  - `.btn-hold-confirm` (holdConfirm motion) — for long-press confirm
  - `.skeleton-shimmer` already exists; ensure used in loading states
- Add `.animate-fade-in` usage where pages/shelves mount.
- Add reduced-motion safeguards for new motion classes.

### 3. `src/components/Sidebar.jsx`
- Audit: apply `btn-lift btn-press btn-focus` to all nav buttons/icon buttons.
- Add `btn-loading` on async actions (follow/unfollow, playlist create).
- Add `btn-success` on follow/like confirmation.

### 4. `src/components/TopBar.jsx`
- Apply button states to search, user menu, action buttons.
- Add `originMenu` motion for context-menu open/close (MOTION.originMenu).
- Add `searchExpand` motion for search input focus (MOTION.searchExpand).

### 5. `src/components/SongCard.jsx` + `src/components/TrackRow.jsx`
- Apply `btn-lift btn-press btn-focus` to action buttons (like, add, menu).
- Add `btn-loading` on like/add async.
- Add `btn-success` checkmark on like confirmation.
- Add `cardExpand` (MOTION.cardExpand) on hover scale.

### 6. `src/components/QueuePanel.jsx`
- Existing basic drag-and-drop. Wire `sortRow` (MOTION.sortRow) and `drag` (MOTION.drag) for animated reordering.
- Add `btn-press` on queue item drag handles.

### 7. `src/components/SongContextMenu.jsx`
- Wire `originMenu` (MOTION.originMenu) for menu appearing at click origin.
- Apply `btn-press` on menu items.

### 8. `src/components/MainContent.jsx`
- Home/browse UI with skeleton grid and shelves.
- Add `skeleton-shimmer` on loading grid items (already defined in CSS).
- Add `animate-fade-in` on shelf/page mount.
- Add `counter` (MOTION.counter) for animated stat numbers.
- Add `searchExpand` for search input.

### 9. `src/components/ArtistCard.jsx` + `src/components/ShowCard.jsx`
- Apply `btn-lift btn-press btn-focus` to follow/play buttons.
- Add `toggleSquash` (MOTION.toggleSquash) on follow toggle.
- Add `btn-success` on follow confirmation.

### 10. `src/components/NowPlayingPanel.jsx` + `src/components/NowPlayingFullscreen.jsx`
- Apply button states to play/pause, like, shuffle, repeat.
- Add `btn-loading` on track load.
- Add `liquidHeart` (MOTION.liquidHeart) on like toggle.
- Add `holdConfirm` (MOTION.holdConfirm) for long-press actions.

### 11. `src/components/PlayerBar.jsx`
- Apply button states to playback controls.
- Add `btn-press` on speed/sleep-timer buttons.

### 12. `src/components/EqualizerPanel.jsx`
- Apply `toggleSquash` on band toggle.
- Apply `btn-press` on preset buttons.

### 13. `src/components/ShareSheet.jsx`
- Apply `btn-press` on share destination buttons.
- Add `btn-loading` on copy/share.

### 14. `src/components/PlaylistModal.jsx`
- Apply `btn-lift btn-press btn-focus` to create/save/cancel.
- Add `btn-loading` on save.
- Add `btn-success` on playlist created.

### 15. `src/components/AuthModal.jsx` + `src/components/OnboardingModal.jsx`
- Apply button states to sign-in/sign-up, continue, skip.
- Add `btn-loading` on auth submit.

### 16. `src/components/InfoPages.jsx` (SupportView shortcuts)
- Apply `btn-press` on shortcut links/buttons.

### 17. `src/components/PodcastShowView.jsx`
- Apply button states to follow/show actions.
- Add `toggleSquash` on episode progress toggle.
- Add `btn-loading` on save episode.

### 18. `src/components/Footer.jsx` + `src/components/NotFound.jsx`
- Apply `btn-press` on footer links/buttons.

### 19. `src/components/LyricsPanel.jsx`
- Apply `btn-press` on lyrics toggle.

### 20. `src/lib/api.js` — performance: N+1, caching
- Audit for N+1 queries (multiple sequential fetches in loops). Batch where possible.
- Add response caching layer (in-memory Map with TTL) for search/trending/shelf data.
- Add request deduplication (in-flight request cache) to prevent duplicate fetches.
- Do NOT touch cloudSync.js or localStorage.

### 21. `supabase/migrations/` — new migration for search/sort indexes
- Add index on `liked_songs(song_id)` for lookup by song.
- Add index on `playlists(name)` for search/sort by name.
- Add index on `listening_history(item_type, item_id)` for history lookup.
- Add composite index on `playlist_songs(song_id)` for cross-playlist lookup.
- Name: `20261221_add_search_sort_indexes.sql` (safe to re-run, `IF NOT EXISTS`).

### 22. `src/components/` — lazy loading
- Add `React.lazy` + `Suspense` for route-heavy views (NowPlayingFullscreen, PodcastShowView, PlaylistModal, ArtistCard detail).
- Wrap with `animate-fade-in` on mount.

### 23. Tests
- Add `tests/buttonStates.test.js` — verify all 7 button state classes render correctly (presence of class names, disabled/loading states).
- Add `tests/animationTokens.test.js` — verify ANIM/MOTION constants match CSS duration ranges (150–400ms).
- Add `tests/performance.test.js` — verify api.js caching/dedup behavior (mock fetch).
- Run `npm test` to ensure existing tests still pass.

---

## Validation Plan
1. `npm test` — all vitest tests pass (existing + new).
2. `npm run build` — Vite build succeeds, no type errors.
3. Manual: all 7 button states visible on at least one component each; reduced-motion media query disables motion.
4. Confirm `cloudSync.js`, `App.jsx` (STORAGE_KEYS), and server audio streaming files are untouched (git diff).

---

## Open Questions (resolve before coding)
1. Should CSS button-state durations be driven by CSS custom properties referencing ANIM/MOTION values, or keep CSS hardcoded and just document the mapping? (Recommendation: keep CSS hardcoded, document mapping in animations.js — lower risk.)
2. Which components get `React.lazy` + `Suspense`? (Recommendation: NowPlayingFullscreen, PodcastShowView, PlaylistModal — the heaviest route views.)
3. What TTL for api.js in-memory cache? (Recommendation: 60s for search/trending, 300s for static shelves.)

---

**Plan file:** `.kilo\plans\1797840919388-vibestream-ui-upgrade-plan.md`
**Ready for implementation:** Yes — awaiting user approval before any source edits.