import { expect, test } from '@playwright/test';

async function mockOfflineApi(page: import('@playwright/test').Page) {
  // Register the fallback first; the more specific insights fixture takes precedence.
  await page.route('**/api/**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: [], items: [], total: 0 }),
  }));
  await page.route('**/api/v1/ai/school-insights', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      data: {
        generatedAt: '2026-01-01T00:00:00.000Z',
        periodDays: 30,
        metrics: { activeStudents: 0, attendanceRecords: 0, attendanceRate: null, outstandingAmount: 0, overdueInvoices: 0, currency: 'SAR' },
        insights: [],
        engine: 'rules-fallback',
        disclaimer: 'Offline E2E fixture.',
      },
    }),
  }));
}

test.describe('RTL layout, confirmations, notifications fallback & offline cleanliness', () => {
  test('renders Arabic RTL dashboard with Western digits, zero overflow, and working confirmation cancel', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    // Use a typed AI response so the dashboard can render in offline preview mode.
    await mockOfflineApi(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    // The document-level dir/lang attributes are the app-wide RTL contract.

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

  test('supports Ctrl+K command palette focus restore and DataTable search/clear/reset/pagination ergonomics', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    // Use a typed AI response so the dashboard can render in offline preview mode.
    await mockOfflineApi(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const langTrigger = page.locator('[data-testid="lang-switch"], [data-testid="auth-lang-switch"]').first();
    await expect(langTrigger).toBeVisible();
    await langTrigger.focus();
    await expect(langTrigger).toBeFocused();

    await page.keyboard.press('Control+k');
    const commandDialog = page.getByRole('dialog', { name: /بحث|Search/i });
    await expect(commandDialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(commandDialog).toBeHidden();
    await expect(langTrigger).toBeFocused();

    await page.goto('/sis/students');

    const rows = page.locator('tbody tr');
    const initialRowCount = await rows.count();
    expect(initialRowCount).toBeGreaterThan(0);

    const searchInput = page.locator('input[aria-label]').first();
    await expect(searchInput).toBeVisible();

    const firstRowName = await page.locator('tbody tr td').first().innerText();
    await searchInput.fill(firstRowName.trim());
    const clearBtn = page.getByRole('button', { name: 'مسح البحث' });
    await expect(clearBtn).toBeVisible();
    await clearBtn.click();
    await expect(rows).toHaveCount(initialRowCount);

    await searchInput.fill('zzz-no-match-999');
    const resetBtn = page.getByRole('button', { name: 'إعادة ضبط البحث' });
    await expect(resetBtn).toBeVisible();
    await resetBtn.click();
    await expect(rows).toHaveCount(initialRowCount);

    const prevPageBtn = page.getByRole('button', { name: 'الصفحة السابقة' });
    const nextPageBtn = page.getByRole('button', { name: 'الصفحة التالية' });
    if ((await nextPageBtn.count()) > 0) {
      await expect(prevPageBtn).toBeDisabled();
      await expect(page.getByText(/صفحة 1 من/)).toBeVisible();
    }

    const unnamedButtons = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .filter((btn) => {
          const rect = btn.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const label = (btn.innerText || btn.getAttribute('aria-label') || '').trim();
          return label.length === 0;
        })
        .map((btn) => btn.outerHTML.slice(0, 80))
    );
    expect(unnamedButtons).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
