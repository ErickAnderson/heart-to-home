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

- Phone-first cookbook navigation, desktop layout, recipe photography and the Heirloom Kitchen honey-butter identity.
- **Cookbooks** shows owned cookbooks first, then shared ones, each alphabetically. Create a private cookbook or join one with an invitation link or code. Search by title, ingredient, category, tag, contributor or cookbook across published recipes in all accessible cookbooks. Clear filters to return to the cards.
- Open a cookbook to browse ten recipes at a time. Choose a category and sort by Newest or A to Z. Bookmark the page to keep its filters. Owners can open **Settings** to change the name, description, cover and membership. **More** opens favorites, PDF export, private drafts and offline copies. Pick one or more categories when saving recipes or private drafts. URL and file imports without a matching category can wait until review. Older uncategorized recipes can still be read.
- **My profile → My account → Admin** lets app admins append categories and view or delete published recipes across cookbooks. This gives no access to other people’s drafts, originals or family membership lists. Cookbook ownership alone grants no app-wide permissions.
- Optional comma-separated tags appear on recipe pages and in search. The editor accepts up to ten distinct tags of 30 characters each. Matching ignores case and extra spaces and reuses spellings from recipes visible to the writer in that cookbook.
- Private drafts saved to the signed-in uploader’s account, under My recipes → Drafts and an explicit Publish action. No browser-only draft substitute is used.
- **My profile** shows a photo or initials, name, location, optional About me and current cookbook and published contribution totals. **Recipes shared** opens **My recipes → Published**. Profile edits and cooking preferences save independently.
- Personal ingredient preferences: **Metric (g & ml)** / **Home (cups & spoons)**, separate **°C / °F** oven setting. No country-based defaults. Approximate 250 mL cups, 15 mL tablespoons and 5 mL teaspoons; known ingredient densities only. Unknown weights remain weights.
- Serving/yield scaling, including cookies/pieces, ranges and unquantified ingredients. Original quantities remain unchanged; cooking times aren't scaled.
- Step-by-step cooking, ingredient reference, large controls, keyboard-accessible native dialog and screen wake request where supported.
- Recipe comments with profile photo/initial, contributor name/location, date/time and removal of your own comments.
- Add selected ingredients to groceries (tick pantry ingredients to exclude); combine several recipes; manual items, check/uncheck, remove purchased items. Matching ingredients merge automatically across recipes using compatible units; preparation notes stay separate. Shop by aisle and change categories per item.
- Print recipes using current servings and measurement preferences.
- Duplicate recipes; export cookbook JSON without private photos; import exported cookbook JSON. Structured Recipe JSON can fill an editable recipe draft.
- Install manifest/icons, relative build paths and application-shell service worker. Explicit **Save offline** copies support reading, cooking and PDF export, including covers and original attachments. Private API responses are never blanket-cached; offline editing is excluded.

## Shared-account mode — tested locally

A Supabase adapter and SQL migration implement email/password registration, confirmation, login, password reset, Google OAuth, profile persistence, private cookbook membership, editor/viewer roles, revocable invitations (new links stay active until revoked), private image uploads, comments, shared groceries and favorites. Comments refresh about every 15 seconds while idle. Groceries listen for cookbook changes while the list is open. Recipe edits use a revision check to reject stale saves.

Cookbook Owners can create/revoke anonymous recipe links. Shared views expose recipe text and contributor name, excluding profile location, scans, photos, comments and member information. Public links cannot retract printouts or copies already made.

Email/password accounts, recipe ownership rules, private drafts, publication, URL/PDF/image imports and shared-link reads have now been tested against the dedicated local Supabase stack. The hosted Supabase project is connected for email/password testing without confirmation emails. Google OAuth and email delivery remain unconfigured. Local-review mode remains a separate single-browser experience, with account-dependent editing/import/draft operations gated until real sign-in is connected.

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

- Better handwriting recognition. Public recipe websites, pasted recipe text, PDF text/scanned pages and image OCR are implemented with mandatory review. The URL fetcher checks public destinations and site access rules.
- Recovery/undo for deletions and direct quantity editing in groceries.
- Owner transfer, custom cookbook covers, account deletion with contribution/ownership handling.
- Custom print layouts and bulk original-file export.
- User-facing save retry states for imports and broader conflict handling.
- Offline editing/sync, notifications, history and advanced collections remain future ideas. Meal planning is excluded.

## Structure

- `src/main.js`: views, forms, navigation and cooking interactions.
- `src/data.js`: real Supabase adapter and isolated local review persistence.
- `src/domain.js`: pure quantity, preference, profile and import helpers.
- `src/style.css`: mobile, desktop, print and cooking styles using the shared controls and Heirloom Kitchen tokens.
- `supabase/migrations/`: schema, membership permissions, private image policies and invitation/shared-link functions.
- `public/`: app icons, sample photos, manifest and service worker.
- `tests/`: domain and local UI/persistence tests.

The build output is `dist/`. Hash-based navigation and relative assets support static hosts and repository subpaths. GitHub Pages publishes the app automatically from `main`. Local review data is not automatically migrated to a later shared database; export/import recipes to move them.

Sample asset provenance is retained here while the sample photos remain in use:

- Brigadeiro: [Mayra (Maych)](https://commons.wikimedia.org/wiki/File:Brigadeiro.jpg), [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), displayed with a layout crop under the same license.
- Christmas gingerbread: [KATRIN BOLOVTSOVA](https://www.pexels.com/photo/gingerbread-cookies-laid-on-white-surface-5702969/), [Pexels License](https://www.pexels.com/license/), displayed with a layout crop.
- Poutine: [Hannahrjones](https://commons.wikimedia.org/wiki/File:Better_Poutine.jpg), public domain, displayed with a layout crop.
- Original pasta, pancakes and toast samples: Unsplash image identifiers `photo-1473093295043-cdd812d0e601`, `photo-1528207776546-365bb710ee93` and `photo-1525351484163-7529414344d8`.

Package versions are pinned in `package-lock.json`.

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

The build step reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from GitHub Actions repository variables. Only the public publishable key belongs here; never use a service-role key, secret API key or database password. The test steps deliberately keep local-review configuration, while production uses the hosted backend. Without both public values, a build remains in local-review mode.

`VITE_AUTH_GOOGLE_ENABLED` and `VITE_AUTH_EMAIL_RECOVERY_ENABLED` default to `false`, hiding sign-in/recovery options until their services are configured. These flags control UI availability; Supabase Auth remains responsible for authentication.

The owner approved making the repository public. GitHub Pages is enabled with GitHub Actions, and `PAGES_ENABLED=true` is set. Successful pushes to `main` now publish the app automatically. Private planning notes remain excluded by `.gitignore`.

## Browser checks

```sh
npx playwright install chromium
npm run test:e2e
```

The E2E command starts its own server on port 5174 and closes it after the tests. It checks 320px and 390px phone viewports plus desktop, covering navigation, search, recipe actions, serving adjustments, full-screen cooking, comments, groceries, profile preferences, and recipe creation/editing. It also captures the main screens for visual review and checks for horizontal overflow and controls obscured by bottom navigation. These are Chromium emulations; physical iPhone/Android testing and connected authentication remain separate checks.

Mobile UX refinements expose direct print/copy icon actions, place cooking first, keep serving controls together, put required recipe details before the optional story, and keep profile measurement explanations available on demand. Before/after screenshots and the internal review record remain in the ignored `_internal_notes/` directory.

## Tara’s review changes — 10 December 2026

Recipe cards now have a **Metric / Home** display toggle. Each opens with the signed-in viewer’s saved ingredient preference, falling back to the original units when unset. The toggle affects only this view. The source recipe stays unchanged. Metric quantities use sensible rounded numbers; Home uses kitchen fractions. Known ingredient densities distinguish flour, butter, sugar and other supported ingredients; unknown weight-to-volume equivalents retain the original unit. A cup is 250 mL, tablespoon 15 mL and teaspoon 5 mL. Oven preference remains separate.

Ingredients are structured rows: ingredient, amount (including fractions), unit and preparation notes. Existing free-text rows still load, and are converted into rows in the editor without overwriting source records just by viewing them.

**Authenticated features use real accounts, not the local-review identity:**

- Only an author with Owner or Contributor access can edit a recipe. Owners can delete published member recipes. Viewers cannot change recipes. Database policies enforce these rules. A separate admin function limits cross-cookbook moderation to published recipes.
- Imports create private drafts visible only to the uploader. **My recipes → Drafts** survives sign-out and reload. **Publish recipe** updates the existing draft after review. Unreadable recipes offer a retry, copied text or manual entry.
- The authenticated Supabase function reads public recipe URLs. It checks robots.txt for each destination, validates public network addresses, and rejects detected login and paywall gates. It reads Schema.org Recipe JSON-LD and microdata first, then fills gaps using visible recipe cards and labeled sections. It never downloads the source photos. Pages that need JavaScript or block the importer can be entered by hand or pasted with the original link retained.
- URL imports open immediately as uploader-only drafts. Missing values are highlighted. Review the yield, categories and ingredient quantities before publishing. Cards credit the original author when available. Recipe details show the source website and link.
- The default interface language and date formatting use US English. The measurement and temperature preferences remain independent.
- **From a photo or document** accepts JPG, PNG, WebP, HEIC and PDF up to 10 MB. **From copied text** accepts up to 50,000 characters. The Pages app sends one original file or one text field with consent and a Supabase user session to the [manually deployed Worker](../worker/README.md). Only approved testers can use external reading. An explicit on-device fallback is available for an unreachable service. Local previews use the previous reader. Website import remains separate.
- **Add a recipe** uses the [Heirloom Kitchen v1.3 guide](../docs/style-guide.md). Choose an owned or contributor cookbook. A destination is required by the existing database model. A private draft may be incomplete and move to another writable book. Published recipes retain their contributor and cookbook. Time totals can be automatic for manual entry, overridden or explicitly reset. Imported totals are never calculated.
- Apply `supabase/migrations/202612310001_recipe_editor.sql` before publishing this editor. It adds `time_mode`, `original_id` and `share_original`, permits blank yields and units, and preserves access to a contributor’s own draft if membership changes. The author must select a writable cookbook to save again. The migration also permits original HEIC files in the private attachment bucket. New dish images and cookbook covers have 1600px display and 480px card variants. Existing paths keep working.
- Family cookbooks remain private. Logged-out viewing works only for active shared links to published recipes. Drafts cannot be shared publicly.

GitHub Pages now connects to the hosted Supabase backend through public connection variables. Account-dependent operations use real Auth identities and database permissions. Local development without connection variables retains the separate device-only review mode.

### Local account-backed testing

The project now uses a dedicated local Supabase project `heart-to-home` on ports **54421–54429**, avoiding other projects on the standard ports. A real local database and Auth were used to test RLS, author/admin/other-user permissions, private drafts, publication and link access. Google OAuth still requires Google provider credentials; email/password local sign-in works without that provider.

1. `supabase start` and `supabase migration up` from `app/`.
2. Put the local API URL and anon/public key from `supabase status` into an ignored `.env.backend` file using the names in `.env.example`. Do not use a service-role key.
3. `supabase functions serve import-recipe` in a separate terminal.
4. `npm run dev:backend` opens the real account-backed app at `http://localhost:5175`.
5. `npm run test:backend` tests real Auth/data permissions and the live Oh She Glows import. `npm run test:e2e:backend` tests ownership, private review/publication and PDF/image imports through the browser. These create disposable test accounts in this dedicated local project.

Local Auth uses the CLI's development email settings. Before a hosted rollout, configure email confirmation/delivery, Google, redirect URLs and the Edge Function, and apply all migrations. The Pages workflow continues running the non-backend tests; backend tests must run against an actual prepared stack.

### Readable links and indexing

Recipes now have stable readable slugs, for example `#recipe/brazilian-brigadeiro`. Duplicate names receive a numeric suffix. Renaming retains the slug, and existing UUID recipe/edit URLs remain accepted. Shared links contain the readable recipe slug plus their private token; old token-only links still work. Recipe-specific browser titles are set.

GitHub Pages still uses hash navigation, so these are usability improvements rather than a claim of crawlable SEO pages. Private family recipes and bearer-token shared links are deliberately marked `noindex, nofollow`. A future intentionally public recipe catalogue would need clean public paths and generated/server-rendered metadata; it is not enabled here.

## Hosted accounts — 10 December 2026

The linked free project is `heart-to-home` (`scnohaeotjkepgenthdr`). The website uses real email/password accounts. Signups do not require confirmation email in this test configuration. Google sign-in, SMTP, email recovery and notification emails remain off. Invitations are copied links; comments appear inside the app.

The schema migrations and the authenticated `import-recipe` Edge Function are deployed. Recipe and avatar buckets are private. The Pages build uses the repository's public connection variables; no privileged credential is included in the browser build.

Create an account on the website, create a cookbook, then use **Settings → Invitations → Create invitation link** to invite another account. Browser-only review data remains on its original device and is not automatically uploaded. Export/import recipes if you want to move it.

### Run hosted checks deliberately

1. Keep this checkout linked to the intended Supabase project.
2. Put that project's URL and public publishable key into an ignored `app/.env.hosted`, using the variable names in `.env.example`. Keep confirmation emails disabled for this no-email test.
3. From `app/`, run `npm run test:e2e:hosted`.

Set `E2E_IMPORT_SITES=1` to also exercise seven real recipe URLs through the hosted review screen.

This test starts a temporary app server on port 5176 and uses the actual hosted API. It requires the `.env.hosted` URL to match the linked project. It creates disposable test users, a cookbook and photos, checks email/password login, profile persistence, copied invitations, recipes, comments, groceries, private drafts, author/admin permissions, private storage and authenticated URL imports, then removes only its own test records/files. Cleanup uses the authenticated CLI, and the browser uses only the public key. The command is intentionally separate from normal CI and local-review tests.

Before enabling Google or recovery in the UI, configure the matching provider/email delivery, then set the corresponding repository feature variable to `true` and redeploy. Email confirmation is controlled separately in Supabase Auth. This setup sends no confirmation, invite or comment emails.

## Recipe category rollout

Apply migration `202612290001_recipe_categories.sql` before deploying this client. It moves matching legacy tags into the seven initial categories and preserves the other tags. Review the live mapping before applying. The database enforces list membership on every new or edited recipe. New categories reach open editors via Supabase Realtime.

For the first app admin, a trusted database operator inserts the approved Auth user UUID into `public.app_admins(user_id)`. Grant this role only to approved administrators. It allows category creation and viewing and deleting published recipes across all cookbooks. The client has no permission to assign app admins or modify existing categories.

## Pilot sample recipes

Migration `202612100007_sample_recipes.sql` adds the six prototype recipes to the existing private **Family cookbook** owned by **Erick**: lemon/basil pasta, Sunday pancakes, avocado/egg toast, Christmas gingerbread cookies, Canadian poutine and Brazilian brigadeiro.

The seed uses structured ingredients, original quantities/yields, stories and the bundled sample photos. The cookbook's real owner owns the records; original demo contributors are credited in the stories. It creates no placeholder accounts or public links. Existing recipe titles in that cookbook are skipped without editing their content. On an empty database it skips the optional pilot data; ambiguous matching cookbooks stop the migration rather than choosing one arbitrarily.

Recipe-import regression coverage, real online fixture sources and local test commands are documented in [the import E2E guide](./e2e-import/README.md).


## Keepsakes, sections, shopping and travel copies

- **Originals** can be attached under **Make it yours → Recipe origins** without running an import. Files stay private unless the contributor chooses to share them with cookbook members on publication. Existing shared keepsakes remain available from recipe details. Scans are never used as dish photos.
- **Ingredients and method:** **Add section** creates named ingredient groups. Each group has its own add control; removing a heading keeps the ingredients. **Arrange steps** supports touch/mouse drag handles and keyboard-friendly up/down buttons. Apply the order, then save the recipe.
- **Shopping:** additions merge matching names and preparation notes. Weight and volume each normalize internally (kg/g; L/mL/cups/spoons); weights never silently merge with volumes. Uncertain ranges remain separate, purchased rows are excluded, and **Combine duplicates** handles older lists. Aisle choices persist. Database transactions serialize concurrent family additions.
- **Offline:** choose **Save offline** on a published recipe, then **Saved offline** in the cookbook. Copies include cover images and original/edited attachments. Sign-out locks the active identity and keeps device copies for the next sign-in by that account. On a shared device, explicitly remove downloaded recipes before handing it over. Local browser storage is not encrypted by the app. Online access checks prune copies of inaccessible/deleted recipes. An already-downloaded copy cannot be remotely revoked while its device stays disconnected. Offline views support servings, measurements, cooking and export; comments and changes need a connection. Browser storage quotas/site-data clearing can remove copies; original account data remains in Supabase.
- **Cookbook PDF:** choose **Make cookbook PDF**, enter a title, choose recipes, and include photos/stories as desired. The downloaded A4 PDF has a branded cover, contents with page numbers, contributor/location text, ingredient sections, numbered methods, source credits and page footers. It uses original yields and your ingredient/oven preferences. Bundled OFL-licensed Noto fonts support accents and work offline. Country codes replace flag emoji in the PDF.

Apply migrations `202612110001` and `202612110002` before deploying the new client. The first adds attachment metadata, private storage policies and the grocery aisle/RPC; the second canonicalizes older/fractional quantities on the server. Neither changes existing recipe contents or publication status.

Additional checks (dedicated local Supabase running):

```sh
npm run test:backend
npm run test:e2e:backend
npm run test:e2e:pwa
```

The PWA check builds against `.env.backend`, serves a production preview on 5177, disables networking and reloads the installed service-worker shell. It verifies cached covers/originals, cooking, PDF fonts/downloads and sign-out isolation. Upgrade checks start with a legacy worker, install the new shell and verify automatic reload; unfinished form entries defer reload until the user saves/reopens. Backend checks exercise draft/attachment permissions, immutable originals, viewer restrictions, fractional and concurrent grocery merges, image/PDF crop-and-rotate, drag ordering and 320/390/1280px layouts. Backend/PWA artifacts stay in ignored `_internal_notes/`.

## Cookbook people, settings and personal recipes

- Open a cookbook and choose **Our people** (`#book/{id}/people`) for its read-only directory. Shared profile fields are limited to the display name, location, About me and avatar. Contribution counts and filters use the signed-in contributor's identity and published recipes in that cookbook. Old `#people` bookmarks prompt for a cookbook.
- Only the owner can open **Settings** (`#book/{id}/settings`). Separate sections cover details, membership, invitations and cookbook files. Revoking a link deletes that invitation without removing existing members. Existing expiry dates remain in force. If clipboard access fails, select the displayed link and copy it manually.
- Contributors and viewers can leave via **More**. Published recipes retain their credit. Private drafts remain available in **My recipes** under Unassigned recipes until the author chooses a writable destination. Deleting a whole cookbook is separate and permanently removes its recipes, including drafts.
- **My recipes** opens Drafts (`#my-recipes`, also `#drafts`) or Published (`#my-recipes/published`). Only the author's own contributions appear here. Copying between cookbooks remains a future enhancement.
- Apply the cookbook people migration before releasing the frontend. Local regression coverage includes `npm run test:e2e:backend -- --grep "cookbook routes"` for multi-account access and `npm run test:e2e -- --grep "cookbook people"` for responsive layout, keyboard behavior and accessibility.


## Profile, shopping and loading performance

Apply migrations `202612310003` and `202612310004` before releasing the client. They add a member-readable grocery revision per cookbook and an optional profile bio limited to 200 characters. The directory returns only shared fields. Users may remove their own superseded avatars. Neither migration rewrites recipes or tags.

- The grocery page subscribes to the selected book’s revision using Supabase Realtime. It reads the list through existing access rules, reconciles rows by ID, and preserves scroll, focus and typed text. Reconnect and visibility changes refresh the list. A visible disconnected list checks every 30 seconds.
- **My profile** opens from the header. **Cooking preferences** and **My account** start collapsed. Open a cookbook’s **More** menu to make a PDF or download its published recipes. Owners can also download from **Settings → Cookbook files**.
- Dish photos have 1600 px display and 400 px card limits. Covers have a 4:3 crop and a 480 px card limit. Avatars use at most 512 px. Canvas encoding produces WebP where available with a JPEG or PNG fallback. Original scans and documents keep their original bytes and access rules. Existing uploads remain readable without a backfill.
- Run `node scripts/recipe-photos.mjs` with Playwright Chromium installed to rebuild bundled WebP pairs from the original JPEGs in `public/assets`. The original URLs remain valid.
- The install cache includes the shell and offline reader. PDF tools and fonts load on demand or when preparing a device copy. The build check guards the initial cache and stylesheet size. Keep feature-specific imports lazy.
