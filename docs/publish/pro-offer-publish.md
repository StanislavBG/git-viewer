# Pro offer publish — 2026-12-13

**Status: NOT PUBLISHED.** The run could not reach the publish path or bilko.run from its sandbox.

Changes meant to ship: `0dc6524` feat(claim-bar): show Pro offer signed out; auto-upgrade after sign-in, and `cff906f` fix(landing): fire checkout.view-offer only when Pro card is 50% visible. Both are in HEAD.

- Built sha: `0dc6524` (HEAD `0dc65240da8504da77c20142fef9c1b4c91d48bf`; the main checkout `/home/bilko/Projects/git-viewer` was at the same commit, so the host golden/a11y gates would have built from the same tree)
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

pro offer NOT live (last live sha unknown; last recorded 00aae8b)
