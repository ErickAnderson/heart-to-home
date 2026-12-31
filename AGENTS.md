# Heart to Home project instructions

- Use `git gh ...` for GitHub CLI operations in this checkout. It is pinned to ErickAnderson. Do not run a global `gh auth switch` for this project. Normal Git operations already use personal credentials.
- Never write authentication tokens or service-role keys into source or committed configuration.
- Private specs, brainstorms and review records belong in the ignored `_internal_notes/` folder.
- Real app code is in `app/`. The `prototype/` and `prototype-site/` folders are separate historical design/deployment artifacts.
- Family cookbooks stay private. Anonymous readers may view only published recipes with an active shared link. Import drafts are visible only to their authenticated uploader.
- A recipe author may edit/delete their recipe; a cookbook owner is the admin and may delete published member recipes but cannot edit them. Enforce this in database rules as well as UI.
- Run `npm test`, `npm run test:e2e`, `npm run build`, and `node tests/check-build.mjs` from `app/` for relevant application changes. See README for optional real-backend tests.

## UI direction: mobile app first

- Treat the PWA as a mobile app: design for one-handed use, small screens and clear, direct actions; retain a polished desktop layout.
- App actions (add, remove, invite, revoke, save, sign out, import/export) must use visibly styled buttons with a consistent Lucide icon. Do not present actions as bare links or text-only ghost buttons.
- Keep short labels beside icons for important, destructive or unfamiliar actions. Familiar repeated utility actions may be icon-only with accessible names and keyboard/touch-friendly tooltips.
- Preserve semantics: use buttons for actions and anchors styled as buttons for navigational calls to action. Recipe source credits and ordinary prose links may remain text links.
- Use at least 44px targets for primary actions, clear spacing between destructive and routine controls, visible focus states, and existing permission/confirmation checks.
- Keep native select pickers visibly distinct from text inputs; numeric controls need visible increment/decrement affordances while fraction quantities remain editable.
- Review profile/account, people/invitations, editor, recipe, groceries and signed-out/shared views when auditing UI consistency. Verify 320px and 390px screens plus desktop; check overflow, long names and keyboard access.
- Every interactive control needs deliberate default, hover (fine pointers), pressed/active (touch and mouse), keyboard-focus and disabled states. Share hover/pressed colors where appropriate; do not rely on hover to communicate functionality on phones. Use pointer cursors for enabled actions/pickers and not-allowed cursors for disabled controls. Respect reduced motion and avoid hover-only actions.

## Heirloom Kitchen

Use Heirloom Kitchen v1.3 for all future design work. Use the supplied artwork in `app/public/assets/` exactly as specified in section 1.1, including monochrome print artwork and the maskable install icon.

Before creating or restyling any page or component, read [the style guide](docs/style-guide.md) and inspect [the shared theme](app/src/theme.css) and existing components. Reuse semantic roles and verify contrast and interaction states. Changes to the standard require explicit approval and coordinated updates to the guide, changelog and theme. Keep functional specifications and permissions intact.
