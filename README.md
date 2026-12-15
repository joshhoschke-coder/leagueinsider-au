# League Insider AU website

The public website at https://leagueinsider.au, built from the League Insider AU dashboard.

- `app/` the dashboard's page files, copied unchanged from the dashboard
- `data/` the dashboard's data files (CSV) and `datasets.json`
- `shell/` this website's own files: `dash-shim.js` runs the dashboard's scripts on a plain page, `site.css` holds the design tokens
- `build.py` builds the site into `docs/`, which GitHub Pages serves

A scheduled task copies the dashboard's files and data here and runs `python3 build.py` whenever they change.
