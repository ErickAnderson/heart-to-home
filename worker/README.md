# Recipe reader for photos, PDFs and copied text

Deploy [image-import.js](image-import.js) manually in Tara’s Cloudflare dashboard. Keep this copy in sync with the deployed version. GitHub Pages publishes only the app.

## Test deployment

1. In **Workers & Pages → heart-to-home-import → Settings → Variables and Secrets**, keep `GEMINI_API_KEY` as the existing **Secret**. Leave `GEMINI_MODEL` unchanged. Confirm the Google project is still free-only, with billing and automatic upgrades off.
2. Add `SUPABASE_URL` as Text with value `https://scnohaeotjkepgenthdr.supabase.co`. Add `SUPABASE_PUBLISHABLE_KEY` using the public publishable key for this project under Supabase **Settings → API Keys**. In this checkout it is `VITE_SUPABASE_PUBLISHABLE_KEY` in `app/.env.hosted`. Never use a service-role key.
3. Set `IMAGE_IMPORT_TESTERS` to the comma-separated Supabase **Authentication → Users** UUIDs of approved test accounts. Start with Erick’s test account. Missing or empty means nobody can send recipes to Google. Only a verified signed-in tester can proceed.
4. In **Edit code**, replace the entire entry file with `image-import.js` and deploy. On macOS, from the repository root, `pbcopy < worker/image-import.js` copies the full source. Keep only the GitHub Pages origin.
5. Before any import test, send a POST without credentials using the approved origin. Expect **401** and “Please sign in to import a recipe.” The same applies to an invalid token. Verify the browser preflight allows Authorization. Deploy the frontend separately after checking the Worker.

The Worker verifies sessions with [Supabase Auth](https://supabase.com/docs/reference/javascript/auth-getuser) before reading the upload. It sends only the prompt and one photo, PDF or copied recipe to Google. The app saves the result and original through existing uploader-only draft and attachment rules. Only website import uses the separate URL service. Submit exactly one multipart field, either `image` for the original file or `text` for copied text (up to 50,000 characters). The app asks permission before either request.

## Limits and privacy

- Review request counts in Workers Analytics and usage in AI Studio. The upload limit is 10 MB. Timeouts are 8 seconds for Auth, 45 seconds for generation and 60 seconds in the app. The fallback burst guard allows four reads per tester per minute per Worker instance. Instances can restart or run concurrently. An optional [rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) named `IMAGE_LIMITER` can replace it. Neither is a billing cap. Keep billing off.
- [Google’s unpaid terms](https://ai.google.dev/gemini-api/terms) allow product improvement and human review. Exclude personal, sensitive and confidential material. [Abuse monitoring](https://ai.google.dev/gemini-api/docs/usage-policies) describes 55-day retention. Check the original’s visible author credit before testing. Real user rollout requires separate approval, suitable paid processing and a reviewed budget. Never enable it automatically.
- No image, transcript, token or upstream error body is logged by this code. Check Cloudflare observability settings and avoid request payload logging. [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) documents up to seven days of log retention.
- Local previews use the existing reader because localhost is outside the origin list. To test the simulated response and consent flow without sending any content externally, see [the import tests](../app/e2e-import/README.md). Final acceptance requires real hosted photo, PDF and copied-text imports with a screenshot, field comparison and Erick’s independent retest.

### Check sign-in without sending a photo

```sh
curl -i -X POST -H 'Origin: https://erickanderson.github.io' https://heart-to-home-import.tarajeanmc.workers.dev/
```

A 401 checks the missing-token path only. Also verify rejection of an invalid token and a successful signed-in tester request before rollout. The extracted transcript and fields come from the same reading. A consistency check can flag disagreements, but a person must compare the result with the original image.
