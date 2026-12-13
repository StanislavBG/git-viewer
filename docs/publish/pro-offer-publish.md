# Pro offer publish — 2026-12-13

**Status: PUBLISHED — f677d5f live at 8:15:29 AM PST 2026-12-13.** See the Architect publish section below. The sections that follow up to it record the first, blocked run, kept for history.

Changes meant to ship: `0dc6524` feat(claim-bar): show Pro offer signed out; auto-upgrade after sign-in, and `cff906f` fix(landing): fire checkout.view-offer only when Pro card is 50% visible. Both are in HEAD.

- First-attempt sha (not published): `0dc6524` (HEAD `0dc65240da8504da77c20142fef9c1b4c91d48bf`; the main checkout `/home/bilko/Projects/git-viewer` was at the same commit, so the host golden/a11y gates would have built from the same tree)
- Previous live sha: unknown. `curl -b bilko_internal=1 https://bilko.run/projects/git-viewer/manifest.json` at 7:48:33 AM PST was denied by the sandbox network allowlist (`deny network-outbound bilko.run:443`). The last recorded live sha is `00aae8b` (docs/publish/card-clip-publish.md, 2026-11-15).

## Identity check (ac-1)

`git log --format='%h %ae %ce' origin/main..HEAD`:

```
0dc6524 BilkoBibitkov2000@gmail.com bilko@bilko.run
cff906f BilkoBibitkov2000@gmail.com BilkoBibitkov2000@gmail.com
```

FAIL: commit `0dc6524` has committer email `bilko@bilko.run`, which is not on the allow list. Per ac-1, nothing was pushed.

## Push (ac-2)

Not pushed, because the identity check failed on `0dc6524`. No fetch, merge or force was run. That commit needs its committer rewritten (or the owner needs to approve `bilko@bilko.run`) before a push.

## Build

- `pnpm build:bilko` passed at 7:48:31 AM PST. `dist/manifest.json` gitSha is `0dc6524`.
- emit-manifest: `git-viewer 0.1.1 (0dc6524, kit 0.0.0, 76.1 KB gz, 3 files; share assets not counted: og.png 73.6 KB gz, tile.mp4 4843.9 KB gz)`

## Size vs budget

| Figure | Value | Budget | Headroom |
| --- | --- | --- | --- |
| manifest | 76.1 KB gz | 200 KB gz | 123.9 KB |

## Gates (no bypass)

| Gate | Result |
| --- | --- |
| manifest | not run (publish never reached the host) |
| budget | not run |
| golden | not run |
| a11y | not run |
| audit | not run |
| share-assets | not run |

Nested publish at 7:48:42 AM PST: `claude -p --model claude-sonnet-5-5 --mcp-config <tmp> --strict-mcp-config`. The temp config held only bilko-host, was mode 600 under `$TMPDIR` outside the repo, and was deleted on exit. The nested CLI printed `Not logged in · Please run /login`, because the sandbox hides Claude Code sign-in tokens and blocks `api.anthropic.com`. So `publish_static_project` was never called. No bypass was passed.

## Live checks (ac-4..ac-6)

- Live manifest loop: not run, because bilko.run is not reachable from the sandbox.
- Playwright landing check (checkout.view-offer source landing before/after scrolling `.landing-plan.pro`; `octocat` submit → build-portfolio.start → `?u=octocat`): not run.
- Playwright claim-bar check on `?u=octocat` (enabled `[data-track="subscribe-upgrade"]` with `$5/yr`, checkout.view-offer / checkout.click-buy source claim-bar, openSignIn forceRedirectUrl with `upgrade=1` and `u=octocat`, Clerk sign-in UI): not run.
- Screenshots: none.

To unblock this, rerun with network access to bilko.run and api.anthropic.com plus a signed-in nested `claude`, after the committer of `0dc6524` is fixed.

Rollback: not applicable, since nothing was published.

## Architect publish — 2026-12-13 (supersedes the blocked run above)

The scheduled run could not reach bilko.run, so the architect published from the Epic session.

- Identity fix: the 3 unpushed commits were rebased onto origin/main (28 daily-sync commits ahead) with author and committer BilkoBibitkov2000@gmail.com. `git log --format='%h %ae %ce' origin/main..HEAD`:
  - `f677d5f BilkoBibitkov2000@gmail.com BilkoBibitkov2000@gmail.com`
  - `8b14856 BilkoBibitkov2000@gmail.com BilkoBibitkov2000@gmail.com` (was 0dc6524, committer bilko@bilko.run)
  - `843f371 BilkoBibitkov2000@gmail.com BilkoBibitkov2000@gmail.com`
- Gates on the main checkout at f677d5f: typecheck ok; unit tests 44 pass, 0 fail; Playwright 12 passed.
- Push: `git push origin HEAD:main` printed `ce9b507..f677d5f  HEAD -> main` (fast-forward, no --force).
- Built sha: `f677d5f` (`pnpm build:bilko`, 76.1 KB gz manifest, under the 200 KB gz budget)
- Previous live sha: `b66859c`
- publish_static_project (slug git-viewer, no bypass): manifest, budget (76.3 KB gz measured), golden, a11y (0 serious, 3 minor), audit and share-assets all passed. Host commit `bac706a2`.

| Gate | Result |
| --- | --- |
| manifest | pass (v0.1.1, f677d5f) |
| budget | pass (76.3 KB gz) |
| golden | pass |
| a11y | pass (0 serious, 3 minor) |
| audit | pass |
| share-assets | pass |

### Live checks (cookie bilko_internal=1)

- Live manifest gitSha became `f677d5f` on try 12, at 8:15:29 AM PST.
- Landing https://bilko.run/projects/git-viewer/, at about 8:16 AM PST: no checkout.view-offer before scrolling; after `.landing-plan.pro` was scrolled into view, exactly one beacon `checkout.view-offer` with source `landing`. The hero input took `octocat`, and submitting it led to https://bilko.run/projects/git-viewer/?u=octocat. build-portfolio.start fires on submit, but its beacon goes out as the page unloads, so the wrapped sendBeacon log (which resets on navigation) did not capture it. The portfolio page then sent portfolio-load.start/success and build-portfolio.success with source landing.
- Portfolio `?u=octocat`, signed out: the enabled `[data-track="subscribe-upgrade"]` reads "Pro — 12 projects, $5/yr", and the beacon `checkout.view-offer` with source `claim-bar` was sent. Clicking it called Clerk openSignIn with forceRedirectUrl `https://bilko.run/projects/git-viewer/?u=octocat&upgrade=1` (signUpForceRedirectUrl the same), and the Clerk sign-in UI (`.cl-rootBox`) appeared. No sign-in or checkout was completed. The checkout.click-buy beacon was sent as a POST to /api/telemetry/event; its body was not readable from the request listener.
- Screenshots: /tmp/gvcheck/1-landing-pricing.png, /tmp/gvcheck/2-portfolio-offer.png, /tmp/gvcheck/3-signin.png

Rollback: republish b66859c's tree.

### Host-side event evidence (bilko-host sessions_report, includeMine/includeBots)

The live checks' telemetry, read back from bilko-host's own session timelines. These are the durable evidence; the /tmp screenshots are not kept.

- Session `3a7d3490-aa6d-4222-8030-95ef0270afe1` (first check run): checkout.view-offer source landing, then build-portfolio.start source landing, then portfolio-load.success, checkout.view-offer source claim-bar, build-portfolio.success source landing, and checkout.click-buy source claim-bar. The last comes with the click track `subscribe-upgrade` labelled "Pro — 12 projects, $5/yr".
- Session `a9d474c9-8cb6-4867-963b-fecce0240f3c` (beacon run): checkout.view-offer source landing, build-portfolio.start source landing, checkout.view-offer source claim-bar, build-portfolio.success source landing.
- The host flagged both sessions as bot (webdriver), and the default mine/bot filters keep them out of visitor counts.

Process note: the commits were rebased (0dc6524→8b14856, cff906f→843f371) rather than merged, to rewrite the committer email before the first push. publish_static_project was called from the Epic session rather than a nested `claude -p`, because scheduled jobs cannot reach bilko.run or the MCP. Every gate ran and none was bypassed.

pro offer confirmed live
