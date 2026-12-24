import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, DialogContent, DirectionProvider, Drawer } from '@/components/ui/primitives';
import { SlideOverDrawer } from '@manara/ui';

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

  it('defaults close controls to Arabic inside an RTL DirectionProvider for DialogContent, Drawer, and SlideOverDrawer', () => {
    const { rerender } = render(
      <DirectionProvider dir="rtl">
        <Dialog open onOpenChange={() => undefined}>
          <DialogContent title="نافذة اختبار" bodyClassName="p-0">
            <p>محتوى</p>
          </DialogContent>
        </Dialog>
      </DirectionProvider>
    );
    expect(screen.getByRole('button', { name: 'إغلاق' })).toBeInTheDocument();

    rerender(
      <DirectionProvider dir="rtl">
        <Drawer open onOpenChange={() => undefined} title="لوحة اختبار">
          <p>محتوى</p>
        </Drawer>
      </DirectionProvider>
    );
    expect(screen.getByRole('button', { name: 'إغلاق' })).toBeInTheDocument();

    rerender(
      <DirectionProvider dir="rtl">
        <SlideOverDrawer open onOpenChange={() => undefined} title="درج اختبار">
          <p>محتوى</p>
        </SlideOverDrawer>
      </DirectionProvider>
    );
    expect(screen.getByRole('button', { name: 'إغلاق' })).toBeInTheDocument();
  });
});
