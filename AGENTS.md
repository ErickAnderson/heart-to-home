# Heart to Home project instructions

- Use `git gh ...` for GitHub CLI operations in this checkout. It is pinned to ErickAnderson. Do not run a global `gh auth switch` for this project. Normal Git operations already use personal credentials.
- Never write authentication tokens or service-role keys into source or committed configuration.
- Private specs, brainstorms and review records belong in the ignored `_internal_notes/` folder.
- Real app code is in `app/`. The `prototype/` and `prototype-site/` folders are separate historical design/deployment artifacts.
- Family cookbooks stay private. Anonymous readers may view only published recipes with an active shared link. Import drafts are visible only to their authenticated uploader.
- A recipe author may edit/delete their recipe; a cookbook owner is the admin and may delete published member recipes but cannot edit them. Enforce this in database rules as well as UI.
- Run `npm test`, `npm run test:e2e`, `npm run build`, and `node tests/check-build.mjs` from `app/` for relevant application changes. See README for optional real-backend tests.
