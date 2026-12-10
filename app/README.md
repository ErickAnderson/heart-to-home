# Heart to Home — mobile-first PWA

The real application lives here; `../prototype/` and its published website remain separate.

## Try locally

Requires Node 22.12+ (tested with Node 24).

```sh
cd ~/projects/recipe-app/app
npm install
npm run dev
```

Open http://localhost:5173. The server also prints a network URL for testing on a phone connected to the same Wi-Fi. Ordinary HTTP network URLs do not support installation or screen wake lock; test those later over HTTPS. Localhost supports development.

**No accounts or infrastructure are required for local review.** Without `.env`, the app opens as Erick in a clearly labelled local review mode. Recipes, comments, grocery items and profile settings persist in this browser's IndexedDB. Six sample recipes and four sample people are supplied. This mode does not simulate secure multi-user authentication or share data between devices. Clearing browser site data removes it. Export recipes before clearing it.

## Included now

- Phone-first cookbook navigation, desktop layout, recipe photography and existing plum/butter identity.
- Create and switch cookbooks; create/edit/delete recipes; stories, photos, source credit, tags, search and favourites.
- Recipe drafts saved separately per account, cookbook and recipe on the current device.
- Profile name, photo, city/town and country; location is displayed as `Erick — Indaiatuba 🇧🇷` beside contributions.
- Personal ingredient preferences: **Grams & mL** / **Cups & spoons**, separate **°C / °F** oven setting. No country-based defaults. Approximate 240 mL cups, 15 mL tablespoons and 5 mL teaspoons; known ingredient densities only. Unknown weights remain weights.
- Serving/yield scaling, including cookies/pieces, ranges and unquantified ingredients. Original quantities remain unchanged; cooking times aren't scaled.
- Step-by-step cooking, ingredient reference, large controls, keyboard-accessible native dialog and screen wake request where supported.
- Recipe comments with profile photo/initial, contributor name/location, date/time and removal of your own comments.
- Add selected ingredients to groceries (tick pantry ingredients to exclude); combine several recipes; manual items, check/uncheck, remove purchased items. Compatible quantities are not automatically merged yet.
- Print recipes using current servings and measurement preferences.
- Duplicate recipes; export cookbook JSON without private photos; import exported cookbook JSON. Structured Recipe JSON can fill an editable recipe draft.
- Install manifest/icons, relative build paths and application-shell service worker. Private API data and photos are **not** cached. Offline recipe reading/editing is not implemented.

## Prepared shared-account mode — test later

A Supabase adapter and SQL migration implement email/password registration, confirmation, login, password reset, Google OAuth, profile persistence, private cookbook membership, editor/viewer roles, expiring/revocable invitations, private image uploads, comments, shared groceries and favourites. Shared lists/comments refresh about every 15 seconds while idle. Recipe edits use a revision check to reject stale saves.

Cookbook keepers can create/revoke anonymous recipe links. Shared views expose recipe text and contributor name, excluding profile location, scans, photos, comments and member information. Public links cannot retract printouts or copies already made.

These flows are implemented but **not verified against a running Supabase project or Google provider yet**, per the decision to defer infrastructure. Local mode is the tested experience today. Never treat it as secure shared hosting.

When ready to test shared accounts locally:

1. Install Docker and the Supabase CLI.
2. From this directory, run `supabase start`, then `supabase db reset` to apply the migration to a fresh local database. Reset deletes local backend data; export anything needed first.
3. Copy `.env.example` to `.env`. Use the local API URL and **anon/public publishable key** printed by `supabase status`. Never put a service-role key or database password in a `VITE_` variable.
4. Restart `npm run dev`. With valid configuration, the app opens the real sign-in screen instead of local review.
5. Test registration and email confirmation using the local email viewer printed by Supabase. Test two users in separate browser profiles and two unrelated cookbooks before using real family data.
6. Google login additionally needs a Google OAuth client and provider configuration. Use the callback supplied by Supabase Auth and allow the website's exact return URL. Keep the Google client secret in Auth configuration, never in frontend files. It is intentionally not configured here.

For a hosted Supabase project later, apply the same SQL migration, configure allowed Auth redirect URLs, and replace only the public environment values. A frontend static host does not run the database or Google identity provider.

## Verification

```sh
npm test
npm run build
npm run preview
```

Tests cover location flags, scaling, density fallbacks, separate oven preferences, escaped user input, structured import, actual UI event flows for profile/recipe creation/comments/groceries/cooking, persistence after reopening, and stale-edit rejection. They use a simulated DOM and IndexedDB, not a real browser or real Supabase.

Before release: validate migrations and cross-family database/storage isolation; test Google/email recovery; inspect the UI on iPhone/Android and desktop; test print output, installed launch, service worker updates, screen wake, invitation acceptance after signup, removed-member access and concurrent list edits. Current tests do not establish those results.

## Remaining planned work

- Automatic website extraction, pasted prose parsing and handwriting/photo text recognition. Photo upload and manual transcription work; Recipe JSON import works. No arbitrary URL proxy is introduced.
- Keep the original card as an attachment separate from the recipe cover photo.
- Rich ingredient sections/reordering, per-item grocery editing/categories/merging, recovery/undo for deletions.
- Owner transfer, custom cookbook covers, account deletion with contribution/ownership handling.
- Photo choices in print layouts, bulk photo export, designed cookbook PDFs.
- User-facing save retry states for imports and broader conflict handling.
- Offline recipes, notifications, history and advanced collections remain future ideas. Meal planning is excluded.

## Structure

- `src/main.js`: views, forms, navigation and cooking interactions.
- `src/data.js`: real Supabase adapter and isolated local review persistence.
- `src/domain.js`: pure quantity, preference, profile and import helpers.
- `src/style.css`: mobile, desktop, print and cooking styles; daisyUI assets are bundled locally.
- `supabase/migrations/`: schema, membership permissions, private image policies and invitation/shared-link functions.
- `public/`: app icons, sample photos, manifest and service worker.
- `tests/`: domain and local UI/persistence tests.

The build output is `dist/`. Hash-based navigation and relative assets support static hosts and repository subpaths; no hosting or publishing has been configured. Local review data is not automatically migrated to a later shared database; export/import recipes to move them.

Sample asset provenance is retained here while the sample photos remain in use:

- Brigadeiro: [Mayra (Maych)](https://commons.wikimedia.org/wiki/File:Brigadeiro.jpg), [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), displayed with a layout crop under the same license.
- Christmas gingerbread: [KATRIN BOLOVTSOVA](https://www.pexels.com/photo/gingerbread-cookies-laid-on-white-surface-5702969/), [Pexels License](https://www.pexels.com/license/), displayed with a layout crop.
- Poutine: [Hannahrjones](https://commons.wikimedia.org/wiki/File:Better_Poutine.jpg), public domain, displayed with a layout crop.
- Original pasta, pancakes and toast samples: Unsplash image identifiers `photo-1473093295043-cdd812d0e601`, `photo-1528207776546-365bb710ee93` and `photo-1525351484163-7529414344d8`.

DaisyUI CSS is MIT licensed. Package versions are pinned in `package-lock.json`.

## GitHub Pages

The repository includes `.github/workflows/pages.yml`. Every push to `main` runs the tests, creates the static build and checks that its assets work under `/heart-to-home/`. Only `app/dist` is published; source notes and the old prototype are not part of the website.

Publication is gated by the repository Actions variable `PAGES_ENABLED=true`. Until that variable is set, the workflow tests/builds successfully and skips deployment.

Initial setup, once the repository's plan/visibility permits Pages:

```sh
gh api repos/ErickAnderson/heart-to-home/pages -X POST -f build_type=workflow
gh variable set PAGES_ENABLED --body true --repo ErickAnderson/heart-to-home
gh workflow run pages.yml --repo ErickAnderson/heart-to-home
```

Website URL: `https://erickanderson.github.io/heart-to-home/`.

This deploys **local-review mode** intentionally. Each visitor gets their own device/browser data; Google login and shared family data require connecting and testing the backend first. The banner remains visible. The workflow does not include backend keys. Later, add the public backend configuration at build time only after its database permissions and authentication have been verified.

The owner approved making the repository public. GitHub Pages is enabled with GitHub Actions, and `PAGES_ENABLED=true` is set. Successful pushes to `main` now publish the app automatically. Private planning notes remain excluded by `.gitignore`.

## Browser checks

```sh
npx playwright install chromium
npm run test:e2e
```

The E2E command starts its own server on port 5174 and closes it after the tests. It checks 320px and 390px phone viewports plus desktop, covering navigation, search, recipe actions, serving adjustments, full-screen cooking, comments, groceries, profile preferences, and recipe creation/editing. It also captures the main screens for visual review and checks for horizontal overflow and controls obscured by bottom navigation. These are Chromium emulations; physical iPhone/Android testing and connected authentication remain separate checks.

Mobile UX refinements group recipe tools into a menu, place cooking first, keep serving controls together, put required recipe details before the optional story, and keep profile measurement explanations available on demand. Before/after screenshots and the internal review record remain in the ignored `_internal_notes/` directory.
