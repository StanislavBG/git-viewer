import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const HREF =
  'https://bilko.run/projects/git-viewer/?utm_source=gitviewer&utm_medium=portfolio&utm_campaign=make-your-own';
const NAME = 'Make your own portfolio';

async function expectOneLink(page: Page) {
  const link = page.getByRole('link', { name: NAME });
  await expect(link).toHaveCount(1);
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', HREF);
}

const highlights = (page: Page) => page.getByRole('heading', { level: 2, name: 'Highlights', exact: true });

const TABS: Array<{ path: string; present: (page: Page) => Promise<void>; absentOverview: boolean }> = [
  { path: '/', present: (page) => expect(highlights(page)).toBeVisible(), absentOverview: false },
  { path: '/#/projects', present: (page) => expect(page.locator('.proj-mag').first()).toBeVisible(), absentOverview: true },
  {
    path: '/#/activity',
    present: (page) => expect(page.getByRole('heading', { level: 2, name: 'Honors', exact: true })).toBeVisible(),
    absentOverview: true,
  },
  {
    path: '/#/writing',
    present: (page) => expect(page.getByRole('heading', { level: 2, name: 'Writing', exact: true })).toBeVisible(),
    absentOverview: true,
  },
];

test.describe('make your own portfolio link', () => {
  for (const { path, present, absentOverview } of TABS) {
    test(`shows exactly once on ${path}`, async ({ page }) => {
      await page.goto(path);
      await present(page);
      if (absentOverview) await expect(highlights(page)).toHaveCount(0);
      await expectOneLink(page);
    });
  }

  test('is absent from the owner print view', async ({ page }) => {
    await page.goto('/?print=1');
    await expect(page.locator('.print-shell')).toBeVisible();
    await expect(page.getByRole('link', { name: NAME })).toHaveCount(0);
  });

  test('shows exactly once on project detail', async ({ page }) => {
    await page.goto('/#/projects');
    await expect(page.getByRole('heading', { level: 2, name: 'Projects', exact: true })).toBeVisible();
    await page.locator('.proj-mag').first().click();
    await expect(page.locator('.shell.detail')).toBeVisible();
    await expectOneLink(page);
  });

  test('is absent from the print view', async ({ page }) => {
    // .print-attribution renders only for a hosted tenant, so serve one
    const data = JSON.parse(readFileSync('public/data.json', 'utf8'));
    await page.route('**/api/git-viewer/u/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ready',
          login: 'octocat',
          tier: 'free',
          lockedCount: 0,
          updatedAt: new Date().toISOString(),
          data,
        }),
      }),
    );
    await page.goto('/?u=octocat&print=1');
    await expect(page.locator('.print-shell')).toBeVisible();
    await expect(page.locator('.print-attribution')).toBeVisible();
    await expect(page.getByRole('link', { name: NAME })).toHaveCount(0);
  });
});
