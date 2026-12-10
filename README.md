# Heart to Home

A friendship cookbook, designed for phones and the web.

[Open the app](https://erickanderson.github.io/heart-to-home/)

The website currently uses local-review mode: each visitor’s recipes and settings stay in their own browser.

## Run the PWA locally

```sh
cd app
npm install
npm run dev
```

Open the local URL printed by Vite. See [the app guide](./app/README.md) for features, setup, tests and remaining scope.

The app currently runs without infrastructure in clearly labelled local review mode. Recipes, profiles, comments and groceries are saved in this browser. Shared database and email/Google sign-in integration are prepared for later setup and verification.

## Project folders

- [`app/`](./app/README.md): the mobile-first PWA MVP.
- [`prototype/`](./prototype/README.md): the original HTML design prototype, retained as a reference.

Private planning documents are kept locally in `_internal_notes/` and excluded from this repository. Generated builds, dependencies, local environment files and the old prototype publishing checkout are also excluded.
