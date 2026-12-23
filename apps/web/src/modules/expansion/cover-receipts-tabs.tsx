'use client';

import * as React from 'react';
import { Bell, CalendarClock, CheckCircle2, UserPlus } from 'lucide-react';
import {
  rankSubstituteCandidates,
  summarizeAnnouncementReceipts,
  type ExpansionAnnouncementReach,
  type ExpansionCoverSlot,
  type SubstituteCandidateInput,
} from '@manara/domain';
import { Button, Dialog, DialogContent, StatusText } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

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

interface ReadReceiptsTabProps {
  language: 'ar' | 'en';
  announcements: ExpansionAnnouncementReach[];
  onMarkRead: (announcementId: string, userId: string) => void;
  onRemindUnread: (announcementId: string, unreadCount: number) => void;
}

export function ReadReceiptsTab({
  language,
  announcements,
  onMarkRead,
  onRemindUnread,
}: ReadReceiptsTabProps) {
  const isAr = language === 'ar';
  const [selectedId, setSelectedId] = React.useState<string>(announcements[0]?.id ?? '');
  const selected = announcements.find((a) => a.id === selectedId) ?? announcements[0] ?? null;

  if (!selected) return null;

  const summary = summarizeAnnouncementReceipts(
    selected.targetRecipients.map((r) => r.userId),
    selected.receipts,
    selected.id
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap gap-2">
          {announcements.map((ann) => {
            const active = ann.id === selected.id;
            return (
              <button
                key={ann.id}
                type="button"
                onClick={() => setSelectedId(ann.id)}
                className={cn(
                  'rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  active ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card text-foreground hover:bg-muted/60'
                )}
              >
                {isAr ? ann.titleAr : ann.titleEn}
              </button>
            );
          })}
        </div>
        <Button
          size="sm"
          disabled={summary.unreadCount === 0}
          onClick={() => onRemindUnread(selected.id, summary.unreadCount)}
        >
          <Bell className="h-3.5 w-3.5" />
          <span>
            {isAr
              ? `تذكير غير القارئين (${summary.unreadCount})`
              : `Remind Unread (${summary.unreadCount})`}
          </span>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{isAr ? 'إجمالي المستهدفين' : 'Target Recipients'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">{summary.totalRecipients}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{isAr ? 'تمت القراءة' : 'Read'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-success">{summary.readCount}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{isAr ? 'بانتظار القراءة' : 'Unread'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-warning">{summary.unreadCount}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{isAr ? 'نسبة الوصول' : 'Reach Rate'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">{summary.reachPct}%</p>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-success transition-transform duration-200 ltr:origin-left rtl:origin-right" style={{ transform: `scaleX(${summary.reachPct / 100})` }} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المستلم' : 'Recipient'}</th>
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الدور' : 'Role'}</th>
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'حالة القراءة' : 'Status'}</th>
              <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'القناة' : 'Channel'}</th>
              <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {selected.targetRecipients.map((recipient) => {
              const receipt = selected.receipts.find((r) => r.userId === recipient.userId);
              return (
                <tr key={recipient.userId} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{isAr ? recipient.nameAr : recipient.nameEn}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground capitalize">{recipient.role}</td>
                  <td className="px-4 py-3">
                    <StatusText
                      tone={receipt ? 'success' : 'warning'}
                      label={
                        receipt
                          ? receipt.acknowledgedAt
                            ? isAr ? 'قرأ وأقرّ' : 'Acknowledged'
                            : isAr ? 'تمت القراءة' : 'Read'
                          : isAr ? 'لم يقرأ بعد' : 'Unread'
                      }
                    />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {receipt ? receipt.channel : '—'}
                  </td>
                  <td className="px-4 py-3 text-end">
                    {!receipt ? (
                      <Button size="sm" variant="outline" onClick={() => onMarkRead(selected.id, recipient.userId)}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isAr ? 'تسجيل قراءة' : 'Mark Read'}</span>
                      </Button>
                    ) : (
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {receipt.readAt.slice(11, 16)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
