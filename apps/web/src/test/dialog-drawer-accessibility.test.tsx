import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, DialogContent, Drawer } from '@/components/ui/primitives';

describe('Manara dialog and drawer accessibility', () => {
  it('exposes a localized close control and accessible title and description in dialogs', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent
          title="بيانات الطالب"
          description="تحديث معلومات الملف"
          closeLabel="إغلاق النافذة"
        >
          <p>محتوى النافذة</p>
        </DialogContent>
      </Dialog>
    );

    const dialog = screen.getByRole('dialog', { name: 'بيانات الطالب' });
    expect(dialog).toHaveAccessibleDescription('تحديث معلومات الملف');
    const closeButton = screen.getByRole('button', { name: 'إغلاق النافذة' });
    expect(closeButton).toHaveClass('h-11', 'w-11');
    await user.click(closeButton);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('supports a localized close control in drawers', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <Drawer
        open
        onOpenChange={onOpenChange}
        title="تفاصيل ولي الأمر"
        description="بيانات الاتصال"
        closeLabel="إغلاق التفاصيل"
      >
        <p>محتوى اللوحة</p>
      </Drawer>
    );

    const dialog = screen.getByRole('dialog', { name: 'تفاصيل ولي الأمر' });
    expect(dialog).toHaveAccessibleDescription('بيانات الاتصال');
    await user.click(screen.getByRole('button', { name: 'إغلاق التفاصيل' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
