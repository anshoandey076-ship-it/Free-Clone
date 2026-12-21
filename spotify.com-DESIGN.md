---
version: alpha
name: Spotify Dark
description: A high-contrast, music-first dark system with bold whites, vivid green accents, and rounded pill controls.
colors:
  primary: "#1ED760"
  primary-contrast: "#000000"
  secondary: "#FFFFFF"
  tertiary: "#7C7C7C"
  neutral: "#121212"
  surface: "#1C1C1C"
  surface-elevated: "#242424"
  on-surface: "#FFFFFF"
  on-surface-muted: "#B3B3B3"
  border-subtle: "#7C7C7C"
  error: "#FF4D4D"
typography:
  headline-display:
    fontFamily: "SpotifyMixUITitle"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 29px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "SpotifyMixUITitle"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  headline-md:
    fontFamily: "SpotifyMixUI"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "SpotifyMixUI"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0px
  body-md:
    fontFamily: "SpotifyMixUI"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0px
  body-sm:
    fontFamily: "SpotifyMixUI"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0px
  label-lg:
    fontFamily: "SpotifyMixUI"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0px
  label-md:
    fontFamily: "SpotifyMixUI"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0px
  label-sm:
    fontFamily: "SpotifyMixUI"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0px
  caption:
    fontFamily: "SpotifyMixUI"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0px
  nav-link:
    fontFamily: "SpotifyMixUI"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0px
rounded:
  none: 0px
  sm: 4px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
spacing:
  xs: 2px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  gutter: 32px
  section: 48px
  page: 64px
components:
  button-primary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.primary-contrast}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: 8px 32px
    height: 48px
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: 8px 32px
    height: 48px
  button-tertiary:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface-muted}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: 8px 16px
    height: 40px
  button-primary-hover:
    backgroundColor: "{colors.on-surface}"
    textColor: "{colors.primary-contrast}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  card-elevated:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  input:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.full}"
    padding: 12px 16px
    height: 48px
  chip:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.full}"
    padding: 4px 10px
  icon-button:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.full}"
    height: 40px
    width: 40px
  sidebar:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 24px
---

## Overview
Spotify’s interface is bold, compact, and entertainment-first, designed for people who want fast access to music and podcasts rather than a formal browsing experience. The tone is confident and energetic: mostly dark, highly legible, and punctuated by a single vivid green accent for action. The layout feels dense but controlled, with large content carousels, clear hierarchy, and just enough breathing room to keep the page navigable.

## Colors
- **Primary (#1ED760):** The signature Spotify green, used for the most important action states and success-forward emphasis. It signals play, selection, and motion without overwhelming the dark interface.
- **Secondary (#FFFFFF):** Pure white used for primary button fills, key text, and top-level contrast against the dark background. It gives the system its crisp, high-visibility edge.
- **Tertiary (#7C7C7C):** A muted gray used for borders, secondary navigation, and subtle UI structure. It helps separate controls without adding visual noise.
- **Neutral (#121212):** The core dark tone that defines the app shell, page canvas, and sidebar. It creates the immersive, low-light music app feel.
- **Surface (#1C1C1C):** A slightly lifted panel color for cards and content blocks inside the dark canvas. It supports layering while staying tonal.
- **Surface-elevated (#242424):** A stronger elevated dark surface for interactive regions, inputs, and hoverable tiles. It reads as clickable without needing heavy shadows.
- **On-surface (#FFFFFF):** The primary text and icon color on dark backgrounds. It keeps album names, headings, and controls readable at a glance.
- **On-surface-muted (#B3B3B3):** Supporting text color for metadata, secondary labels, and subdued navigation. It lowers emphasis without disappearing into the background.
- **Border-subtle (#7C7C7C):** Used for thin separators and outlined controls when the UI needs structure. It remains restrained and understated.
- **Error (#FF4D4D):** A clear alert color reserved for destructive or invalid states. It is not dominant in the observed UI, but it should stay vivid and sparingly used.

## Typography
Spotify uses a custom sans system, with `SpotifyMixUITitle` for section headings and `SpotifyMixUI` for most other UI text. The headline styles are relatively small by editorial standards, but bold and confident in a dense entertainment layout; `headline-display` and `headline-lg` are used for section titles like “Trending songs” and “Popular artists.” Body text is clean and compact, with `body-lg` at 16px for readable content labels and `body-md`/`body-sm` for metadata and supporting copy.

Labels and navigation lean on heavier weight, especially for buttons and top navigation items. The button treatment is strong and utilitarian, with `label-md` and `label-lg` carrying the visual weight rather than relying on font size alone. Letter spacing is neutral and there is no visible uppercase tracking convention in the screenshot, so the system should avoid forced caps unless a specific product label requires it.

## Layout
The layout uses a fixed, wide desktop canvas with a left sidebar and a main content area to the right. Content is organized into horizontal rows and carousels, each with consistent section spacing and clear “Show all” affordances aligned to the right. The overall rhythm is compact: `spacing.md` and `spacing.lg` handle most internal gaps, while `spacing.section` and `spacing.page` create separation between major content bands.

Cards and content tiles are tightly packed in rows, with minimal wasted whitespace and strong alignment to a grid. The sidebar is padded generously but stays visually contained, while the main area gives album art and artist avatars enough space to breathe. Controls near the top bar are clustered, with compact icon buttons and a centered search field to maintain balance.

## Elevation & Depth
The system is mostly flat and tonal rather than shadow-heavy. Depth is created through value contrast: darker shells, slightly lighter elevated surfaces, and strong white text or imagery on top. Subtle borders and hover states do more work than shadows, which keeps the UI feeling modern and efficient.

Where emphasis is needed, use elevated surface color instead of dramatic blur or large drop shadows. The active content card treatment can rely on a slightly lighter background and tight tonal separation. This approach fits a media browsing experience where album art already provides rich visual depth.

## Shapes
The shape language is soft and highly rounded for actions, but more restrained for content containers. Pills dominate buttons, search fields, and chips, while cards and panels use the smaller `rounded.md` to keep the layout grounded. Circular avatars and icon buttons reinforce the friendly, approachable feel.

Overall, the system balances smoothness with utility: interactive controls are fully rounded, but content surfaces stay mostly rectangular. This creates a clear distinction between actions and media objects.

## Components
Buttons are the most distinctive controls in the system. Use `button-primary` for the strongest call to action, with a white fill, black text, bold label styling, and a full pill radius. Use `button-secondary` for outlined or transparent alternatives on dark backgrounds; it keeps white text and a subtle border. Use `button-tertiary` for lower-emphasis actions such as utility links or compact controls. Hover states should remain minimal and tonal, with `button-primary-hover` only slightly adjusting the fill rather than introducing new effects.

Cards should use the `card` or `card-elevated` treatment depending on how interactive they are. Content cards are dark, compact, and image-led, with the text stacked underneath and generous image cropping. Keep card padding moderate and avoid decorative borders unless necessary for focus or selection.

Inputs should feel like part of the dark surface, not separate form fields. Use `input` with a pill shape, subtle elevated background, and clear white placeholder/text contrast. Search fields can include an icon at the left and utility controls at the right, but keep their visual weight low so the content remains primary.

Chips and pills should use `chip`, with small size, full rounding, and restrained contrast. They are useful for tags, filters, and small status markers. Icon buttons should follow `icon-button` and stay compact, circular, and visually balanced with surrounding text.

The sidebar should use the `sidebar` treatment: deep neutral background, clear section separation, and generous internal padding. Navigation and utility links should be bold but compact, with muted secondary items where appropriate. Album or artist imagery should remain circular or square based on content type, preserving strong recognition and a media-library feel.

## Do's and Don'ts
- Do keep the interface dark and tonal, using white text only where contrast or hierarchy demands it.
- Do use the green primary color sparingly for key actions and active states.
- Do favor pill-shaped controls for buttons, search, and chips.
- Do maintain dense but readable rows of content with consistent spacing between sections.
- Don't introduce heavy shadows or glossy effects that compete with album artwork.
- Don't use bright accent colors beyond the primary green unless the state truly requires it.
- Don't make cards overly spacious; the system should feel efficient and browseable.
- Don't replace the custom rounded button language with sharp-cornered controls.