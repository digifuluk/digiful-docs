# Digiful docs

Static client pages, served by GitHub Pages at `docs.digiful.io` and embedded in client portals.
No build step, no external libraries, relative paths only.

## Structure

```
css/digiful-dark.css      Shared design tokens and components (used by every page; do not fork)
images/logo/              Brand logos
reports/                  Client work reports
  index.html              Report list, grouped by quarter
  report.html             One report or quarter summary
  assets/css, assets/js   config.js, common.js (shared helpers), demo-data.js, md-render.js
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

Add `&debug=1` to the quarter form to see the structured data behind a selection summary.

## Making changes

- When a CSS or JS file changes, update the `?v=` value wherever it is linked, so browsers fetch the new copy.
- `qof/` uses `css/digiful-dark.css` and `reports/assets/js/common.js`, so upload them together when they change.
- Keep the `CNAME` file.
