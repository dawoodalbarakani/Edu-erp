'use client';

import * as React from 'react';
import { PageHeader } from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { TeacherCoverBoard } from '../teacher-cover-board';
import { useExpansion } from '../use-expansion-store';

export function TeacherCoverPage() {
  const { language } = useErp();
  const isAr = language === 'ar';
  const {
    state,
    coverServiceDate,
    setCoverServiceDate,
    dayOfWeek,
    availableCoverDates,
    handleAssignCover,
    handleAutoAssignAll,
    handleUnassignCover,
    handleCompleteCover,
    handleNotifySubstitute,
    handleNotifyAllAssigned,
    handleUpdateCoverNotes,
    handleReportAbsence,
  } = useExpansion();

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? 'تغطية الحصص' : 'Teacher Cover'}
        subtitle={
          isAr
            ? 'إدارة غياب المعلمين، التوزيع التلقائي للبدلاء دون تعارض، وملاحظات تسليم الدروس.'
            : 'Daily teacher absence tracking, conflict-free substitute auto-assignment, and lesson handover notes.'
        }
      />

      <TeacherCoverBoard
        language={language}
        serviceDate={coverServiceDate}
        dayOfWeek={dayOfWeek}
        availableDates={availableCoverDates}
        onChangeServiceDate={setCoverServiceDate}
        coverSlots={state.coverSlots}
        teachers={state.teachers}
        teacherSchedules={state.teacherSchedules}
        dailyAbsences={state.dailyAbsences}
        onAssignCover={handleAssignCover}
        onAutoAssignAll={handleAutoAssignAll}
        onUnassignCover={handleUnassignCover}
        onCompleteCover={handleCompleteCover}
        onNotifySubstitute={handleNotifySubstitute}
        onNotifyAllAssigned={handleNotifyAllAssigned}
        onUpdateCoverNotes={handleUpdateCoverNotes}
        onReportAbsence={handleReportAbsence}
      />
    </div>
  );
}
