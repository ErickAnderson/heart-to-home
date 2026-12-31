# Heart to Home — Style guide and design system

**Theme:** Heirloom Kitchen\
**Version:** 1.3 — site-wide visual standard and honey-butter logo suite\
**Application:** https://erickanderson.github.io/heart-to-home/#book\
**Purpose:** Establish a durable visual system for the existing application and all future features, pages and components.

This guide is the source of truth for visual styling. Functional specifications and acceptance criteria remain authoritative for behaviour. The earlier cookbook mockups remain useful layout references; apply this updated colour system rather than their previous plum/cream palette.

The core palette, supporting colours, dimensions and interaction conventions below are the site-wide design standard. Apply them consistently across all current and future pages. Changes to the standard require explicit approval and an update to both the guide and shared theme. Do not silently change functionality or undertake unrelated UI redesigns.

## 1. Brand direction

Heart to Home should feel like a modern heirloom cookbook: warm, welcoming, nostalgic and personal, with the clarity of a contemporary digital product.

- **Personality:** Homey, cosy, generous, approachable, collaborative and quietly refined.
- **Visual cues:** Worn recipe cards, linen, cream paper, berry preserves, garden herbs and butter.
- **Balance:** Use calm, predominantly neutral surfaces so that food photographs and people's recipes supply the visual richness.
- **Avoid:** Stark black-and-white dashboards, neon colours, heavy gradients, overly decorative elements, low-contrast pastels used for text, and a generic corporate or restaurant aesthetic.
- **Preserve:** The approved Heart to Home house, heart and open-book symbol, serif headings, sans-serif body text, bottom navigation pattern and friendly, non-technical tone.

### 1.1 Approved logo suite

The approved logo is the selected house-roof, heart and open-book concept. It is supplied as flat, scalable vector artwork with rounded Mulberry outlines, a Mulberry heart, two Honey Butter pages. Sage remains part of the UI palette but must not appear in the logo artwork. The lowercase Mulberry wordmark is “heart to home”; the Dark Cocoa tagline is “A friendship cookbook”. The wordmark is a fixed outline using Lora Bold; the tagline is outlined DM Sans. These type choices apply to the logo artwork only; the site's Georgia headings and DM Sans body text remain unchanged.

Use the supplied asset files as the source of truth. Do not recreate the logo in CSS, substitute a generic house icon, or use the concept mockup as an app asset. All standard logo lockups and standalone marks are transparent; square app icons have an opaque Warm Parchment background.

| Asset (inside the logo suite's assets folder) | Use |
|---|---|
| logo-primary.svg | Default horizontal header and general branding, where the tagline is readable |
| logo-compact.svg | Mobile and space-constrained headers; omit tagline rather than shrinking it |
| logo-stacked.svg | Welcome/sign-in, splash and cover layouts where centered vertical branding suits |
| logo-mark.svg | Standalone brand symbol, small branded UI placements |
| logo-monochrome.svg / logo-mark-monochrome.svg | Single-colour Dark Cocoa print/export artwork |
| favicon.svg / favicon.ico / favicon-16.png / favicon-32.png / favicon-48.png | Browser tab icons and compatibility fallbacks |
| app-icon-192.png / app-icon-512.png | App manifest and installation icons |
| app-icon-maskable-512.png | Maskable manifest icon; use purpose "maskable" |
| PNG equivalents of the logo lockups and marks | Compatibility with export/render pipelines that cannot use SVG |

**Implementation requirements**

- Install assets into the existing project's static brand asset directory. Respect its GitHub Pages base path and current routing/build conventions; avoid root-absolute URLs that break deployment under a repository subpath.
- Replace existing brand assets at the shared shell/header, sign-in screens, loading states, favicon declarations, manifest/install icons and print/export placements as applicable. Keep existing navigation and UI icon behaviour.
- Default to a primary horizontal logo width of 230–270 CSS px, constrained by available width. Use the compact logo when the logo would otherwise be narrower than 210 CSS px. At widths below 160 CSS px, use the standalone mark if necessary, keeping an accessible brand name. These sizes are responsive defaults, not rigid container dimensions.
- Preserve the SVG's intrinsic aspect ratio; avoid stretching/cropping. Leave at least one quarter of the symbol height as clear space around larger branding placements; for tightly constrained headers, maintain at least 8 CSS px to adjacent elements.
- Use Warm Parchment, raised neutral or white surfaces for full-colour branding. Do not place it directly on noisy imagery or dark surfaces. Use the supplied Dark Cocoa monochrome mark on light print backgrounds; do not invent alternate colours.
- Provide accessible text on the brand link or image (“Heart to Home”); avoid duplicate announcements when visible brand text and logo are paired. If a logo acts as a home link, preserve its accessible name, destination, focus state and hit target.
- Use SVG for web display, PNG where required for compatibility, and the explicitly provided square raster icon sizes for installation. Retain other manifest metadata, service worker behaviour and cache strategy; update asset references and invalidate outdated branding caches as appropriate.

**Acceptance criteria**
- [ ] The header uses the supplied logo, not the old artwork, at desktop and mobile breakpoints without clipping, overflow or distorted proportions.
- [ ] The compact version replaces the full lockup when the tagline would be unreadable.
- [ ] New brand artwork appears consistently on sign-in, installation, loading and other existing brand placements; no stale old logo remains.
- [ ] The browser tab displays the provided favicon, and installed app icons display correctly in square and masked crops.
- [ ] Logo asset paths resolve in the deployed GitHub Pages app and no branding asset returns 404.
- [ ] Print/export uses the supplied single-colour logo where applicable, with no clipping or unwanted coloured background.
- [ ] Keyboard and screen reader behaviour, existing routes and recipe functionality remain unchanged.

## 2. Core colour palette

These are brand colours, not a rule that every colour must appear equally on every screen. Map them to semantic roles rather than applying raw hex values independently to each page.

| Name | Hex | Default role |
|---|---|---|
| Warm Parchment | #FFF9EF | Main app background, warm brand-neutral surface, text on dark primary buttons |
| Mulberry Jam | #723D46 | Primary brand, primary filled actions, logo accents, active navigation and selected states |
| Dark Cocoa | #472D30 | Headings, primary body text and strong labels |
| Garden Sage | #DDE4D2 | Quiet secondary surfaces, neutral category chips and selected secondary panels |
| Honey Butter | #FFE1A8 | Warm highlights, recipe/cover placeholders, small decorative accents |
| Baked Terracotta | #AA4939 | Secondary action text and borders, links and occasional brand accents |

**Colour hierarchy:** Parchment and neutral surfaces should dominate. Mulberry is the clear action colour. Cocoa is the standard text colour. Sage and butter are supporting accents, not competing primary button colours. Terracotta is reserved for appropriate secondary actions. Do not introduce a different primary colour for each section of the app.

### 2.1 Supporting colours and semantic states

| Semantic role | Hex | Usage |
|---|---|---|
| Outer canvas | #F2E8DA | Background outside the central app shell, if used |
| Raised surface | #FFFDFA | Cards, panels, menus and modal surfaces |
| Field surface | #FFFFFF | Form field fills where differentiation is useful |
| Muted text | #70605B | Secondary metadata, help text, placeholders |
| Decorative divider | #D8CDC0 | Nonessential card edges, separators; **not** a sole control boundary |
| Control border | #8D7C72 | Input/select/checkbox outlines and other meaningful boundaries on light surfaces |
| Selected tint | #F3E0D9 | Active navigation, selected chips, quiet mulberry backgrounds |
| Primary hover | #60323B | Primary button hover |
| Primary pressed | #512B33 | Primary button pressed |
| Secondary hover tint | #F6E5DB | Subtle terracotta hover background |
| Success foreground | #426247 | Success icon and text |
| Success background | #E5ECDD | Success message surface |
| Warning foreground | #80511D | Warning icon and text |
| Warning background | #FFF0CF | Warning message surface |
| Error foreground | #8C2E32 | Error text, invalid field border, destructive action |
| Error background | #F8E6E3 | Error message surface |
| Information foreground | #345969 | Informational icon and text |
| Information background | #E5EFF1 | Informational message surface |

Never use decorative accent colours as error or success indicators just because their hue is similar. Use the semantic state tokens, visible labels and appropriate icons.

## 3. Theme tokens and implementation

**Requirements**
- Maintain a single global theme source using semantic design tokens. Reuse the current project's existing CSS variable or theme configuration mechanism rather than installing another UI framework.
- Inventory existing theme variables and hard-coded colours before migration.
- Map all old colour references, theme-library variables, component styles and icon colours to the new semantic tokens.
- Preserve component behaviour. Do not perform a global search-and-replace of hex strings because the same old colour may serve different roles.
- Use CSS variables or theme classes in component styles. Avoid introducing raw hex colours inside individual page components. Exceptions include user-supplied content and deliberate image artwork.
- Prefer current reusable UI components; create shared components or variants only where needed.

### 3.1 CSS token reference

Use or adapt names to fit the existing codebase. The values and roles should remain consistent.

```css
:root {
  color-scheme: light;

  /* Brand primitives */
  --hth-parchment: #FFF9EF;
  --hth-mulberry: #723D46;
  --hth-cocoa: #472D30;
  --hth-sage: #DDE4D2;
  --hth-butter: #FFE1A8;
  --hth-terracotta: #AA4939;

  /* Surfaces and typography */
  --hth-canvas: #F2E8DA;
  --hth-background: var(--hth-parchment);
  --hth-surface: #FFFDFA;
  --hth-field: #FFFFFF;
  --hth-text: var(--hth-cocoa);
  --hth-text-muted: #70605B;

  /* Borders, actions and interactive states */
  --hth-divider: #D8CDC0;
  --hth-control-border: #8D7C72;
  --hth-primary: var(--hth-mulberry);
  --hth-on-primary: var(--hth-parchment);
  --hth-primary-hover: #60323B;
  --hth-primary-pressed: #512B33;
  --hth-secondary: var(--hth-terracotta);
  --hth-secondary-hover-bg: #F6E5DB;
  --hth-selected-bg: #F3E0D9;
  --hth-selected-text: var(--hth-mulberry);
  --hth-focus: var(--hth-mulberry);
  --hth-focus-gap: var(--hth-parchment);

  /* Quiet accents */
  --hth-sage-bg: var(--hth-sage);
  --hth-butter-bg: var(--hth-butter);
  --hth-on-accent: var(--hth-cocoa);

  /* Feedback states */
  --hth-success: #426247;
  --hth-success-bg: #E5ECDD;
  --hth-warning: #80511D;
  --hth-warning-bg: #FFF0CF;
  --hth-error: #8C2E32;
  --hth-error-bg: #F8E6E3;
  --hth-info: #345969;
  --hth-info-bg: #E5EFF1;

  /* Typography and geometry */
  --hth-font-heading: Georgia, "Times New Roman", serif;
  --hth-font-body: "DM Sans", system-ui, sans-serif;
  --hth-radius-control: 8px;
  --hth-radius-card: 12px;
  --hth-radius-panel: 16px;
  --hth-radius-pill: 999px;
  --hth-space-1: 4px;
  --hth-space-2: 8px;
  --hth-space-3: 12px;
  --hth-space-4: 16px;
  --hth-space-5: 24px;
  --hth-space-6: 32px;
  --hth-space-7: 48px;
  --hth-shadow: 0 2px 8px rgb(71 45 48 / 7%);
}
```

The snippet defines the required semantic colours and design tokens, not a drop-in replacement stylesheet. The agent must map it to the existing build, component library and theme configuration. Earlier inspection showed CSS variables such as `--plum`, `--paper`, `--ink`, `--muted`, `--line` and `--butter`; verify the current source before updating any aliases. If a legacy variable serves multiple roles (e.g. decorative borders and input outlines), split it into the appropriate semantic tokens. If the project uses a theme library, also map its semantic utilities to these tokens.

## 4. Typography

Retain the existing heading and body font families. Do not add a new typeface solely for the visual update.

| Role | Font | Size | Line height |
|---|---|---|---|
| Page heading | Georgia | 36–42px desktop; 28–32px mobile | 1.15–1.2 |
| Section heading | Georgia | 24–30px | 1.2–1.35 |
| Card title | Georgia | 18–22px | 1.25–1.4 |
| Body and recipe instructions | DM Sans | 16px | 1.5–1.65 |
| Buttons, field labels | DM Sans, medium/semibold | 14–16px | 1.4 |
| Secondary metadata | DM Sans | 13–14px | 1.4–1.5 |

- Use Cocoa as the default heading and body colour; Mulberry for branded headings sparingly.
- Use muted text only for secondary content, not essential instructions or recipe quantities.
- Maintain a clear semantic heading hierarchy; visual sizes do not replace HTML heading levels.
- Use sentence case; avoid all-capital headings and heavily tracked decorative labels.
- Recipe method and ingredient text must remain comfortable to read during cooking. Do not make these secondary or excessively small.
- Permit text enlargement and wrapping without truncating titles, clipping controls or obscuring content.

## 5. Layout, spacing and imagery

- Retain the application's existing shell, navigation and responsive behaviour. Use a consistent container width and margins across pages; do not widen particular pages simply to fit controls.
- Use the spacing scale above, favouring 16–24px for internal sections and 24–32px between related groups. On narrow screens, use comfortable 16px page gutters.
- Use clear section boundaries, restrained dividers and modest card outlines. Prefer flat surfaces and soft, subtle elevation rather than layered shadows or excessive bordered panels.
- Use rounded controls and card corners consistently. Pill shapes are for chips/tags, prominent primary buttons and compact status elements; do not make every component a pill.
- Use actual recipe and cookbook photographs when supplied. Keep aspect ratios consistent within each card grid, crop respectfully and provide clear accessible alternatives.
- When no photo is available, use a branded butter or muted sage placeholder with the existing logo/illustration language. Do not source or invent dish photographs that imply they belong to a user's recipe.
- Use the approved logo suite in section 1.1 and retain the existing UI icon family. Do not redraw, recolour or distort the logo. Check logo legibility on login, app header, favicon and loading states.
- Do not use heavy tinted areas behind long instructions or inputs. Use neutral, high-contrast reading surfaces.

## 6. Component styling standards

Use shared component variants and states rather than individually styled controls on each route.

| Component | Default styling | Interaction and accessibility |
|---|---|---|
| Primary action | Mulberry fill, Parchment text; pill or existing primary button shape | Hover/pressed variants above; clear label; loading indicator and duplicate-submit prevention |
| Secondary action | Terracotta text and border on neutral surface | Pale terracotta hover tint; accessible text and outline contrast |
| Tertiary/link action | Mulberry or Terracotta text | Underline inline text links; icon-only actions have accessible names |
| Destructive action | Error foreground or error fill with light text | Explicit label and confirm destructive changes; never indicate risk by colour alone |
| Form field | Field fill, Cocoa text, control border | Persistent label, muted placeholder, clear focus ring, error border plus inline error message |
| Select/dropdown | Same field styling, consistent chevron | Visible focus, accessible selection, appropriately sized hit area |
| Checkbox/radio | Neutral background, strong border; Mulberry selection | Visible checkmark/dot, label, keyboard and screen-reader support |
| Category chip/filter | Light sage or neutral outline with Cocoa text | Selected chip uses Mulberry with light text or selected tint with Mulberry text and a check/active indicator |
| Recipe tag | Sage or Butter tint, Cocoa text | Tags are labels unless explicitly interactive; do not style non-interactive labels as buttons |
| Cookbook/recipe card | Raised surface, subtle border, photo/placeholder, Cocoa title | Entire card selectable where intended; visible keyboard focus; maintain consistent card height without hiding important text |
| Bottom navigation | Parchment/raised neutral background, Cocoa icons and labels | Active item uses selected tint and Mulberry; label and programmatic current state; persistent placement |
| Pagination | Neutral buttons with strong boundaries as needed | Current page Mulberry fill; previous/next labels or accessible names; disabled state explicit |
| Modal/sheet/menu | Raised surface, rounded corners, subtle border/elevation | Focus management, accessible close action, outside-click/Escape where appropriate |
| Empty state | Neutral surface, gentle Butter/Sage accent | Friendly concise copy and one permission-appropriate action |
| Loading state | Neutral skeletons or simple spinner | Provide an appropriate status, avoid flashing and respect reduced motion |
| Success/warning/error/info | Corresponding semantic tint and foreground | Use an icon plus meaningful text; never rely solely on hue |
| Avatar | Selected tint or Sage, Cocoa/Mulberry text | Accessible name; actual user image where available |

### Focus and disabled states

- Show a visible focus indicator on every interactive control (3px Mulberry outline with 2px offset on neutral surfaces).
- On dark-filled controls, use a light gap/inner ring plus a dark outer ring so focus remains visible against both control and surrounding background.
- Keep focus unclipped by cards, sticky navigation or overflow containers. Never remove outlines without an equivalent.
- Use actual disabled semantics rather than relying on reduced opacity alone; maintain readable labels where possible. Do not disable an action silently without explaining the relevant prerequisite when needed.
- Ensure selected states have a checkmark, text, outline or other non-colour cue and appropriate accessibility semantics.

### Example CSS patterns

```css
.hth-primary {
  background: var(--hth-primary);
  color: var(--hth-on-primary);
  border: 1px solid var(--hth-primary);
  border-radius: var(--hth-radius-pill);
}
.hth-primary:hover { background: var(--hth-primary-hover); }
.hth-primary:active { background: var(--hth-primary-pressed); }
.hth-field {
  background: var(--hth-field);
  color: var(--hth-text);
  border: 1px solid var(--hth-control-border);
  border-radius: var(--hth-radius-control);
}
.hth-error-message {
  color: var(--hth-error);
  background: var(--hth-error-bg);
}
:where(button, a, input, select, textarea, [tabindex]):focus-visible {
  outline: 3px solid var(--hth-focus);
  outline-offset: 2px;
}
.hth-primary:focus-visible {
  box-shadow: 0 0 0 2px var(--hth-focus-gap);
}
```

Adapt example selectors to the existing components. Verify disabled, hover, active and focus states in the real application rather than relying on sample styles to cover every state.

## 7. Page-specific application

This is visual guidance only; use the approved page specifications for all behaviour and permissions.

| Page/feature | Apply the system |
|---|---|
| Sign-in and registration | Parchment background; Mulberry brand and primary action; accessible form fields, labels and validation. |
| Cookbooks landing page | Warm welcome heading in Cocoa; global search near the top; Sage/neutral category chips; raised cookbook cards; Mulberry create action; Terracotta secondary join action. |
| Individual cookbook | Neutral header and cover; selected sidebar or mobile filter tint; consistently styled recipe cards, category tags, sorting and pagination. |
| Recipe detail | Prioritise reading: neutral surfaces, Cocoa instructions and ingredients, clear headings. Use accents for categories and actions, not long paragraphs. |
| Add recipe / import / review draft | Shared field and button styles, readable section groupings, clear progress and error feedback; use semantic Warning for uncertain extracted fields. Optional absent values must not look like errors. |
| Groceries | Neutral list, legible quantities, checked-state indicator and accessible checkbox; avoid colouring each line arbitrarily. |
| Our people | Use read-only cards with circular avatars or initials, clear role labels, contribution counts and a scoped View recipes action. |
| Cookbook settings | Use a section picker and one visible panel. Keep deletion separate from routine actions. |
| My recipes | Show personal drafts and published recipes in cookbook groups. Use text for review state and keep destructive actions distinct. |
| My profile | Center the profile in a 760 px column. Use a Garden Sage summary, a circular portrait with a Parchment surround, Cocoa labels, Mulberry counts and Edit profile action. Place Cooking preferences and My account below as collapsed neutral cards. Keep forms on neutral surfaces. |
| Drafts, offline, export/PDF and other existing pages | Use the same tokens and components, include clear status and meaningful feedback; printed recipes should favour ink readability and minimal decorative ink. |

For newly introduced pages, start with existing heading, card, control, navigation and status patterns. Add a reusable component variant only when the existing system genuinely cannot support a new need. Do not introduce route-specific palettes.

### Recipe editor layout

Keep the optional, collapsible Extra details panel between Recipe details and Ingredients. In the [shared editor](../app/src/recipe-entry.css), use 8px (`--hth-space-2`) between a heading, its hint and the first field. Leave 16px (`--hth-space-4`) before related actions. Instructions span the available width and show at least six lines, including during draft review.

Below 768px, stack sections in one column. Amount and unit may share a row. Arrange steps spans the full column and is at least 44px tall. Support both touch dragging and move up/down buttons.

## 8. Accessibility and verified colour pairings

Target **WCAG 2.2 AA**, including text and non-text contrast, keyboard access, visible focus, responsive reflow, labels and status feedback.

The following contrast ratios are calculated from the chosen solid sRGB hex values using the WCAG relative luminance formula. These are component-level colour checks, not certification of the complete application.

| Foreground | Background | Ratio | Text contrast |
|---|---|---:|---|
| Mulberry #723D46 | Parchment #FFF9EF | 8.11:1 | AAA |
| Cocoa #472D30 | Parchment #FFF9EF | 11.89:1 | AAA |
| Cocoa #472D30 | Raised surface #FFFDFA | 12.27:1 | AAA |
| Cocoa #472D30 | Sage #DDE4D2 | 9.55:1 | AAA |
| Cocoa #472D30 | Butter #FFE1A8 | 9.84:1 | AAA |
| Mulberry #723D46 | Selected tint #F3E0D9 | 6.67:1 | AA |
| Terracotta #AA4939 | Parchment #FFF9EF | 5.39:1 | AA |
| Terracotta #AA4939 | Secondary hover tint #F6E5DB | 4.61:1 | AA |
| Muted #70605B | Parchment #FFF9EF | 5.71:1 | AA |
| Parchment #FFF9EF | Primary hover #60323B | 9.94:1 | AAA |
| Parchment #FFF9EF | Primary pressed #512B33 | 11.50:1 | AAA |
| Success #426247 | Success tint #E5ECDD | 5.66:1 | AA |
| Warning #80511D | Warning tint #FFF0CF | 5.98:1 | AA |
| Error #8C2E32 | Error tint #F8E6E3 | 6.83:1 | AA |
| Info #345969 | Info tint #E5EFF1 | 6.46:1 | AA |
| Parchment #FFF9EF | Error #8C2E32 | 7.86:1 | AAA |

For meaningful control boundaries, the Control Border token has 3.81:1 contrast against Parchment, 3.93:1 against the Raised surface, 3.99:1 against White and 3.30:1 against the Outer canvas. It must still be verified against any other adjacent surface. Decorative Divider is intentionally lower contrast; never use it as the only essential input outline or focus cue.

**Requirements**
- Normal text contrast at least 4.5:1, large text at least 3:1, and meaningful UI component boundaries/indicators at least 3:1 where WCAG requires it.
- Prefer the tested foreground/background combinations; avoid placing light text on sage, honey butter or selected tint.
- Do not apply opacity to text or overlay image text without rechecking actual rendered contrast.
- Inline links are identifiable without colour alone; invalid fields and active filters have non-colour cues.
- Target comfortable 44px interactive hit areas where practical, and meet applicable WCAG 2.2 target size requirements. Test small icon controls, chips and mobile nav.
- Test keyboard navigation, focus order, form labels and errors, live announcements, zoom/reflow, narrow screens and reduced motion. Use real semantic HTML, not decorative imitations of controls.
- Check long recipe titles, long ingredient quantities and enlarged text for overflow and clipping.

References:
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [Text contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [Use of colour](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- [Focus visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)

## 9. Voice and content

Use friendly, concise, plain-language copy. The app is about food and people; warmth should come from welcome and contextual messaging rather than unnecessary text on every screen.

- Use the existing brand name and friendly greeting (“What's cooking, Tara?” dynamically personalised).
- Use familiar labels: Cookbooks, Add recipe, Groceries, My recipes, Our people, Cookbook settings, Import recipe, Download cookbook, Review your recipe.
- Do not expose technical terms such as JSON, API errors or implementation details in user-facing copy.
- Use actionable empty/error states (“We couldn't read enough of this recipe. Try a clearer photo or enter the details manually.”).
- Keep cooking information accurate; do not sacrifice clarity for personality.
- Keep terminology consistent throughout settings, buttons, navigation and notifications.

## 10. Site-wide rollout plan and long-term maintenance

### 10.1 Implementation approach

**Requirements**
1. Audit the current app routes, shared components, branding assets, theme files, theme-library styles and hard-coded colours. Capture baseline screenshots before applying changes.
2. Add or update the global semantic theme tokens, map legacy variables to their semantic replacements and centralise shared styling.
3. Apply the update first to the common app shell, navigation, typography, buttons, inputs, cards and alerts. Verify their states before migrating individual pages.
4. Migrate every existing route, including signed-out screens, dialogs, dropdowns, loading/empty/error states and less frequently used settings, drafts, offline and export flows.
5. Install the approved logo suite and review existing UI icons for palette consistency. Follow section 1.1.
6. Run automated and manual visual, functional and accessibility checks. Compare actual rendered contrast and states against the style guide.
7. Add this style guide to the repository as a durable source of truth (suggested path: `docs/style-guide.md`) and reference it from the project's agent instructions or contributor documentation. Follow existing repository conventions and do not overwrite other instructions.
8. Keep a brief changelog for future token or component changes. Update the guide and actual theme together so documentation never drifts from implementation.

### 10.2 Definition of done

- [ ] Core Heirloom Kitchen colours are implemented consistently through one theme source.
- [ ] Existing pages and shared components use semantic tokens rather than ad hoc colours.
- [ ] Login, Cookbooks, individual recipe/cookbook, Add recipe/import, Groceries, Our people, Cookbook settings, profile/settings, My recipes, offline and remaining accessible routes have been inspected.
- [ ] Primary, secondary and destructive actions are distinguishable and consistent throughout the app.
- [ ] Default, hover, active, selected, focus, loading, disabled, error and empty states have been tested where relevant.
- [ ] Text and meaningful UI control contrast meets WCAG 2.2 AA; colour is not the sole indicator of state.
- [ ] Typography, spacing, cards, headings, controls and icon styles are consistent across desktop and mobile.
- [ ] Existing navigation, permissions, recipe data, drafts, photo uploads, recipe imports and export functionality continue to work.
- [ ] The approved logo assets are applied consistently as specified in section 1.1; actual recipe imagery is preserved and no example content is introduced into production.
- [ ] All future page and component work references the repository style guide and the shared token source.
- [ ] Any remaining approved exceptions, accessibility concerns or intentional deviations are documented.

### 10.3 Standing instructions for future development agents

Before creating or restyling a page or component:

- Read this style guide and inspect the existing shared components and semantic theme tokens.
- Reuse current components, layout, colours, typography and spacing where possible.
- Select colours by role, not preference. Do not create competing page-specific themes.
- Validate contrast and interaction states for new combinations.
- Do not add a new colour, font, component system or design variant unnecessarily. Document an approved new token or component in this guide and update its code source together.
- Prioritise the functional specification over visual mockups where they differ, while keeping the approved style system.
- Treat style changes as presentation improvements; do not alter data, security, membership, import or other behaviour without a separate approved requirement.

**Scope note:** This is a light-theme specification. Dark mode, alternate themes and a comprehensive component redesign are not included unless separately requested. Version 1.3 supersedes version 1.2 with the approved honey-butter-only book pages; all other design system rules remain unchanged. The specified supporting values and sizing conventions apply site-wide and require implementation testing. This guide is based on the approved palette and previously observed app design, not a fresh full-site code/accessibility audit.

## Project implementation and changelog

Use [the shared theme](../app/src/theme.css) and the existing [shell](../app/src/style.css), [controls](../app/src/controls.css), [feedback](../app/src/feedback.css), [cookbooks](../app/src/cookbooks.css), [categories](../app/src/categories.css) and [page layouts](../app/src/pages.css). Keep the 1120px app shell, bundled DM Sans Variable and embedded Noto fonts for PDF character coverage.

The [approved assets](../app/public/assets/) are final exports. Keep them unchanged. In `app/`, `npm run theme` updates the browser and manifest colors and PDF color tokens. The build automatically refreshes the offline cache. Follow [the repository checks](../AGENTS.md) and verify the logo at 320px, 390px, desktop and in print.

- **1.3 Garden Kitchen amendment** — Use the [profile styles](../app/src/profile.css) and existing semantic tokens. Link Recipes shared to Published. Keep My recipes in the bottom navigation and omit a duplicate shortcut beside Your cookbooks. Show saving progress and success with the shared status indicator.
- **1.3 cookbook navigation amendment** — Cookbooks, Add recipe, Groceries and My recipes form the bottom navigation. Our people and owner-only Settings belong to a cookbook. Both keep Cookbooks active. Reuse the [directory and settings styles](../app/src/people.css).
- **1.3 editor amendment** — Moved Extra details above Ingredients and standardized field spacing and mobile step controls.
- **1.3** — Adopted the approved honey-butter logo suite, responsive headers, stacked welcome artwork, monochrome printing and dedicated favicon and installation files. The UI palette remains unchanged.
- **1.1** — Adopted Heirloom Kitchen across the light theme. Centralized brand, component and feedback roles, split decorative and control borders, and aligned offline assets and print colors.
