# Digiful docs

Static client pages, served by GitHub Pages at `docs.digiful.io` and embedded in client portals.
No build step, no external libraries, relative paths only.

## Structure

```
css/digiful-dark.css      Shared design tokens and components (used by every page; do not fork)
assets/                   Shared components for any page
  js/ext-info.js          "More information" buttons and overlay (video, image, text)
  css/ext-info.css
  demo/                   Fictional media for the demo pages only. Never put client media in this repo
images/logo/              Brand logos
reports/                  Client work reports
  index.html              Report list, grouped by quarter
  report.html             One report or quarter summary
  assets/css, assets/js   config.js, common.js (shared helpers), demo-data.js, md-render.js
bundles/                  Client bundle savings (estimated)
  index.html              Summary: lifetime totals per plan, then one line per quarter
  detail.html             Plan type > year > quarter > plan tool tables, lifetime totals
  assets/css, assets/js   bundles.css, savings.js (shared with reports/index.html)
qof/                      Quarter order form (quarter strategies)
  index.html
  assets/css, assets/js   config.js, qof.js
```

## Data and access

- Data comes from Supabase through read-only database functions called from the browser.
- Each client page needs its personal link: `?c=<client id>&k=<access key>`.
- Reports and the quarter form use separate access keys. A quarter form only shows while it is published and open.
- Treat a link like a password: anyone holding it can read that client's page.
- **Never commit** client names, client figures, access keys or secret keys. Only the Supabase *publishable* key belongs in `config.js`.

## Try it without client data

| Page | Address |
|------|---------|
| Quarter form | `qof/index.html?src=local` |
| Quarter form with service picking | `qof/index.html?src=local&fixture=pick` |
| Quarter form with picking only | `qof/index.html?src=local&fixture=plain` |
| Quarter form with nothing open | `qof/index.html?src=local&fixture=closed` |

Add `&media=one` (a single quarter button) or `&media=none` (no buttons) to compare the "more information" layouts.

Add `&borrow=1` to preview credits borrowed by last quarter's revision work.

Add `&debug=1` to the quarter form to see the structured data behind an order summary.

## Making changes

- `bundles/` and `reports/index.html` share `bundles/assets/`, `reports/assets/js/common.js` and `config.js`, so upload them together when those change. Data comes from `get_bundle_savings` (reports access key).
- Clients see "Web & Marketing Monthly Plan" (set 1) and "Retainer Bundle" (set 2). Names and the "figures to follow" list are at the top of `bundles/assets/js/savings.js`.
- When a CSS or JS file changes, update the `?v=` value wherever it is linked, so browsers fetch the new copy.
- `qof/` and `reports/` use `css/digiful-dark.css`, `reports/assets/js/common.js` and `assets/`, so upload them together when they change.
- To use the "more information" buttons on another page, load `common.js`, then `assets/js/ext-info.js` and `assets/css/ext-info.css`.
- Videos from Loom, Berrycast, YouTube, Vimeo and Gumlet play inside the overlay. Other hosts get an "open in a new tab" link; add a host in `parseEmbeds` (`common.js`).
- Keep the `CNAME` file.
