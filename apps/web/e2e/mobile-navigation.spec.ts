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

  test('keeps header controls inside 390px viewport with >=38px touch targets and accessible labels', async ({ page }) => {
    await page.goto('/');

    const metrics = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const headerControls = Array.from(document.querySelectorAll('header button, header select'))
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            tag: el.tagName.toLowerCase(),
            width: rect.width,
            height: rect.height,
            left: rect.left,
            right: rect.right,
          };
        })
        .filter((item) => item.width > 0 && item.height > 0);

      const unnamedButtons = Array.from(document.querySelectorAll('button'))
        .filter((btn) => {
          const rect = btn.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const label = (btn.innerText || btn.getAttribute('aria-label') || '').trim();
          return label.length === 0;
        })
        .map((btn) => btn.outerHTML.slice(0, 80));

      return { overflow, headerControls, unnamedButtons };
    });

    expect(metrics.overflow).toBe(false);
    expect(metrics.unnamedButtons).toEqual([]);
    expect(metrics.headerControls.length).toBeGreaterThan(0);
    for (const control of metrics.headerControls) {
      expect(control.left).toBeGreaterThanOrEqual(0);
      expect(control.right).toBeLessThanOrEqual(390);
      expect(control.height).toBeGreaterThanOrEqual(38);
    }
  });
});
