# Local recipe-creation E2E matrix

Run from `app/`, with the dedicated Heart to Home local Supabase stack running. These tests refuse any API URL other than `http://127.0.0.1:54421`; they do not use the hosted project's database or SMTP.

```sh
npm run test:imports:prepare
# In a separate terminal, from app/:
supabase functions serve import-recipe --no-verify-jwt
# Then:
npm run test:e2e:imports
```

The fixture-preparation command needs Poppler (`pdftotext`, `pdftoppm`) and ImageMagick (`magick`). Original downloads and generated fixtures are stored in ignored `_internal_notes/import-e2e/fixtures/`, with source URLs and SHA-256 provenance. Existing downloads are reused; remove a cached file deliberately to refresh it. Website imports fetch the actual supported websites through the local Edge Function; they are not mocked.

## Thirty creation scenarios

Three distinct cases each cover manual entry, website URL, pasted text, Recipe JSON-LD, text PDF, PNG, JPG, scanned PDF, copying and exported-cookbook JSON. The tests create real local accounts and a private cookbook, check that another member cannot read import drafts, reload the review form, publish, verify the other member can then read the recipe, and reload the final recipe. Manual records and copies also verify persistence. Cookbook cases download an actual app export and import it again.

The three downloaded recipe documents are from Montana State University Extension, Alberta Health Services and USDA. First-page renders in PNG and JPG test screenshot-style input; image-only PDFs test the scanned-document fallback. These are not physical camera photos or handwriting tests. The publication cases cover Oh She Glows, Good Food and RecipeTin Eats. A separate browser test checks private draft creation and attribution for Oh She Glows, Love and Lemons, Just One Cookbook, Inspired Taste, Gimme Some Oven, King Arthur Baking and Skinnytaste. The local suite also exercises Simply Recipes, which was inaccessible to the hosted importer during testing. An ambiguous volume yield stays blank until the reviewer supplies a serving count. Full URLs and independently checked titles/counts/yields are in `sources.json`.

## Honest OCR coverage

Printed fractions can be misread by local OCR. The app requires the uploader to acknowledge checking image-derived ingredients, quantities and steps before publishing. Tests first verify extracted titles, ingredient/step counts and private draft state. They then exercise the editable review form using the quantities actually printed on the source card, acknowledge the check, publish, and verify every reviewed quantity and any corrected method text. OCR edits (including ambiguous method fractions) are saved separately in `*-review-corrections.json` artifacts. Passing this flow does **not** mean OCR is perfect or that human review is optional.

When a card prints a separate metric column, image imports prefer that explicit column to uncertain kitchen fractions and retain the printed kitchen reading in notes. No unseen measurements are guessed. The original extracted text remains available in the review form.

## Fifteen failure/recovery scenarios

Three cases each cover unsupported extensions, files over 10 MB, corrupt files, unsupported/unsafe links, and incomplete pasted recipes. Rejected files/links must not create recipes. Incomplete recipes must remain private until the uploader fills the missing fields and publishes.

## Artifacts and cleanup

Use `--output=../_internal_notes/import-e2e/final` to retain screenshots, traces, extracted drafts and review edits privately. `scenarios.jsonl` records each scenario's outcome. Test cookbooks and their contents are deleted in cleanup; only the test-created account UUIDs are removed from the local Auth database.

For a focused diagnostic run, `IMPORT_CASE=usda` selects one document/source; `--grep 'three png'` selects a method. Final acceptance always runs without these filters and with retries disabled.

## Printed recipe checks

Run `npm run test:e2e:imports -- --grep 'printed cards|headingless'` against the local stack. The private photo check runs only when the original is available locally. Its test exercises upload, mobile and desktop comparison, retry cancellation, draft changes, publication and private attachment access. Keep local test traces private.

The generated set includes 16 printed recipes and two non-recipes. The test compares case and whitespace normalized text independently of the field checks. A complete field match requires the title, ingredient name, numeric amount, unit, notes and instruction to match the supplied expectations. The nine public scans in the creation matrix also exercise corrections. Their pre-review output and correction lists are saved separately so a successful publication does not count as perfect recognition.

The browser reads English print locally. It preserves line order for simple cards and uses word positions for columns and mixed fractions. A second reading checks ambiguous oven symbols. Poor contrast can trigger another local pass. The original can be checked even if the engine misreads a value. Handwriting and unusual layouts can still require manual correction. HEIC requires a browser that can open it, otherwise save as JPG first.

## Photo, PDF and copied-text review with a simulated service

Keep the original under `_internal_notes/feedback-30/example recipe - sugar cookies.jpeg` at the repository root. From `app/` with the local stack running, run the following command separately from the normal import suite.

```sh
VITE_IMAGE_IMPORT_ORIGIN=http://127.0.0.1:5175 npm run test:e2e:imports -- --grep 'headingless family|document consent' --trace off --output ../_internal_notes/vision-review/simulated
```

These targeted tests install request interceptors, check consent and recovery, validate the token with local Auth and supply fixed transcripts. Run `npm run test:e2e:imports -- --grep 'editor saves'` separately to verify destination changes, attachment sharing and thumbnails. It checks the private draft, original, warnings, mobile layout, editing and explicit publication. Never export the override to other tests. The simulated screenshot demonstrates mapping only. Neither this nor the local browser reader measures hosted extraction accuracy. See [Worker setup](../../worker/README.md) before any live test.
