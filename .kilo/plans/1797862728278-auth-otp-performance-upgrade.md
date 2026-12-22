# VibeStream — Auth, Motion & Performance Upgrade

Status: implementation-ready plan. No source files have been changed. No code will be written until this plan is approved.

## 1. Outcome

Upgrade VibeStream for web, Tauri desktop, and Capacitor mobile with:

- Real Supabase email authentication, 6-digit email OTP, and Google OAuth, alongside a controlled legacy demo-account path.
- A high-craft sign-in/sign-up and OTP experience: strong passwords, secure generation, a password field whose outline doubles as a strength meter, privacy-glass treatment, an eye-covering character, subtle Web Audio feedback, and a direct submit-to-app transition without a separate loading screen.
- A unified motion and interaction system with seven explicit button states, directional and interruptible transitions, and the requested micro-interactions.
- Performance work: remove/avoid N+1 database writes, add targeted indexes, add caching and lazy loading, and use optimistic UI with safe rollback.
- A passing `npm run build` and `npm test`, with preserved storage keys and cloud-sync behavior.

## 2. Locked constraints

1. `src/App.jsx` `STORAGE_KEYS` keys and values remain unchanged. Guest persistence, local-cache behavior, and existing key names stay intact. New keys are not permitted unless explicitly approved.
2. `src/lib/cloudSync.js` keeps all existing exports, request semantics, data shapes, and error mappings. Internal batching is allowed only with equivalence tests; otherwise add a separate batched path and leave the existing function untouched.
3. Audio streaming (`server/musicApi.js` audio routes, `youtubei.js` usage, and player state logic) is not redesigned.
4. Supabase migrations are additive. Existing indexes, tables, RLS, and grants remain. No destructive schema changes.
5. No new runtime dependency is required. Use React built-ins, CSS, Web Animations API, and Web Audio. Adding a library requires explicit approval and bundle review.
6. `npm run build` must complete with zero errors. `npm test` must pass all existing and new tests.
7. No secrets or API keys are committed. Supabase SMTP/provider settings belong in the Supabase dashboard/environment.

## 3. Current state findings

| Area | Finding | Evidence |
|---|---|---|
| Auth | Current flow uses a fake internal email (`username@mymusic.local`), username-only sign up/in, no confirm-password field (already absent), and Google is disabled via a constant. There is no OTP flow. | `src/components/AuthModal.jsx:5,32,56-137` |
| Auth UI | Existing password minimum is 6 characters; there is no strength meter, generator, reveal animation, or audio feedback. | `src/components/AuthModal.jsx:72-73,305-330` |
| Cloud sync | `fetchUserLibrary` runs three parallel queries (liked songs, playlists, playlist songs), not an N+1. `mergeGuestDataIntoCloud` creates playlists and upserts songs sequentially per playlist, causing repeated round trips. | `src/lib/cloudSync.js:66-121,221-276` |
| Sync coverage | Cloud sync covers liked songs and playlists only. Followed artists, saved episodes, and listening history tables exist but have no read/write layer. Playlist reorder and rename/description/accent updates are local-only. | `src/lib/cloudSync.js`, `src/App.jsx:1307-1453`, `supabase/migrations/20261220_extend_schema.sql` |
| Indexes | Existing indexes cover per-user liked/playlist lookups and ordering. Missing targeted indexes for song-id lookup, playlist-name sorting/search, and cross-playlist song lookup. | `supabase/schema.sql:52-56`, `supabase/migrations/20261220_extend_schema.sql:10-11,54-56` |
| API caching | `src/lib/api.js` already has an in-memory TTL cache and in-flight dedup for GET requests. App home/search/artist/podcast fetches use raw `fetch`, bypassing it. | `src/lib/api.js:80-194`, `src/App.jsx:500,562,599,629` |
| Server caching | No server response cache or static-asset cache headers are defined. Audio endpoints must remain uncached. | `server/index.js`, `server/musicApi.js` |
| Motion | Button-state CSS classes and `ANIM`/`MOTION` tokens exist, but CSS durations are hardcoded and the tokens are not consistently wired. | `src/index.css:280-372`, `src/lib/animations.js` |
| Optimistic UI | Likes and playlist add/remove/delete are optimistic with rollback. Follows/saves are local-only. Reorder/update are local-only. | `src/App.jsx:1234-1453` |
| Images | Several cards/rows already use lazy loading and async decoding; some `MainContent` images and other surfaces need an audit for dimensions, eager/lazy priority, and below-fold treatment. | `src/components/ArtistCard.jsx:20-24`, `SongCard.jsx:31-35`, `TrackRow.jsx:74-78` |

## 4. Confirmed decisions and assumptions

- **Dual auth is confirmed.** New users use a real email. Existing `mymusic.local` users keep a separate, clearly labeled demo-username sign-in. New demo accounts cannot be created. Legacy users may later add a real email through Supabase email change/confirmation; until then, legacy login remains available.
- **OTP covers both verification and passwordless email-code sign-in.** New sign-up and unconfirmed accounts verify by 6-digit code. Real-email users can also choose “Sign in with email code” instead of a password. Legacy demo accounts use password only.
- **Google OAuth is enabled** when the Supabase Google provider and redirect URLs are configured. If unconfigured, the UI shows a clear error rather than a broken button.
- **The app shell remains mounted** behind the auth modal. The submit-to-app transition morphs/expands from the submit button into the app shell and uses cached data or a skeleton handoff; it never inserts a separate full-page loading screen.
- **Sync failure never blocks entry.** The user enters the app, sees a retryable sync banner, and can retry. Auth/sync responses are guarded so stale responses cannot overwrite the current user.
- **Optimistic UI covers all local mutations and cloud-backed likes/playlists.** Follows/saves remain local-only unless a separate sync extension is approved; the UI must not claim cloud sync for them.
- **No offline outbox in the first pass.** Optimistic updates and rollback are required; queued offline replay is a later, explicitly scoped enhancement with idempotency safeguards.

## 5. Authentication flow

### 5.1 Screens and states

- **Sign in / sign-up screen**
  - Real email field plus password for real accounts. Google OAuth as a distinct primary/secondary action.
  - A clearly separated “Use demo username” entry for legacy accounts. In demo mode, the field becomes username and a visible “Legacy demo account” badge appears. Sign-up is not available in demo mode.
  - No confirm-password field and no validation checklist. Validation is inline, actionable, and tied to the specific field or submit requirement.
  - Mode switch preserves email, clears password for security, clears errors, and moves focus predictably. The tab control uses the glide-pill motion.
  - Contextual disabled/helper states: “Enter your email,” “Create a password with at least 12 characters,” etc. The button remains understandable; submit focuses the first invalid field.
- **OTP screen**
  - Reached after sign-up without a session, after password sign-in to an unconfirmed real email, after requesting an email code, and after email-change confirmation where applicable.
  - Shows the destination email (masked if needed), resend with cooldown, edit email/back, expiry/attempt guidance, and integrated checking/error/success states.
  - Auto-submits at six digits; supports paste, numeric keypad, backspace/edit, and screen-reader announcements. The six tiles remain editable until the request resolves; duplicate submits are ignored.
  - Success enters the app through the same transition. Error shows inline messaging and a non-blocking shake/pulse; expired or rate-limited codes offer a clear next action.
- **Google OAuth**
  - Uses Supabase OAuth with the app origin/allowed callback. Handle the returned session through the existing auth state subscriber.
  - New OAuth users are treated according to Supabase email verification rules; if unconfirmed, route to OTP.
  - Loading is button-local plus the app transition; no separate loading route. Provider configuration errors map to actionable text.
- **Post-auth session**
  - Normalize Supabase auth events, sync once per user ID, ignore stale sync responses, and clear pending work on sign-out.
  - On success, enter the app, move focus to the main content/heading, announce “Signed in,” and preserve the user’s prior route where appropriate.
  - On sign-out, preserve existing local-data restoration behavior; do not change `STORAGE_KEYS` semantics.

### 5.2 Password field

- Real input remains the source of truth for native form behavior, paste, autofill, selection, and accessibility. A decorative mirrored layer renders the visible characters.
- Monospace/tabular glyphs. While masked, characters are dots; when “Show Password” is toggled, individual glyphs morph from dots to letters with a short spring. If cross-platform alignment proves unreliable, fall back to a crossfade rather than shifting the caret.
- The input outline is the strength meter: a four-segment fill integrated into the bottom outline, with color plus text label and ARIA description. Never color alone. Strength uses length, character classes, and a common-password blocklist; minimum 12 characters. Supabase’s server password policy must be set to match.
- “Privacy glass” background: translucent surface, backdrop blur with a solid fallback, subtle inner highlight, and a clear focus outline. The mascot is decorative (`aria-hidden`), closes its eyes while typing, and peeks when reveal is toggled; static under reduced motion.
- Secure generator uses `crypto.getRandomValues`, configurable length, character sets/avoid-ambiguous options, and a “use generated password” action. It does not auto-submit and does not log the value. Clipboard use has a graceful fallback.
- Web Audio: short synthesized feedback for focus, reveal, strength milestones, submit success/error, and OTP state changes. Audio starts only after a user gesture, has a master gain and mute control, respects reduced-motion preferences for animation only, and cleans up nodes. No external audio assets.

### 5.3 OTP implementation details

- One accessible real input bound to six visual tiles, with `autoComplete="one-time-code"` and `inputMode="numeric"`; tiles render the value and carry the per-tile animation. This preserves OTP autofill/paste while keeping the tile visual. If browser testing shows autofill failure, use six focused numeric inputs with the same state machine and a hidden autocomplete fallback.
- Validation strips spaces/hyphens, rejects non-digits, caps at six, and handles paste/overpaste. Auto-submit only on a complete valid value. Resend cooldown and server rate limits are displayed.
- Integrated states: checking (subtle progress/ring, not a full-screen loader), error (inline message, tile emphasis, retry/resend), success (check/confirmation then app transition). Expiry and attempts are explicit.
- Accessibility: labeled input, live region for code length/status, visible focus, keyboard editing, no reliance on color alone, and reduced-motion variants.

### 5.4 Submit-to-app transition

- Submit button enters its loading state with an internal progress bar and fixed width; no layout shift or spinner-only replacement.
- On session establishment, use the View Transitions API when available to morph the button/modal into the app shell; otherwise use a fixed overlay expansion from the button rectangle. Desktop expands into the app workspace; mobile takes over the viewport. Reduced motion uses a quick crossfade.
- The app behind already has cached data or a skeleton. Content reveals with a skeleton-to-content shimmer handoff. Auth modal dismisses only after the transition is stable.
- If sync is still running, the app is usable; a non-blocking sync status/banner appears. If the transition or auth fails, return focus to the submit control and show an inline error.

### 5.5 Edge cases and security

- Wrong password, unconfirmed email, expired/incorrect OTP, rate limiting, already-registered email, network failure, and OAuth provider errors each get distinct, actionable copy.
- Never log OTPs, passwords, or session tokens. Clear ephemeral auth state on close/unmount. Supabase owns session persistence.
- Legacy login is labeled and limited. Password reset for legacy accounts is disabled or explicitly routed to support to avoid sending mail to an unmonitored internal domain; real-email recovery uses Supabase recovery/OTP.
- Adding a real email to a legacy account uses Supabase email change/confirmation and handles already-in-use errors. Legacy login remains until the user completes the upgrade.
- Rate-limit and expiry values come from Supabase configuration; the UI reads/reflects them rather than inventing incompatible rules.

## 6. Comprehensive interaction system

### 6.1 Seven button states

Define these in a shared button primitive and adopt them priority-first:

1. **Default:** clear affordance from label, shape, and fill/outline contrast; not color alone.
2. **Hover:** subtle lift/border/color change, hover-capable pointers only, 150 ms.
3. **Pressed:** shrink plus spring, 120–150 ms, with reduced-motion fallback.
4. **Focus:** high-visibility ring with offset, keyboard-only via `:focus-visible`, never removing focus without a replacement.
5. **Loading:** fixed width/min-width, internal progress bar, `aria-busy`, prevents duplicate submits, retains label accessibly.
6. **Disabled:** reduced emphasis and not-allowed cursor plus a contextual explanation of the missing requirement; disabled controls remain readable and discoverable.
7. **Success:** in-button check/confirmation with a short pop, then revert or navigate; not a toast alone.

Adoption matrix: auth and modals first, then transport controls, then track/playlist actions, then secondary navigation. Existing CSS classes remain compatible.

### 6.2 Motion catalog

- Toggle squash/stretch on press and settle.
- Hold-to-confirm with a draining progress fill; release cancels and refills; keyboard equivalent provided.
- Magnetic buttons with pointer offset, disabled on coarse pointers/reduced motion, cleaned up on leave.
- Glide tab pills: one active pill translates/scales; leading edge moves first, trailing edge catches up; interruptible.
- Directional navigation: forward enters from the right and exits left; back is the reverse. Modals/panels use origin-aware scale/fade. Error feedback is an explicit axial exception, not navigation.
- Origin-aware menus anchored to the trigger, closing on outside/Escape/resize with focus return.
- Expanding search from pill to wide field with stable input and no layout jump; reverse on blur/escape.
- Velocity-based card tilt, clamped and pointer-only.
- Liquid-fill heart using SVG/path or clip animation plus optimistic state.
- Mouse spotlight as a CSS-variable radial effect on selected surfaces, pointer-only.
- Count-up typography with rAF easing, locale formatting, reduced-motion final value, and an accessible static label.
- Skeleton handoffs with shimmer reveals, preserved dimensions, `aria-busy`, and no layout shift.
- Interruptibility: every WAAPI animation is cancellable/reversible on state change; timers are cleared; no queued transitions override the latest intent.

### 6.3 Architecture

- Extend `src/lib/animations.js` with a single contract and reduced-motion helpers; align CSS custom properties where practical without breaking the design-token test.
- Add small presentational primitives/hooks under `src/components/` and `src/lib/` rather than editing every component blindly: button/icon-button, toggle, hold-confirm, glide tab, origin menu, expanding search, liquid heart, count-up, skeleton, password field, OTP input, and audio feedback.
- Use transform/opacity and compositor-friendly properties; avoid animating layout properties. Respect `prefers-reduced-motion`, coarse pointers, and high-contrast mode.
- Migration is incremental and verified build by build, not a giant simultaneous rewrite.

## 7. Performance and engineering

### 7.1 Database / N+1

- Inventory confirmed: `fetchUserLibrary` is three parallel reads, not N+1. The main N+1 is `mergeGuestDataIntoCloud`, which creates each guest playlist and upserts that playlist’s songs sequentially, then refetches.
- Resolve with a batched guest merge: create all playlists in one insert with explicit positions, upsert all playlist songs in bulk, then fetch once. Preserve playlist order, duplicates, skip rules, and error behavior. Keep the existing `mergeGuestDataIntoCloud` export/behavior or route it to the batched implementation only with equivalence tests.
- Fix sync gaps discovered during inventory: playlist reorder and rename/description/accent updates currently do not reach Supabase. Either add additive cloud sync functions for those operations or explicitly mark them local-only in the UI. Followed artists/saved episodes/listening history remain local-only unless a separate sync extension is approved.
- Add targeted indexes only for columns actually queried/sorted: liked songs by song id; playlists by user/name; playlist songs by song id and by user/playlist/position; and, if the sync extension is approved, followed artists/saved episodes/listening history lookups. Use safe/re-runnable index creation, note that `CONCURRENTLY` cannot run inside a transaction, and run `ANALYZE` afterward. Avoid low-selectivity or unused indexes; if substring name search is required, evaluate `pg_trgm` separately.
- Build/tests cannot verify a live Supabase database. Include a static migration test and documented apply/verify steps (`EXPLAIN`/index visibility) as manual release checks.

### 7.2 Caching and lazy loading

- Extend the existing API cache/dedup: cache home/trending/search/artist/podcast metadata with short-to-moderate TTLs, serve stale-while-revalidate where appropriate, do not cache auth/session or audio streams, and do not cache aborted/errored responses. Route App raw fetches through the cached client while preserving signals/timeouts.
- Add a server-side single-flight TTL cache for read-only metadata endpoints (`/api/home`, artist, podcast, search with a short TTL), with explicit no-cache for audio/audio-info. Document that in-memory cache is per instance; Redis/multi-instance sharing is out of scope.
- Add an in-memory per-user library cache with invalidation on likes/playlists mutations and clearing on sign-out; do not persist sensitive user data beyond existing patterns.
- Keep the existing home localStorage cache and HTTP cache behavior. Do not rename or repurpose `STORAGE_KEYS`.
- Lazy-load heavy below-fold views and images. Already-lazy card/row images stay lazy; above-fold LCP images get eager/high priority and dimensions. Add width/height/aspect-ratio to prevent layout shift. Code-split remaining heavy route views with skeletons, not blank screens. Do not lazy-load above-the-fold critical content.
- Vite already code-splits React/Supabase/icons. Add cache headers for hashed static assets and no-cache for the HTML entry when serving statically. Avoid a service worker unless explicitly requested.

### 7.3 Optimistic UI

- Centralize optimistic mutation policy in a testable module/hook: apply optimistic state, call the cloud/local operation, keep pending state, roll back on failure, and surface a retryable error. Handle rapid toggles with last-write-wins or a per-item queue; avoid lost updates.
- Likes: optimistic heart/count, liquid feedback, cloud call, rollback on failure, sync status.
- Playlists: create (temporary ID replaced by server ID), add/remove/reorder optimistic; rollback on failure; update URL/route consistently. Fix the local-only reorder/update sync gap or label it clearly.
- Follows/saves: optimistic local state with explicit “this device” copy unless cloud sync is added. Do not fake cloud confirmation.
- Preserve `STORAGE_KEYS` writes and guest behavior. Cloud operations remain idempotent upserts/deletes where possible. No offline outbox in the first pass; offline cloud mutations show a clear pending/retry state or roll back.

### 7.4 Build and quality gates

- Baseline `npm test` and `npm run build` before changes.
- Add pure-logic tests without new testing dependencies: password strength/generator, OTP state machine/auto-submit/paste/cooldown, API cache/dedup/TTL/abort, migration index inventory, and optimistic reducer/policy. Existing tests must continue to pass.
- Component-level behavior is verified manually/build because no React testing library is currently installed. Add it only if explicitly approved.
- `npm run build` must finish with zero errors. Warnings should be reviewed and eliminated where they indicate bundle or asset issues.
- Verify no changes to `STORAGE_KEYS`, cloud-sync exports/behavior, audio streaming, or Supabase RLS/grants via diff and targeted checks.

## 8. Implementation sequence

1. **Baseline and guardrails** — run existing tests/build; record bundle sizes and current behavior. Create a short change note for locked files. Verify: baseline test/build results recorded.
2. **Motion foundation** — extend animation tokens, add reduced-motion/pointer helpers, add shared button/state primitives and CSS utilities. Verify: token tests, build, reduced-motion check.
3. **Auth shell** — real email/demo dual entry, Google action, mode switching, contextual disabled/help states, no confirm-password/checklist. Verify: validation matrix, keyboard/screen-reader pass, build.
4. **Password field** — strength-in-outline, privacy glass, monospace dot-to-letter reveal, mascot eyes, generator, Web Audio. Verify: alignment across zoom/font sizes, reveal/hide, generator randomness, audio mute, reduced motion.
5. **OTP screen** — tiles, accessible input/autocomplete, auto-submit, paste/edit, cooldown/expiry, checking/error/success, iridescent background. Verify: iOS/Android/autofill, paste, sixth-digit submit, resend, expiry, screen reader.
6. **Auth orchestration and transition** — App wiring, session/sync guards, dual-auth legacy/email-upgrade path, Google callback, submit-to-app transition, focus/live-region handling. Verify: sign up+OTP, password sign-in, unconfirmed, code sign-in, OAuth, legacy, session refresh, sign-out, stale sync.
7. **Motion adoption** — seven states, toggles, hold-confirm, magnetic, glide tabs, origin menus, expanding search, tilt, heart, spotlight, count-up, skeletons. Verify: interactive pass, interruptibility, reduced motion, mobile/desktop.
8. **Performance: server/API** — add server cache/coalescing/headers, route App fetches through cache/dedup, add per-user library cache/invalidation. Verify: cache/dedup/abort tests, no audio caching, build.
9. **Performance: lazy/assets** — audit images and heavy views, add dimensions/priority/lazy loading, code-split remaining routes with skeletons. Verify: CLS/lazy checks, above-fold still eager, build.
10. **Optimistic UI** — central policy, adopt likes/playlists, resolve or label reorder/update sync gaps, follows/saves local-only copy. Verify: rapid toggles, failure rollback, temporary IDs/routes, guest persistence.
11. **Database** — additive migration for confirmed indexes/sync gaps, static test, apply/verify instructions. Verify: re-runnable migration, required indexes present, no write-path regressions, build/tests.
12. **Hardening and release check** — responsive/touch/keyboard/screen-reader/offline/OAuth/OTP matrix, bundle review, diff guardrails, final build/tests. Verify: all acceptance criteria and rollback notes.

## 9. Validation plan

- `npm test` — existing plus new pure-logic/static tests pass.
- `npm run build` — zero errors; review warnings and bundle chunks.
- Manual matrix: desktop Chrome/Safari, mobile Chrome/Safari, narrow (360 px), tablet/desktop widths, Tauri/Capacitor where available; keyboard only, screen reader, reduced motion, high contrast, slow network, offline.
- Auth matrix: new sign-up + OTP, existing confirmed password sign-in, unconfirmed email + OTP, email-code sign-in, Google OAuth, legacy demo sign-in, legacy email upgrade, wrong/expired/rate-limited OTP, session refresh, sign-out, stale sync response.
- Transition matrix: submit success, sync failure, transition interruption, reduced motion, mobile/desktop viewport.
- Performance: cached first paint, request dedup, no audio caching, lazy below-fold assets, optimistic rollback, no layout shift from buttons/OTP/tiles.
- Data integrity: exact `STORAGE_KEYS` names/values, guest data retained, cloud-sync exports and error mapping unchanged, audio streaming unchanged, migrations additive.
- Database: apply migration in a non-production Supabase project first; verify indexes and query plans; document that build/tests do not apply SQL.

## 10. Prerequisites and release notes

- Supabase: enable real email delivery/SMTP or approved provider, configure 6-digit OTP templates/expiry/rate limits, enable Confirm email where required, configure Site URL and allowed redirect URLs for web/Tauri/Capacitor, enable Google OAuth with verified redirect/config, and set the password policy to at least 12 characters.
- Feature flags: legacy demo auth, Google OAuth visibility, and any batched sync path should be toggleable for safe rollout.
- The live database migration must be applied manually; the repository build/test pipeline does not connect to Supabase.
- Rollback: keep legacy auth available, feature-flag new UI/transitions, and revert the additive migration if needed; do not drop tables or rewrite existing data.

## 11. Out of scope

Catalog licensing changes, payments, native background-audio features, a service worker/PWA offline package, Redis/multi-instance cache sharing, and redesigns unrelated to authentication, motion, and the requested performance work.
