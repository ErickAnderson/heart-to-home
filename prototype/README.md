# Heart to Home HTML prototype

Open `index.html` in a modern browser. No installation, build or backend is required. All styling and photographs are stored locally; optional Google Fonts fall back to system fonts when offline.

## Screens

- `index.html`: shared cookbook, recipe search and category/favourite filters.
- `recipe.html`: recipe story, ingredients, servings, favourites, printing and adding groceries. Two extra sample recipes are available through the cookbook cards.
- `add.html`: link/photo/manual entry, local image preview and a draft form.
- `groceries.html`: ingredient list, purchased checkboxes, progress and manual items.
- `people.html`: sample contributors and preview invitation dialog.

## Design direction

DaisyUI Retro base, customised for a friendship cookbook:

| Token | Value | Purpose |
| --- | --- | --- |
| Paper | #FFFDF7 | Page surface |
| Ink | #302D2A | Main text |
| Plum | #66334D | Actions and navigation |
| Butter | #EDCF76 | Cookbook notes and accents |
| Sage | #5B7054 | Supporting accent |
| Linen | #E5DFD4 | Separators |

Fraunces headings give the pages a cookbook character; DM Sans keeps forms and shopping lists readable. Layouts prioritise a single reading column on phones, bottom navigation and generous touch targets. Wider screens gain columns without becoming an administration dashboard.

The initial design direction was revised from generic warm-clay styling to plum and butter, with recipe photography and handwritten-card-inspired panels providing identity. Only the import aside tilts; functional controls stay aligned and quiet.

## Prototype boundaries

This is a set of HTML screens with shared CSS and plain JavaScript for demonstration. No production application framework has been selected.

- Sample people, stories and recipes are fictional demonstration content.
- Link import loads a sample draft; it does not fetch or extract a recipe.
- Photo selection previews a local image; no OCR or upload takes place.
- Invitation links use the reserved `.example` domain and do not invite anyone.
- Grocery state, favourites and the single draft use browser local storage when available. They do not sync between devices. File-URL storage behaviour varies by browser; storage failure does not block screen browsing.
- Saving a draft does not add it to the demonstration cookbook grid.
- No authentication, backend, database, service worker or installed-PWA behaviour is implemented.
- Individual recipe print styles are included; print preview remains to be visually checked.

For consistent local-storage behaviour, optionally serve this directory with a local static server. Use a host reachable by the phone if reviewing on a separate device; the phone's localhost is not the computer's localhost.

## Verification

Passed: JavaScript syntax check, HTML link/asset existence checks, viewport metadata checks and page generation.

Not completed: browser visual inspection and interactive end-to-end checks, because the computer-use browser host was unavailable. Review on actual iPhone/Android browsers before approving the design, particularly safe areas, keyboard overlap, checkboxes, drawers/dialogs and long recipe text.

## Files and assets

- `styles.css`: custom design tokens and mobile/desktop/print layouts.
- `app.js`: browser-only demo behaviour.
- `assets/daisyui.css`, `assets/themes.css`: daisyUI 5.5.14 distributed CSS, downloaded from jsDelivr. daisyUI is MIT licensed: https://github.com/saadeghi/daisyui
- Recipe photographs: downloaded from Unsplash image URLs `photo-1473093295043-cdd812d0e601`, `photo-1525351484163-7529414344d8`, and `photo-1528207776546-365bb710ee93`. Demonstration imagery, not photographs of these sample recipes. Reconfirm credits and intended-use terms before public release.
- `build_pages.py`: optional authoring helper that regenerates the HTML pages; Python is not needed to view them. Edit the helper before regeneration if changing page markup.

## Published prototype

Published on 9 December 2026 using Sites:

https://heart-to-home-prototype.workspace-595551.chatgpt.site

Access: public, anyone with the link. Only static HTML, CSS, JavaScript and assets were published; specs, notes and this README are not in the public output. Demo state remains local to each visitor's browser.

Deployment source: `../prototype-site/`. Project ID: `appgprj_6b18b31eb1a081918a9648c1017eb137`. Version 1 deployment reported succeeded. Future edits to `prototype/` must be copied into `prototype-site/dist/` and republished; the local folders do not automatically sync.


## Prototype update

Members updated to Erick, Tara, Sandy and Haley. Added Christmas gingerbread cookies and Canadian poutine, plus Baking and Comfort food filters. New photo sources and licence information are linked from the public Photo credits page. JavaScript syntax, recipe records, member names and local asset/link checks passed. Browser visual QA remains unavailable in this session.
