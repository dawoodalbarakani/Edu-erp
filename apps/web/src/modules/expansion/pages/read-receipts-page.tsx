'use client';

import * as React from 'react';
import { PageHeader } from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { ReadReceiptsTab } from '../read-receipts-panel';
import { useExpansion } from '../use-expansion-store';

export function ReadReceiptsPage() {
  const { language } = useErp();
  const isAr = language === 'ar';
  const {
    state,
    handleMarkRead,
    handleRemindUnread,
    handleRemindSingle,
    handleScheduleReminder,
    handleCreateAnnouncement,
  } = useExpansion();

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? 'إيصالات القراءة' : 'Read Receipts'}
        subtitle={
          isAr
            ? 'تتبع استلام الإعلانات وإقرار أولياء الأمور والمعلمين وجدولة التذكيرات التلقائية.'
            : 'Track announcement delivery, parent and staff acknowledgements, and scheduled follow-up reminders.'
        }
      />

      <ReadReceiptsTab
        language={language}
        announcements={state.announcements}
        onMarkRead={handleMarkRead}
        onRemindUnread={handleRemindUnread}
        onRemindSingle={handleRemindSingle}
        onScheduleReminder={handleScheduleReminder}
        onCreateAnnouncement={handleCreateAnnouncement}
      />
    </div>
  );
}
