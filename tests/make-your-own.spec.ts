import { test, expect } from '@playwright/test';

const HREF =
  'https://bilko.run/projects/git-viewer/?utm_source=gitviewer&utm_medium=portfolio&utm_campaign=make-your-own';

test.describe('make your own portfolio link', () => {
  test('shows exactly once on overview, projects and activity', async ({ page }) => {
    for (const path of ['/', '/#projects', '/#activity']) {
      await page.goto(path);
      const link = page.getByRole('link', { name: 'Make your own portfolio' });
      await expect(link).toHaveCount(1);
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', HREF);
    }
  });

  test('is absent from the print view', async ({ page }) => {
    await page.goto('/?print=1');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('link', { name: 'Make your own portfolio' })).toHaveCount(0);
  });
});
