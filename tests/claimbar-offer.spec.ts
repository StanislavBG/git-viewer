import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const CLERK_STUB = `
window.Clerk = {
  load: async () => {},
  addListener() {},
  openSignIn(p) { (window.__signIns ||= []).push(p ?? null); },
  signOut: async () => {},
  user: window.__clerkSignedIn
    ? { primaryEmailAddress: { emailAddress: 'octo@example.com' }, externalAccounts: [{ provider: 'oauth_github', username: 'octocat' }] }
    : null,
  session: window.__clerkSignedIn ? { getToken: async () => 'tok' } : null,
};
`;

type Ev = { name: string; props: Record<string, unknown> };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __gvTelemetry: Ev[] }).__gvTelemetry = [];
  });
});

function countEvents(page: Page, name: string, key: string, value: string): Promise<number> {
  return page.evaluate(
    ([n, k, v]) =>
      ((window as unknown as { __gvTelemetry?: Ev[] }).__gvTelemetry ?? []).filter(
        (e) => e.name === n && e.props?.[k] === v,
      ).length,
    [name, key, value] as const,
  );
}

function countNamed(page: Page, name: string): Promise<number> {
  return page.evaluate(
    (n) => ((window as unknown as { __gvTelemetry?: Ev[] }).__gvTelemetry ?? []).filter((e) => e.name === n).length,
    name,
  );
}

async function setup(page: Page, opts: { signedIn: boolean; claimOk?: boolean }) {
  const data = {
    ...JSON.parse(readFileSync('public/data.json', 'utf8')),
    ...JSON.parse(readFileSync('public/data.sample.json', 'utf8')),
  };
  await page.addInitScript((signedIn) => {
    (window as unknown as { __clerkSignedIn: boolean }).__clerkSignedIn = signedIn;
  }, opts.signedIn);
  await page.route('**/clerk.browser.js', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: CLERK_STUB }),
  );
  await page.route('**/api/git-viewer/u/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ready', login: 'octocat', tier: 'free', lockedCount: 0, updatedAt: new Date().toISOString(), data }),
    }),
  );
  await page.route('**/api/git-viewer/claim', (route) =>
    opts.claimOk === false
      ? route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'not_owner' }) })
      : route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, login: 'octocat', tier: 'free', allowlist: [] }),
        }),
  );
  const origin = 'http://localhost:4173';
  await page.route('**/api/stripe/create-checkout-session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ url: `${origin}/?checkout=cancel&u=octocat` }),
    }),
  );
  const posts = { claim: 0, checkout: 0 };
  page.on('request', (req) => {
    if (req.method() !== 'POST') return;
    if (req.url().includes('/api/git-viewer/claim')) posts.claim++;
    if (req.url().includes('/api/stripe/create-checkout-session')) posts.checkout++;
  });
  return posts;
}

test('signed-out free tenant sees the Pro offer and is sent to sign-in with upgrade=1', async ({ page }) => {
  await setup(page, { signedIn: false });
  await page.goto('/?u=octocat');
  const btn = page.locator('[data-track="subscribe-upgrade"]');
  await expect(btn).toBeVisible();
  await expect(btn).toContainText('$5/yr');
  await expect(btn).toBeEnabled();
  await page.waitForTimeout(1000);
  await expect.poll(() => countEvents(page, 'checkout.view-offer', 'source', 'claim-bar')).toBe(1);
  await btn.click();
  await expect.poll(() => countEvents(page, 'checkout.click-buy', 'source', 'claim-bar')).toBe(1);
  await page.waitForTimeout(300);
  expect(await countEvents(page, 'checkout.view-offer', 'source', 'claim-bar')).toBe(1);
  expect(await countEvents(page, 'checkout.click-buy', 'source', 'claim-bar')).toBe(1);
  const signIns = await page.evaluate(() => (window as unknown as { __signIns?: { forceRedirectUrl?: string; signUpForceRedirectUrl?: string }[] }).__signIns ?? []);
  expect(signIns).toHaveLength(1);
  const url = new URL(signIns[0].forceRedirectUrl!);
  expect(url.searchParams.get('upgrade')).toBe('1');
  expect(url.searchParams.get('u')).toBe('octocat');
  expect(signIns[0].signUpForceRedirectUrl).toBe(signIns[0].forceRedirectUrl);
});

test('signed-in return with upgrade=1 claims then checks out exactly once', async ({ page }) => {
  const posts = await setup(page, { signedIn: true });
  await page.goto('/?u=octocat&upgrade=1');
  await page.waitForURL(/checkout=cancel/);
  await expect(page.locator('[data-track="subscribe-upgrade"]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(new URL(page.url()).searchParams.get('upgrade')).toBeNull();
  expect(posts).toEqual({ claim: 1, checkout: 1 });
});

test('failing claim makes no checkout request and shows the GitHub prompt', async ({ page }) => {
  const posts = await setup(page, { signedIn: true, claimOk: false });
  await page.goto('/?u=octocat&upgrade=1');
  await expect(page.locator('[data-track="claim-link-github"]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(new URL(page.url()).searchParams.get('upgrade')).toBeNull();
  expect(posts).toEqual({ claim: 1, checkout: 0 });
  await expect.poll(() => countEvents(page, 'checkout.fail', 'reason', 'claim-failed')).toBe(1);
  await page.waitForTimeout(300);
  expect(await countEvents(page, 'checkout.fail', 'reason', 'claim-failed')).toBe(1);
  expect(await countNamed(page, 'checkout.checkout-redirect')).toBe(0);
});
