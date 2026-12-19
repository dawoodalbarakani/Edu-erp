import { expect, test } from '@playwright/test';

test.describe('ERP mobile navigation', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens as an accessible dialog and restores keyboard focus on Escape', async ({ page }) => {
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /open navigation menu|فتح قائمة التنقل/i });
    const drawer = page.getByRole('dialog', { name: /navigation menu|قائمة التنقل/i });

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(drawer).toBeHidden();

    await trigger.click();

    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('button', { name: /close menu|إغلاق القائمة/i })).toBeFocused();

    await page.keyboard.press('Escape');

    await expect(drawer).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });

  test('navigates to Students and closes the mobile drawer', async ({ page }) => {
    await page.goto('/');

    const trigger = page.getByRole('button', { name: /open navigation menu|فتح قائمة التنقل/i });
    await trigger.click();

    const drawer = page.getByRole('dialog', { name: /navigation menu|قائمة التنقل/i });
    await drawer.getByRole('button', { name: /students|الطلاب/i }).click();

    await expect(page).toHaveURL(/\/sis\/students$/);
    await expect(drawer).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
