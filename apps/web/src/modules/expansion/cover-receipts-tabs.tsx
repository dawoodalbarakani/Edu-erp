'use client';

import * as React from 'react';
import { CalendarClock, UserPlus } from 'lucide-react';
import {
  rankSubstituteCandidates,
  type ExpansionCoverSlot,
  type SubstituteCandidateInput,
} from '@manara/domain';
import { Button, Dialog, DialogContent, StatusText } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export { ReadReceiptsTab, type ReadReceiptsTabProps } from './read-receipts-panel';

interface TeacherCoverTabProps {
  language: 'ar' | 'en';
  coverSlots: ExpansionCoverSlot[];
  teachers: SubstituteCandidateInput[];
  onAssignCover: (slotId: string, teacher: { id: string; nameEn: string; nameAr: string }) => void;
}

export function TeacherCoverTab({ language, coverSlots, teachers, onAssignCover }: TeacherCoverTabProps) {
  const isAr = language === 'ar';
  const [activeSlot, setActiveSlot] = React.useState<ExpansionCoverSlot | null>(null);
  const [filter, setFilter] = React.useState<'all' | 'open' | 'assigned'>('all');

  const filtered = coverSlots.filter((s) => filter === 'all' || s.status === filter);
  const openCount = coverSlots.filter((s) => s.status === 'open').length;

  const rankedCandidates = React.useMemo(() => {
    if (!activeSlot) return [];
    return rankSubstituteCandidates({
      candidates: teachers,
      absentTeacherId: activeSlot.absentTeacherId,
      branchId: activeSlot.branchId,
      subject: activeSlot.subjectEn,
      dayOfWeek: activeSlot.dayOfWeek,
      period: activeSlot.period,
    });
  }, [activeSlot, teachers]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" />
            {isAr ? 'جدول تغطية الحصص والبدلاء' : 'Timetable Cover & Substitute Assignments'}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {isAr ? `${openCount} حصص بانتظار تعيين بديل` : `${openCount} open periods awaiting substitute`}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1" role="group" aria-label={isAr ? 'تصفية' : 'Filter'}>
          {(['all', 'open', 'assigned'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                filter === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {key === 'all'
                ? isAr ? 'الكل' : 'All'
                : key === 'open'
                  ? isAr ? 'مفتوحة' : 'Open'
                  : isAr ? 'تم التغطية' : 'Assigned'}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[680px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحصة / الوقت' : 'Period / Time'}</th>
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الشعبة والمادة' : 'Section & Subject'}</th>
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المعلم الغائب' : 'Absent Teacher'}</th>
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المعلم البديل' : 'Substitute'}</th>
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
              <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((slot) => (
              <tr key={slot.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-foreground">
                  {slot.dayOfWeek} · P{slot.period} · {slot.startTime}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-foreground">{isAr ? slot.subjectAr : slot.subjectEn}</p>
                  <p className="text-xs text-muted-foreground">{slot.sectionLabel}</p>
                </td>
                <td className="px-4 py-3 text-foreground">{isAr ? slot.absentTeacherAr : slot.absentTeacherEn}</td>
                <td className="px-4 py-3 text-foreground">
                  {slot.substituteTeacherId
                    ? isAr ? slot.substituteTeacherAr : slot.substituteTeacherEn
                    : <span className="text-xs text-muted-foreground">{isAr ? 'غير معيّن' : 'Unassigned'}</span>}
                </td>
                <td className="px-4 py-3">
                  <StatusText
                    tone={slot.status === 'assigned' ? 'success' : 'warning'}
                    label={
                      slot.status === 'assigned'
                        ? isAr ? 'مغطّاة' : 'Assigned'
                        : isAr ? 'مفتوحة' : 'Open'
                    }
                  />
                </td>
                <td className="px-4 py-3 text-end">
                  <Button
                    size="sm"
                    variant={slot.status === 'open' ? 'default' : 'outline'}
                    onClick={() => setActiveSlot(slot)}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{slot.status === 'open' ? (isAr ? 'تعيين بديل' : 'Assign Substitute') : (isAr ? 'تغيير' : 'Reassign')}</span>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={Boolean(activeSlot)} onOpenChange={(open) => { if (!open) setActiveSlot(null); }}>
        <DialogContent
          className="max-w-lg"
          title={isAr ? 'المرشحون المتاحون دون تعارض' : 'Conflict-Free Substitute Candidates'}
          description={
            activeSlot
              ? `${activeSlot.sectionLabel} · ${isAr ? activeSlot.subjectAr : activeSlot.subjectEn} · ${activeSlot.dayOfWeek} P${activeSlot.period} (${activeSlot.startTime})`
              : undefined
          }
        >
          {activeSlot ? (
            <div className="space-y-4">
              {rankedCandidates.length === 0 ? (
                <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
                  {isAr ? 'لا يوجد معلمون متاحون في هذه الحصة.' : 'No conflict-free teachers available for this period.'}
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {rankedCandidates.map((cand) => (
                    <li key={cand.teacherId} className="flex items-center justify-between gap-3 p-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {isAr ? cand.nameAr : cand.nameEn}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {isAr ? cand.reasonAr : cand.reasonEn}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          onAssignCover(activeSlot.id, { id: cand.teacherId, nameEn: cand.nameEn, nameAr: cand.nameAr });
                          setActiveSlot(null);
                        }}
                      >
                        <span>{isAr ? 'اعتماد' : 'Assign'}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
