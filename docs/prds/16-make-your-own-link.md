# 16 — "Make your own portfolio" link

## Goal
Give visitors of a shared portfolio a one-click path to build their own.

## What
A small, quiet centered link `Make your own portfolio` at the bottom of every portfolio page
(Overview, Projects, Activity, Writing, project detail), rendered in `Shell` after the tab body.
Mono 11px, `--ink-4`, same tab, `data-track="make-your-own"`. Not rendered in the print view.

Target (`MAKE_YOUR_OWN_HREF` in `src/data/landing.ts`, absolute so it works from GitHub Pages too):
`https://bilko.run/projects/git-viewer/?utm_source=gitviewer&utm_medium=portfolio&utm_campaign=make-your-own`

- `utm_source=gitviewer`, `utm_medium=portfolio`, `utm_campaign=make-your-own` — bilko.run records
  utm_* on landing sessions, so visits are attributable. No `u` param, so the target renders the landing page.

## Decision
Shown on every portfolio, Free and Pro: Pro keeps Bilko branding (PRD 10). Not hidden for the owner.

## Tests
`src/data/landing.test.ts` (exact href, params, landing mode); `tests/make-your-own.spec.ts`.
