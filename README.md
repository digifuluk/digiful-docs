# Digiful docs

Static client pages, served by GitHub Pages at `docs.digiful.io` and embedded in client portals.
No build step, no external libraries, relative paths only.

## Structure

```
assets/                   All styles and scripts, for every page. Page folders hold HTML only
  css/digiful-dark.css    Shared design tokens and components (used by every page; do not fork)
  css/                    report.css, bundles.css, qof.css, ext-info.css
  js/config.js            The one place for the Supabase address and publishable key
  js/common.js            Shared helpers (chips, dates, data calls, video embeds)
  js/                     savings.js, qof.js, md-render.js, ext-info.js, demo-data.js
  demo/                   Fictional media for the demo pages only. Never put client media in this repo
images/logo/              Brand logos
reports/                  Client work reports
  index.html              Report list, grouped by quarter
  report.html             One report or quarter summary
bundles/                  Client bundle savings (estimated)
  index.html              Summary: lifetime totals per plan, then one line per quarter
  detail.html             Plan type > year > quarter > plan tool tables, lifetime totals
qof/                      Quarter order form (quarter strategies)
  index.html
```

## Data and access

- Data comes from Supabase through read-only database functions called from the browser.
- Each client page needs its personal link: `?c=<client id>&k=<access key>`.
- Reports and the quarter form use separate access keys. A quarter form only shows while it is published and open.
- Treat a link like a password: anyone holding it can read that client's page.
- **Never commit** client names, client figures, access keys or secret keys. Only the Supabase *publishable* key belongs in `assets/js/config.js`.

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

- `bundles/` and `reports/index.html` share `assets/js/savings.js`, so change them together. Data comes from `get_bundle_savings` (reports access key).
- Clients see "Web & Marketing Monthly Plan" (set 1) and "Retainer Bundle" (set 2). Names and the "figures to follow" list are at the top of `assets/js/savings.js`.
- When a CSS or JS file changes, update the `?v=` value wherever it is linked, so browsers fetch the new copy.
- New styles and scripts go in `assets/css` or `assets/js`. Do not add `assets` folders inside page folders.
- `common.js`, `config.js` and `digiful-dark.css` are used by every page, so check `reports/`, `bundles/` and `qof/` after changing them.
- To use the "more information" buttons on another page, load `common.js`, then `assets/js/ext-info.js` and `assets/css/ext-info.css`.
- Videos from Loom, Berrycast, YouTube, Vimeo and Gumlet play inside the overlay. Other hosts get an "open in a new tab" link; add a host in `parseEmbeds` (`common.js`).
- Keep the `CNAME` file.
