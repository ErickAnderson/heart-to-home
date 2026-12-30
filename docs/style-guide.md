# Heart to Home · Heirloom Kitchen 1.1

This light theme is the visual standard for [Heart to Home](https://erickanderson.github.io/heart-to-home/#book). Apply it to all new and existing pages. Functional specifications govern behavior and permissions. Older mockups can inform layout. This guide supersedes their colors.

## Direction

Think of an heirloom cookbook with parchment pages, worn cards, linen, berry preserves, garden herbs and butter. Keep spaces warm and calm so the recipes, photos and people stand out. Avoid harsh black and white, neon, heavy gradients, elaborate decoration, weak pastel text and dashboard styling.

Preserve the original book, house and heart artwork, Lucide icons, serif headings, sans-serif body, responsive shell and bottom navigation. Dark mode, alternate themes, a new logo and changes to data, permissions or workflows require separate approval.

## Theme contract

Read [theme.css](../app/src/theme.css) before creating or restyling a component. It defines the CSS variables and DaisyUI roles. The names below omit the shared `--hth-` prefix. Choose by purpose. Avoid page palettes and raw component colors. Preserve user content and image artwork.

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Warm Parchment | parchment, background, on-primary, focus-gap | #FFF9EF | Main background and light text on dark controls |
| Mulberry Jam | mulberry, primary, selected-text, focus | #723D46 | Primary actions, selected states, brand |
| Dark Cocoa | cocoa, text, on-accent | #472D30 | Headings, body, quantities, labels |
| Garden Sage | sage, sage-bg | #DDE4D2 | Quiet panels, categories, tags |
| Honey Butter | butter, butter-bg | #FFE1A8 | Placeholder covers, highlights |
| Baked Terracotta | terracotta, secondary | #AA4939 | Secondary action borders and text, links |
| Outer canvas | canvas | #F2E8DA | Optional outer surface |
| Raised | surface | #FFFDFA | Cards, menus, sheets, dialogs |
| Fields | field | #FFFFFF | Inputs |
| Secondary text | text-muted | #70605B | Metadata, hints, placeholders |
| Decorative | divider | #D8CDC0 | Separators, card edges only |
| Boundaries | control-border | #8D7C72 | Fields, checkboxes, outlined controls |
| Selected | selected-bg | #F3E0D9 | Navigation, filters, avatars |
| Primary hover | primary-hover | #60323B | Fine pointer |
| Primary pressed | primary-pressed | #512B33 | Mouse and touch |
| Secondary hover | secondary-hover-bg | #F6E5DB | Secondary actions |
| Success | success, success-bg | #426247 on #E5ECDD | Confirmations |
| Warning | warning, warning-bg | #80511D on #FFF0CF | Uncertain extracted details |
| Error | error, error-bg | #8C2E32 on #F8E6E3 | Invalid fields, failed actions, destructive actions |
| Information | info, info-bg | #345969 on #E5EFF1 | Explanations and status |

Use neutral surfaces for long instructions and groups of inputs. Keep text fully opaque. Check contrast again for any overlay or new pairing. Accents never stand in for feedback colors.

## Type and layout

| Role | Face | Size | Line height |
| --- | --- | --- | --- |
| Page title | Georgia | 36–42px desktop, 28–32px mobile | 1.15–1.2 |
| Section title | Georgia | 24–30px | 1.2–1.35 |
| Card title | Georgia | 18–22px | 1.25–1.4 |
| Body, ingredients and steps | DM Sans | 16px | 1.5–1.65 |
| Actions and field labels | DM Sans medium or semibold | 14–16px | 1.4 |
| Secondary details | DM Sans | 13–14px | 1.4–1.5 |

Use `font-heading` and `font-body`. DM Sans Variable is bundled for offline use. Preserve heading levels, use sentence case and avoid heavy tracking. Let titles, quantities and labels wrap. Keep cooking text large and dark. The standalone PDF retains embedded Noto fonts for offline character coverage.

- Use the shared 1120px outer shell and narrower reading or form measures. Keep 16px phone gutters. Keep the dock clear of content and focus.
- `space-1` through `space-7` are 4, 8, 12, 16, 24, 32 and 48px. Favor 16–24px inside sections and 24–32px between groups.
- Radii for controls, cards, panels and pills are 8, 12, 16 and 999px. Reserve pills for chips, compact status and prominent actions. Use flat surfaces, restrained separators and `shadow` (0 2px 8px Cocoa at 7%).
- Respect the crop and aspect ratio of uploaded photos. Provide meaningful alternatives or mark redundant art decorative beside a title. Use the original mark on Butter or Sage when a photo is missing. Never substitute an invented dish photo.

## Shared components and interactions

Reuse [controls](../app/src/controls.css), [shell and cards](../app/src/style.css), [feedback](../app/src/feedback.css), [cookbooks](../app/src/cookbooks.css), [categories](../app/src/categories.css) and [page layouts](../app/src/pages.css).

| Component | Standard |
| --- | --- |
| Primary | Mulberry fill, Parchment text. Use hover and pressed tokens. Show progress and prevent duplicate submission. |
| Secondary | Terracotta text and border on neutral, pale Terracotta hover. |
| Tertiary | Mulberry or Terracotta. Underline prose and credit links. Use labeled buttons for actions and styled anchors for navigation. Name icon controls and provide tooltips. |
| Destructive | Error text or Error fill with light text, explicit accessible name, separation and confirmation for destructive changes. |
| Fields | Persistent label, white fill, Cocoa value, muted placeholder, strong outline. Pair invalid borders with explanatory text. Keep the picker chevron and numeric step controls visible. Allow fractions. |
| Checkbox and radio | Native semantics, strong outline, visible mark or selected indicator, clickable label, keyboard operation. |
| Categories | Sage or neutral, Cocoa text. Select with Mulberry and light text or selected tint with Mulberry and a check or outline. Expose checked or pressed state. |
| Tags | Sage or Butter with Cocoa. Display labels stay visually distinct from buttons. |
| Cards | Raised surface, subtle edge, photo or placeholder, Cocoa title. Make intended card area selectable. Preserve title wrapping, consistent grid heights and focus. |
| Navigation | Persistent neutral dock, Cocoa icons and labels. Mark current item with tint, Mulberry, visible indicator and `aria-current`. |
| Pagination | Strong neutral controls, Mulberry current page, named previous and next buttons, explicit disabled state. |
| Menus and dialogs | Raised surface, rounded edge and subtle elevation. Manage focus, name the close action and support Escape and outside dismissal where appropriate. |
| Empty and loading | Concise guidance, gentle accent and one permitted action where appropriate. Use an announced spinner or neutral skeleton. Respect reduced motion. |
| Feedback | Match semantic foreground with its tint. Use an icon and meaningful text, live status for progress and an alert for failures. |
| People | Use the actual photo when available or a named initial on selected tint or Sage. Keep membership and permissions legible. |

Provide deliberate default, hover on fine pointers, touch and mouse press, selected, disabled and keyboard states. Use a 3px Mulberry focus ring offset 2px with a light gap on dark controls. Keep focus visible inside scrolling areas and above sticky elements. Use real disabled attributes and readable labels. Explain prerequisites. Use pointer and unavailable cursors appropriately.

## Routes and voice

Use plain US English, dynamic greetings such as “What’s cooking, Tara?” and familiar action labels. Never expose parser names, data formats, service errors, codes or implementation details. Give a useful next step, for example “We couldn’t read enough of this recipe. Try a clearer photo, crop the page or enter the recipe manually.”

- Sign in and registration use Parchment, Mulberry branding, clear fields and validation.
- Cookbooks puts the greeting and search above category filters and raised cards. Create is primary and Join is secondary. Individual cookbooks share filters, sort, cards and pagination across desktop and mobile.
- Recipe, shared links and cooking mode keep ingredients and instructions neutral and legible. Keep source links distinct.
- Add recipe, Import recipe, My drafts and Review your recipe use shared controls, progress and actionable feedback. Warn about uncertain content. Keep optional blanks distinct from errors.
- Groceries shows readable quantities and a visible checked state. Our People, sharing, profile, admin and settings use consistent avatars, role labels and separate destructive actions.
- Offline and export flows explain status. Use minimal ink for print and maintain legibility in downloaded cookbooks.

## Accessibility and release checks

Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Check [text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) at 4.5 to 1, large text at 3 to 1 and [meaningful boundaries](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) at 3 to 1. Include [non-color cues](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) and [visible focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html). Aim for 44px touch targets and verify the applicable 24px minimum or spacing exception.

Reference ratios for solid colors are component checks. They cannot certify the entire app.

| Pair | Contrast to 1 |
| --- | --- |
| Mulberry on Parchment, selected tint | 8.11, 6.67 |
| Cocoa on Parchment, raised, Sage, Butter | 11.89, 12.27, 9.55, 9.84 |
| Terracotta on Parchment, secondary hover | 5.39, 4.61 |
| Muted on Parchment | 5.71 |
| Parchment on primary hover, pressed, Error | 9.94, 11.50, 7.86 |
| Success, Warning, Error, Information on their tints | 5.66, 5.98, 6.83, 6.46 |
| Control border against Parchment, raised, white, canvas | 3.81, 3.93, 3.99, 3.30 |

1. Inventory affected routes, assets, hard-coded values and existing shared patterns. Capture private baseline screenshots.
2. Apply shared tokens and components first. Verify states before updating individual routes, menus, dialogs, empty views and rare paths.
3. Compare mobile at 320 and 390px with desktop. Check long content, zoom, reflow, keyboard order, labels, errors, announcements, focus, target sizes, rendered contrast and reduced motion.
4. Run the checks in [AGENTS.md](../AGENTS.md). Inspect sign-in, logo, favicon, installed icons, offline shell, import, drafts, recipe data, uploads, permissions, navigation, sharing, print and PDF. Keep samples out of production. Record unresolved accessibility findings and approved exceptions.
5. Get explicit approval for changes to the standard. Update this guide, its changelog and the shared theme together. In `app/` run `npm run theme` to refresh the installed app, icons and PDF colors. Review generated files before committing.

## Changelog

- **1.1** — Adopted Heirloom Kitchen across the light theme. Centralized brand, component and feedback roles, split decorative and control borders, and aligned offline assets and print colors.
