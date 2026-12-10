# Heart to Home

A friendship cookbook, designed for phones and the web.

[Open the app](https://erickanderson.github.io/heart-to-home/)

The website uses Supabase email/password accounts with private family cookbooks, shared recipes and comments. During this test phase, signup works without confirmation emails; invitations are shared as copied links. Google sign-in and email recovery are not enabled.

## Run the PWA locally

```sh
cd app
npm install
npm run dev
```

Open the local URL printed by Vite. See [the app guide](./app/README.md) for features, setup, tests and remaining scope.

Local development without backend environment variables still runs in clearly labelled device-only review mode. The deployed website uses the hosted backend. See the app guide for local, hosted and account-test configuration.

## Project folders

- [`app/`](./app/README.md): the mobile-first PWA MVP.
- [`prototype/`](./prototype/README.md): the original HTML design prototype, retained as a reference.

Private planning documents are kept locally in `_internal_notes/` and excluded from this repository. Generated builds, dependencies, local environment files and the old prototype publishing checkout are also excluded.
