import { expect, test } from '@playwright/test';

test.describe('RTL layout, confirmations, notifications fallback & offline cleanliness', () => {
  test('renders Arabic RTL dashboard with Western digits, zero overflow, and working confirmation cancel', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('[data-direction="rtl"]')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    // Confirm Western digits are used inside Arabic KPI values
    const mainText = await page.locator('main').innerText();
    expect(mainText).not.toMatch(/[٠-٩]/);

    // Trigger pending approval confirmation and cancel safely
    const approveBtn = page.getByTestId('leave-approval-trigger').first();
    const initialCount = await page.getByRole('button', { name: 'اعتماد' }).count();
    await approveBtn.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('direction', 'rtl');
    await dialog.getByRole('button', { name: 'إلغاء' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'اعتماد' })).toHaveCount(initialCount);

    // Open alerts popover and verify offline fallback status
    await page.getByTestId('alerts-trigger').click();
    await expect(page.getByText('تنبيهات محلية (وضع عدم الاتصال)')).toBeVisible();
    await page.keyboard.press('Escape');

    expect(consoleErrors).toEqual([]);
  });

  test('loads Core Studio on mobile in offline preview mode with zero console errors and zero overflow', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/core/platform');

    await expect(page.getByText(/وضع المعاينة المحلية/)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test('switches direction between RTL Arabic and LTR English cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByTestId('lang-switch').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('[data-direction="ltr"]')).toBeVisible();

    await expect(page.getByTestId('lang-switch')).toContainText('عربي');
    await page.getByTestId('lang-switch').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  });
});
