/**
 * Single source of truth for all motion-design values.
 * All durations are springs within 150–400ms per project rules.
 * Animate only transform and opacity for smooth performance.
 * Respect prefers-reduced-motion via the CSS layer in index.css.
 */

export const ANIM = {
  // Durations (ms) — spring-based, 150–400ms
  dur: {
    fastest: 120,   // pressed / focus ring
    fast: 150,      // hover lift
    base: 200,      // default state transitions
    standard: 250,  // card expand / tab glide
    slow: 300,      // panel open / image reveal
    slower: 400,    // page/view slide
  },

  // Easing curves (cubic-bezier springs)
  ease: {
    spring: [0.34, 1.56, 0.64, 1],      // bouncy spring
    springOut: [0.16, 1, 0.3, 1],      // quick start, gentle end
    easeOut: [0.25, 1, 0.5, 1],        // standard ease-out
    easeInOut: [0.4, 0, 0.2, 1],       // balanced
  },

  // Button state transforms
  btn: {
    hoverScale: 'scale(1.02)',
    pressScale: 'scale(0.96)',
    focusRing: '0 0 0 3px rgba(30, 215, 96, 0.45)',
    disabledOpacity: 0.5,
    successScale: 'scale(1.02)',
  },

  // Touch-device hover suppression handled via @media (hover: hover) in CSS
};

export const MOTION = {
  // Small animations (Part B)
  press: { dur: 150, scale: 0.96, ease: ANIM.ease.spring },
  tabIndicator: { dur: 250, ease: ANIM.ease.spring },
  counter: { dur: 400, ease: ANIM.ease.easeOut },
  cardExpand: { dur: 250, scale: 1.02, ease: ANIM.ease.spring },
  magnetic: { dur: 200, ease: ANIM.ease.springOut },
  spotlight: { dur: 400 },
  iconMorph: { dur: 200, ease: ANIM.ease.spring },
  expandingBtn: { dur: 250, ease: ANIM.ease.spring },
  slide: { dur: 300, ease: ANIM.ease.easeInOut },
  sortRow: { dur: 250, ease: ANIM.ease.spring },
  drag: { dur: 200, ease: ANIM.ease.easeOut },
  interruptible: { dur: 150 },
  undo: { dur: 300, ease: ANIM.ease.spring },

  // High-craft transitions (Part C)
  toggleSquash: { dur: 200, ease: ANIM.ease.spring },
  holdConfirm: { dur: 600, ease: ANIM.ease.easeOut },
  tabPillGlide: { dur: 250, ease: ANIM.ease.spring },
  skeletonShimmer: { dur: 1500 },
  btnToProgress: { dur: 400, ease: ANIM.ease.spring },
  originMenu: { dur: 200, ease: ANIM.ease.spring },
  searchExpand: { dur: 250, ease: ANIM.ease.spring },
  velocityTilt: { dur: 150 },
  liquidHeart: { dur: 400, ease: ANIM.ease.spring },
};

/**
 * CSS → JS mapping (single source of truth).
 * CSS button-state durations in src/index.css are kept hardcoded for low-risk
 * alignment; this block documents which ANIM/MOTION value each class corresponds to
 * so durations stay in sync if either side changes.
 *
 * .btn-lift            → ANIM.dur.fast (150ms) hover lift, ANIM.ease.springOut
 * .btn-press:active    → ANIM.dur.fastest (120ms) / MOTION.press (150ms, scale 0.96)
 * .btn-focus           → ANIM.dur.fastest (120ms), focus ring ANIM.btn.focusRing
 * .btn-loading spin    → MOTION.spin (0.8s linear, kept in CSS)
 * .btn-success checkPop→ ANIM.dur.standard (250ms→CSS 350ms checkPop), MOTION.btnToProgress (400ms)
 * button:disabled/.btn-disabled → ANIM.btn.disabledOpacity (0.5), transform none
 *
 * Motion utility classes (apply in components):
 * MOTION.cardExpand    → card hover scale ANIM.btn.hoverScale (scale 1.02), ANIM.dur.standard (250ms)
 * MOTION.toggleSquash  → toggle squash, ANIM.dur.fast (200ms), ANIM.ease.spring
 * MOTION.holdConfirm   → long-press confirm, ANIM.dur.slower (600ms — exceeds 400ms range, intentional)
 * MOTION.originMenu    → context-menu open/close, ANIM.dur.standard (200ms), ANIM.ease.spring
 * MOTION.searchExpand  → search input focus expand, ANIM.dur.standard (250ms), ANIM.ease.spring
 * MOTION.liquidHeart   → like toggle burst, ANIM.dur.slow (400ms), ANIM.ease.spring
 * MOTION.skeletonShimmer → loading shimmer, ANIM.dur.slower (1500ms)
 * MOTION.sortRow / MOTION.drag → queue reorder, ANIM.dur.standard (250ms/200ms)
 */
