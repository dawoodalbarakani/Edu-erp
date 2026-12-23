'use client';

import * as React from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  List,
  MessageSquare,
  RotateCcw,
  Save,
  Sparkles,
  StickyNote,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  buildCoverSheetCsv,
  getExcludedSubstituteCandidates,
  rankSubstituteCandidates,
  summarizeDailyCoverBoard,
  type AbsenceReason,
  type DailyAbsenceRecord,
  type ExpansionCoverSlot,
  type RankedSubstituteCandidate,
  type SubstituteCandidateInput,
  type TeacherTimetableSlot,
} from '@manara/domain';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
} from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { downloadUtf8Csv, exportStructuredTablePdf } from './tabular-report-export';

const DAILY_PERIODS = [
  { period: 1, start: '07:45', end: '08:30' },
  { period: 2, start: '08:40', end: '09:25' },
  { period: 3, start: '09:30', end: '10:15' },
  { period: 4, start: '10:40', end: '11:25' },
  { period: 5, start: '11:30', end: '12:15' },
  { period: 6, start: '12:20', end: '13:05' },
];

const REASON_LABEL: Record<AbsenceReason, { ar: string; en: string }> = {
  sick_leave: { ar: 'إجازة مرضية', en: 'Sick Leave' },
  emergency: { ar: 'ظرف طارئ', en: 'Emergency' },
  official_duty: { ar: 'مهمة رسمية', en: 'Official Duty' },
  training: { ar: 'تدريب / ورشة عمل', en: 'Training' },
};

const EXCLUDED_REASON_LABEL: Record<
  'absent_today' | 'teaching_conflict' | 'already_covering',
  { ar: string; en: string }
> = {
  absent_today: { ar: 'غائب اليوم', en: 'Absent today' },
  teaching_conflict: { ar: 'لديه حصة أساسية', en: 'Teaching conflict' },
  already_covering: { ar: 'يغطي حصة أخرى', en: 'Already covering' },
};

export interface TeacherCoverBoardProps {
  language: 'ar' | 'en';
  serviceDate?: string;
  dayOfWeek?: string;
  availableDates?: Array<{ date: string; day: string; labelAr: string; labelEn: string }>;
  onChangeServiceDate?: (date: string) => void;
  coverSlots: ExpansionCoverSlot[];
  teachers: SubstituteCandidateInput[];
  teacherSchedules: TeacherTimetableSlot[];
  dailyAbsences: DailyAbsenceRecord[];
  onAssignCover: (
    slotId: string,
    teacher: {
      id: string;
      nameEn: string;
      nameAr: string;
      mode?: 'auto' | 'manual';
      score?: number;
      subjectMatch?: boolean;
    }
  ) => void;
  onAutoAssignAll: (sameBranchOnly: boolean) => void;
  onUnassignCover: (slotId: string) => void;
  onCompleteCover: (slotId: string) => void;
  onNotifySubstitute: (slotId: string) => void;
  onNotifyAllAssigned?: (serviceDate: string) => void;
  onUpdateCoverNotes?: (slotId: string, notes: string) => void;
  onReportAbsence: (payload: {
    teacherId: string;
    reason: AbsenceReason;
    notes: string;
    autoAssign: boolean;
  }) => void;
}

export function TeacherCoverBoard({
  language,
  serviceDate = '2026-12-22',
  dayOfWeek = 'Tue',
  availableDates,
  onChangeServiceDate,
  coverSlots,
  teachers,
  teacherSchedules,
  dailyAbsences,
  onAssignCover,
  onAutoAssignAll,
  onUnassignCover,
  onCompleteCover,
  onNotifySubstitute,
  onNotifyAllAssigned,
  onUpdateCoverNotes,
  onReportAbsence,
}: TeacherCoverBoardProps) {
  const isAr = language === 'ar';
  const [viewMode, setViewMode] = React.useState<'matrix' | 'list'>('matrix');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'open' | 'assigned' | 'completed'>('all');
  const [absenceFilterTeacherId, setAbsenceFilterTeacherId] = React.useState<string>('all');
  const [sameBranchOnly, setSameBranchOnly] = React.useState<boolean>(false);
  const [activeSlotId, setActiveSlotId] = React.useState<string | null>(null);
  const [notesDrafts, setNotesDrafts] = React.useState<Record<string, string>>({});
  const [showExcluded, setShowExcluded] = React.useState<boolean>(false);
  const [reportOpen, setReportOpen] = React.useState<boolean>(false);
  const [reportTeacherId, setReportTeacherId] = React.useState<string>('');
  const [reportReason, setReportReason] = React.useState<AbsenceReason>('sick_leave');
  const [reportNotes, setReportNotes] = React.useState<string>('');
  const [reportAutoAssign, setReportAutoAssign] = React.useState<boolean>(true);

  const daySlots = React.useMemo(
    () => coverSlots.filter((s) => s.serviceDate === serviceDate),
    [coverSlots, serviceDate]
  );

  const dayAbsences = React.useMemo(
    () => dailyAbsences.filter((a) => a.serviceDate === serviceDate),
    [dailyAbsences, serviceDate]
  );

  const absentTeacherIds = React.useMemo(
    () => new Set<string>([...dayAbsences.map((a) => a.teacherId), ...daySlots.map((s) => s.absentTeacherId)]),
    [dayAbsences, daySlots]
  );

  const summary = React.useMemo(
    () =>
      summarizeDailyCoverBoard({
        coverSlots,
        teachers,
        dailyAbsences,
        serviceDate,
        dayOfWeek,
        periods: DAILY_PERIODS.map((p) => p.period),
      }),
    [coverSlots, teachers, dailyAbsences, serviceDate, dayOfWeek]
  );

  const activeSlot = React.useMemo(
    () => daySlots.find((s) => s.id === activeSlotId) ?? null,
    [daySlots, activeSlotId]
  );

  const filteredSlots = React.useMemo(
    () =>
      daySlots
        .filter((s) => statusFilter === 'all' || s.status === statusFilter)
        .filter((s) => absenceFilterTeacherId === 'all' || s.absentTeacherId === absenceFilterTeacherId)
        .sort((a, b) => a.period - b.period || a.sectionLabel.localeCompare(b.sectionLabel)),
    [daySlots, statusFilter, absenceFilterTeacherId]
  );

  const getRankedForSlot = React.useCallback(
    (slot: ExpansionCoverSlot): RankedSubstituteCandidate[] => {
      const excluded = new Set<string>(absentTeacherIds);
      for (const other of daySlots) {
        if (
          other.id !== slot.id &&
          other.period === slot.period &&
          other.status !== 'open' &&
          other.substituteTeacherId
        ) {
          excluded.add(other.substituteTeacherId);
        }
      }
      const pool = sameBranchOnly ? teachers.filter((t) => t.branchId === slot.branchId) : teachers;
      return rankSubstituteCandidates({
        candidates: pool,
        absentTeacherId: slot.absentTeacherId,
        branchId: slot.branchId,
        subject: slot.subjectEn,
        dayOfWeek: slot.dayOfWeek,
        period: slot.period,
        excludedTeacherIds: excluded,
      });
    },
    [absentTeacherIds, daySlots, sameBranchOnly, teachers]
  );

  const activeRanked = React.useMemo(
    () => (activeSlot ? getRankedForSlot(activeSlot) : []),
    [activeSlot, getRankedForSlot]
  );

  const activeExcluded = React.useMemo(
    () =>
      activeSlot
        ? getExcludedSubstituteCandidates({
            candidates: teachers,
            slot: activeSlot,
            coverSlots: daySlots,
            absentTeacherIds,
          })
        : [],
    [activeSlot, teachers, daySlots, absentTeacherIds]
  );

  const reportableTeachers = React.useMemo(
    () => teachers.filter((t) => !absentTeacherIds.has(t.teacherId)),
    [teachers, absentTeacherIds]
  );

  const effectiveReportTeacherId =
    reportTeacherId && reportableTeachers.some((t) => t.teacherId === reportTeacherId)
      ? reportTeacherId
      : (reportableTeachers[0]?.teacherId ?? '');

  const previewSchedules = React.useMemo(
    () =>
      teacherSchedules
        .filter((s) => s.teacherId === effectiveReportTeacherId && s.dayOfWeek === dayOfWeek)
        .sort((a, b) => a.period - b.period),
    [teacherSchedules, effectiveReportTeacherId, dayOfWeek]
  );

  // Absent rows shown in matrix view (sorted by open count descending so urgent absences rise to top)
  const matrixRows = React.useMemo(() => {
    const teacherMap = new Map<
      string,
      { teacherId: string; nameEn: string; nameAr: string; reason?: AbsenceReason; notes?: string | null }
    >();
    for (const abs of dayAbsences) {
      teacherMap.set(abs.teacherId, {
        teacherId: abs.teacherId,
        nameEn: abs.teacherNameEn,
        nameAr: abs.teacherNameAr,
        reason: abs.reason,
        notes: abs.notes,
      });
    }
    for (const slot of daySlots) {
      if (!teacherMap.has(slot.absentTeacherId)) {
        teacherMap.set(slot.absentTeacherId, {
          teacherId: slot.absentTeacherId,
          nameEn: slot.absentTeacherEn,
          nameAr: slot.absentTeacherAr,
        });
      }
    }
    return [...teacherMap.values()]
      .filter((row) => absenceFilterTeacherId === 'all' || row.teacherId === absenceFilterTeacherId)
      .map((row) => {
        const slots = daySlots.filter((s) => s.absentTeacherId === row.teacherId);
        const openCount = slots.filter((s) => s.status === 'open').length;
        const visibleSlots = slots.filter((s) => statusFilter === 'all' || s.status === statusFilter);
        return { ...row, slots, visibleSlots, openCount };
      })
      .sort((a, b) => b.openCount - a.openCount || a.nameEn.localeCompare(b.nameEn));
  }, [dayAbsences, daySlots, absenceFilterTeacherId, statusFilter]);

  const handleExportCsv = () => {
    const csv = buildCoverSheetCsv(daySlots, language);
    downloadUtf8Csv(`daily-cover-sheet-${serviceDate}.csv`, csv);
    toast.success(
      isAr
        ? `تم تصدير جدول التغطية (${daySlots.length} حصة).`
        : `Exported daily cover sheet (${daySlots.length} periods) to CSV.`
    );
  };

  const handleExportPdf = () => {
    const rows = [...daySlots]
      .sort((a, b) => a.period - b.period)
      .map((s) => [
        `P${s.period} (${s.startTime})`,
        s.sectionLabel,
        isAr ? s.subjectAr : s.subjectEn,
        isAr ? s.absentTeacherAr : s.absentTeacherEn,
        s.substituteTeacherId ? (isAr ? (s.substituteTeacherAr ?? '—') : (s.substituteTeacherEn ?? '—')) : (isAr ? 'بلا بديل' : 'Unassigned'),
        s.status === 'completed'
          ? isAr ? 'مكتملة' : 'Completed'
          : s.status === 'assigned'
            ? isAr ? 'معيّنة' : 'Assigned'
            : isAr ? 'مفتوحة' : 'Open',
      ]);
    const filename = exportStructuredTablePdf({
      filename: `daily-cover-sheet-${serviceDate}.pdf`,
      language,
      orientation: isAr ? 'portrait' : 'landscape',
      titleAr: 'جدول تغطية الحصص والبدلاء اليومي',
      titleEn: 'Manara ERP — Daily Timetable Cover Sheet',
      subtitleAr: `التاريخ: ${serviceDate} · نسبة التغطية: ${summary.coveragePct}%`,
      subtitleEn: `Date: ${serviceDate} | Coverage: ${summary.coveragePct}%`,
      footerAr: 'نظام منارة لتنظيم جداول المعلمين والتغطية',
      footerEn: 'Confidential — Manara School ERP Academic Operations',
      kpis: [
        { labelAr: 'حالات الغياب', labelEn: 'Absences', value: String(summary.totalAbsences) },
        { labelAr: 'الحصص المتأثرة', labelEn: 'Total Slots', value: String(summary.totalSlots) },
        { labelAr: 'مفتوحة بلا بديل', labelEn: 'Open Slots', value: String(summary.openCount) },
        { labelAr: 'نسبة التغطية', labelEn: 'Coverage', value: `${summary.coveragePct}%` },
      ],
      columns: [
        { labelAr: 'الحصة', labelEn: 'Period', widthWeight: 14 },
        { labelAr: 'الشعبة', labelEn: 'Section', widthWeight: 13 },
        { labelAr: 'المادة', labelEn: 'Subject', widthWeight: 17 },
        { labelAr: 'المعلم الغائب', labelEn: 'Absent Teacher', widthWeight: 21 },
        { labelAr: 'المعلم البديل', labelEn: 'Substitute', widthWeight: 22 },
        { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 13 },
      ],
      rows,
    });
    toast.success(isAr ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`);
  };

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              {isAr ? 'لوحة التغطية والبدلاء للغياب اليومي' : 'Daily Absence & Timetable Cover Board'}
            </h3>
            {availableDates && availableDates.length > 0 && onChangeServiceDate ? (
              <div
                className="flex items-center gap-1 rounded-lg bg-muted p-0.5"
                role="group"
                aria-label={isAr ? 'اختيار يوم الجدول' : 'Service date selector'}
              >
                {availableDates.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => {
                      onChangeServiceDate(d.date);
                      setActiveSlotId(null);
                      setAbsenceFilterTeacherId('all');
                    }}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                      serviceDate === d.date
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {isAr ? d.labelAr : d.labelEn}
                  </button>
                ))}
              </div>
            ) : (
              <span
                dir="ltr"
                className="rounded border border-border bg-muted/50 px-2 py-0.5 font-mono text-xs tabular-nums text-muted-foreground"
              >
                {dayOfWeek} · {serviceDate}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {isAr
              ? 'رصد غياب المعلمين، توليد الحصص المكشوفة تلقائياً، وتوزيع البدلاء دون تعارض زمني أو تكرار حجز.'
              : 'Track daily teacher absences, auto-generate uncovered periods, and dispatch conflict-free substitutes fairly.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={summary.openCount === 0}
            onClick={() => onAutoAssignAll(sameBranchOnly)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {isAr
                ? `توزيع تلقائي للمفتوحة (${summary.openCount})`
                : `Auto-Assign All (${summary.openCount})`}
            </span>
          </Button>
          {onNotifyAllAssigned ? (
            <Button
              size="sm"
              variant="outline"
              disabled={summary.assignedCount === 0}
              onClick={() => onNotifyAllAssigned(serviceDate)}
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>
                {isAr
                  ? `إشعار المعينين (${summary.assignedCount})`
                  : `Notify Assigned (${summary.assignedCount})`}
              </span>
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            disabled={reportableTeachers.length === 0}
            onClick={() => {
              setReportNotes('');
              setReportReason('sick_leave');
              setReportAutoAssign(true);
              setReportOpen(true);
            }}
          >
            <UserMinus className="h-3.5 w-3.5" />
            <span>{isAr ? 'تسجيل غياب' : 'Report Absence'}</span>
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportCsv} disabled={daySlots.length === 0}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{isAr ? 'CSV' : 'CSV'}</span>
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportPdf} disabled={daySlots.length === 0}>
            <FileText className="h-3.5 w-3.5" />
            <span>{isAr ? 'PDF' : 'PDF'}</span>
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'حالات الغياب اليوم' : 'Absences Today'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {summary.totalAbsences}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {isAr ? `${summary.totalSlots} حصة متأثرة` : `${summary.totalSlots} periods affected`}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'حصص بلا بديل' : 'Open Uncovered'}</p>
          <p
            className={cn(
              'mt-1 font-mono text-2xl font-semibold tabular-nums',
              summary.openCount > 0 ? 'text-warning' : 'text-success'
            )}
          >
            {summary.openCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {summary.openCount === 0
              ? isAr ? 'جميع الحصص مغطّاة بالكامل' : 'All periods covered'
              : isAr ? 'تتطلب تعييناً فورياً' : 'Needs substitute assignment'}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'نسبة التغطية' : 'Coverage Rate'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {summary.coveragePct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-success transition-transform duration-200 ltr:origin-left rtl:origin-right"
              style={{ transform: `scaleX(${summary.coveragePct / 100})` }}
            />
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'تطابق التخصص' : 'Specialist Match'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {summary.specialistMatchPct}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {summary.doubleBookConflicts === 0
              ? isAr ? '0 تعارضات في الجدول' : '0 double-book conflicts'
              : isAr
                ? `${summary.doubleBookConflicts} تعارضات!`
                : `${summary.doubleBookConflicts} conflicts detected`}
          </p>
        </div>
      </div>

      {/* Daily Absences Quick Filter Strip */}
      {dayAbsences.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              {isAr ? 'المعلمون الغائبون اليوم' : 'Reported Teacher Absences'}
            </p>
            {absenceFilterTeacherId !== 'all' ? (
              <button
                type="button"
                onClick={() => setAbsenceFilterTeacherId('all')}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                {isAr ? 'عرض جميع المعلمين' : 'Show all teachers'}
              </button>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dayAbsences.map((abs) => {
              const tSlots = daySlots.filter((s) => s.absentTeacherId === abs.teacherId);
              const coveredCount = tSlots.filter((s) => s.status !== 'open').length;
              const isSelected = absenceFilterTeacherId === abs.teacherId;
              const fullyCovered = tSlots.length > 0 && coveredCount === tSlots.length;
              return (
                <button
                  key={abs.id}
                  type="button"
                  onClick={() => setAbsenceFilterTeacherId(isSelected ? 'all' : abs.teacherId)}
                  className={cn(
                    'rounded-lg border p-3.5 text-start transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isSelected
                      ? 'border-primary bg-accent/60'
                      : 'border-border bg-card hover:bg-muted/40'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {isAr ? abs.teacherNameAr : abs.teacherNameEn}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {isAr ? REASON_LABEL[abs.reason].ar : REASON_LABEL[abs.reason].en}
                      </p>
                    </div>
                    <StatusText
                      tone={fullyCovered ? 'success' : 'warning'}
                      label={`${coveredCount}/${tSlots.length}`}
                    />
                  </div>
                  {abs.notes ? (
                    <p className="mt-2 truncate text-xs text-muted-foreground">
                      {isAr
                        ? abs.notes === 'Medical certificate submitted at 06:50.'
                          ? 'تم تسليم التقرير الطبي الساعة 06:50.'
                          : abs.notes === 'District science olympiad committee.'
                            ? 'مهمة لجنة أولمبياد العلوم بالمنطقة.'
                            : abs.notes === 'Family emergency reported by morning check-in.'
                              ? 'طارئ عائلي تم الإبلاغ عنه عند التحضير الصباحي.'
                              : abs.notes
                        : abs.notes}
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Filter & View Switch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-1 rounded-lg bg-muted p-1"
            role="group"
            aria-label={isAr ? 'تصفية الحالة' : 'Status filter'}
          >
            {(['all', 'open', 'assigned', 'completed'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  statusFilter === key
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {key === 'all'
                  ? isAr ? 'الكل' : 'All'
                  : key === 'open'
                    ? isAr ? `مفتوحة (${summary.openCount})` : `Open (${summary.openCount})`
                    : key === 'assigned'
                      ? isAr ? `مغطّاة (${summary.assignedCount})` : `Assigned (${summary.assignedCount})`
                      : isAr ? `مكتملة (${summary.completedCount})` : `Done (${summary.completedCount})`}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sameBranchOnly}
              onChange={(e) => setSameBranchOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-input accent-primary"
            />
            <span>{isAr ? 'نفس الفرع فقط' : 'Same branch only'}</span>
          </label>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-muted p-1" role="group" aria-label={isAr ? 'طريقة العرض' : 'View mode'}>
          <button
            type="button"
            onClick={() => setViewMode('matrix')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
              viewMode === 'matrix'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>{isAr ? 'مصفوفة الحصص' : 'Board Matrix'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
              viewMode === 'list'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <List className="h-3.5 w-3.5" />
            <span>{isAr ? 'قائمة تفصيلية' : 'Cover List'}</span>
          </button>
        </div>
      </div>

      {/* Main Board View */}
      {viewMode === 'matrix' ? (
        <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
          <table className="w-full min-w-[920px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="w-48 px-4 py-3 text-start font-medium text-muted-foreground">
                  {isAr ? 'المعلم الغائب' : 'Absent Teacher'}
                </th>
                {DAILY_PERIODS.map((p) => (
                  <th key={p.period} className="min-w-[132px] border-s border-border/60 px-2.5 py-2.5 text-start font-medium">
                    <div className="font-mono text-foreground" dir="ltr">P{p.period}</div>
                    <div className="font-mono text-[11px] font-normal text-muted-foreground tabular-nums" dir="ltr">
                      {p.start}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {matrixRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {isAr ? 'لا توجد حصص مطابقة للتصفية الحالية.' : 'No cover slots match the active filter.'}
                  </td>
                </tr>
              ) : (
                matrixRows.map((row) => (
                  <tr key={row.teacherId} className="align-top">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-foreground">
                        {isAr ? row.nameAr : row.nameEn}
                      </p>
                      {row.reason ? (
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {isAr ? REASON_LABEL[row.reason].ar : REASON_LABEL[row.reason].en}
                        </p>
                      ) : null}
                      <div className="mt-1.5">
                        <StatusText
                          tone={row.openCount === 0 ? 'success' : 'warning'}
                          label={
                            row.openCount === 0
                              ? isAr ? 'مغطّى بالكامل' : 'Covered'
                              : isAr ? `${row.openCount} مفتوحة` : `${row.openCount} open`
                          }
                        />
                      </div>
                    </td>
                    {DAILY_PERIODS.map((p) => {
                      const slot = row.visibleSlots.find((s) => s.period === p.period);
                      if (!slot) {
                        return (
                          <td key={p.period} className="border-s border-border/60 px-2.5 py-3 text-center text-muted-foreground/40">
                            —
                          </td>
                        );
                      }
                      const topCandidate = slot.status === 'open' ? getRankedForSlot(slot)[0] : null;
                      return (
                        <td key={p.period} className="border-s border-border/60 p-2">
                          <div
                            className={cn(
                              'flex h-full min-h-[96px] flex-col justify-between rounded-md border p-2.5 transition-colors',
                              slot.status === 'open'
                                ? 'border-dashed border-warning/60 bg-[var(--warning-surface)]/55'
                                : slot.status === 'completed'
                                  ? 'border-primary/35 bg-accent/40'
                                  : 'border-success/35 bg-[var(--success-surface)]/65'
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setShowExcluded(false);
                                setActiveSlotId(slot.id);
                              }}
                              className="w-full text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                            >
                              <p className="font-semibold text-foreground truncate">
                                {isAr ? slot.subjectAr : slot.subjectEn}
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted-foreground font-mono" dir="ltr">
                                {slot.sectionLabel}
                                {slot.roomLabel ? ` · ${slot.roomLabel}` : ''}
                              </p>
                              {slot.handoverNotes ? (
                                <p
                                  title={slot.handoverNotes}
                                  className="mt-1 inline-flex max-w-full items-center gap-1 text-[10px] text-primary/90 truncate"
                                >
                                  <StickyNote className="h-2.5 w-2.5 shrink-0" />
                                  <span className="truncate">{slot.handoverNotes}</span>
                                </p>
                              ) : null}
                            </button>

                            <div className="mt-2 space-y-1.5 border-t border-border/50 pt-1.5">
                              {slot.status === 'open' ? (
                                <>
                                  <StatusText tone="warning" label={isAr ? 'مفتوحة' : 'Open'} />
                                  {topCandidate ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAssignCover(slot.id, {
                                          id: topCandidate.teacherId,
                                          nameEn: topCandidate.nameEn,
                                          nameAr: topCandidate.nameAr,
                                          mode: 'auto',
                                          score: topCandidate.score,
                                          subjectMatch: topCandidate.subjectMatch,
                                        })
                                      }
                                      className="flex w-full items-center justify-between gap-1 rounded border border-border bg-card px-2 py-1 text-[11px] font-medium text-foreground hover:border-primary hover:text-primary transition-colors cursor-pointer"
                                    >
                                      <span className="truncate">
                                        {isAr ? topCandidate.nameAr : topCandidate.nameEn.split(' ').slice(0, 2).join(' ')}
                                      </span>
                                      <span className="shrink-0 font-mono text-[10px] text-primary" dir="ltr">
                                        +{topCandidate.score}
                                      </span>
                                    </button>
                                  ) : (
                                    <p className="text-[11px] text-danger">
                                      {isAr ? 'لا يوجد متاح' : 'No free staff'}
                                    </p>
                                  )}
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowExcluded(false);
                                    setActiveSlotId(slot.id);
                                  }}
                                  className="w-full text-start cursor-pointer"
                                >
                                  <p className="truncate font-medium text-foreground">
                                    {isAr ? slot.substituteTeacherAr : slot.substituteTeacherEn}
                                  </p>
                                  <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] text-muted-foreground">
                                    <span>
                                      {slot.status === 'completed'
                                        ? isAr ? 'مكتملة' : 'Done'
                                        : slot.assignmentMode === 'auto'
                                          ? isAr ? 'تلقائي' : 'Auto'
                                          : isAr ? 'يدوي' : 'Manual'}
                                    </span>
                                    {slot.subjectMatch ? (
                                      <span className="text-success font-medium">
                                        {isAr ? 'متخصص' : 'Match'}
                                      </span>
                                    ) : null}
                                  </div>
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحصة / الوقت' : 'Period / Time'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المادة والشعبة' : 'Subject & Section'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المعلم الغائب' : 'Absent Teacher'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المعلم البديل' : 'Substitute'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطريقة' : 'Mode'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredSlots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {isAr ? 'لا توجد حصص مطابقة للتصفية.' : 'No cover slots match the selected filter.'}
                  </td>
                </tr>
              ) : (
                filteredSlots.map((slot) => (
                  <tr key={slot.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-foreground">
                      <span dir="ltr" className="inline-block">
                        P{slot.period} · {slot.startTime}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{isAr ? slot.subjectAr : slot.subjectEn}</p>
                      <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                        {slot.sectionLabel}
                        {slot.roomLabel ? ` · ${slot.roomLabel}` : ''}
                      </p>
                      {slot.handoverNotes ? (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary/90">
                          <StickyNote className="h-3 w-3 shrink-0" />
                          <span>{slot.handoverNotes}</span>
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {isAr ? slot.absentTeacherAr : slot.absentTeacherEn}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {slot.substituteTeacherId ? (
                        <div>
                          <p className="font-medium">{isAr ? slot.substituteTeacherAr : slot.substituteTeacherEn}</p>
                          <p className="text-xs text-muted-foreground">
                            {slot.subjectMatch ? (isAr ? 'متخصص بالمادة' : 'Subject match') : (isAr ? 'تغطية عامة' : 'General cover')}
                            {typeof slot.matchScore === 'number' ? (
                              <span dir="ltr" className="ms-1.5 font-mono">
                                ({slot.matchScore} pts)
                              </span>
                            ) : null}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">{isAr ? 'غير معيّن' : 'Unassigned'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {slot.assignmentMode === 'auto'
                        ? isAr ? 'تلقائي' : 'Auto'
                        : slot.assignmentMode === 'manual'
                          ? isAr ? 'يدوي' : 'Manual'
                          : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText
                        tone={slot.status === 'completed' ? 'primary' : slot.status === 'assigned' ? 'success' : 'warning'}
                        label={
                          slot.status === 'completed'
                            ? isAr ? 'مكتملة' : 'Completed'
                            : slot.status === 'assigned'
                              ? isAr ? 'مغطّاة' : 'Assigned'
                              : isAr ? 'مفتوحة' : 'Open'
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {slot.status === 'assigned' ? (
                          <Button size="sm" variant="outline" onClick={() => onCompleteCover(slot.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isAr ? 'إنهاء' : 'Complete'}</span>
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant={slot.status === 'open' ? 'default' : 'outline'}
                          onClick={() => {
                            setShowExcluded(false);
                            setActiveSlotId(slot.id);
                          }}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>
                            {slot.status === 'open'
                              ? isAr ? 'تعيين بديل' : 'Assign'
                              : isAr ? 'إدارة' : 'Manage'}
                          </span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Teacher Availability & Fairness Strip */}
      <section className="rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              {isAr ? 'جاهزية المعلمين وتوازن أعباء التغطية' : 'Faculty Availability & Cover Fairness'}
            </h4>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isAr
                ? 'يعرض جدول الحصص اليومية والتغطيات المسندة لمنع الإرهاق أو التعارض.'
                : 'Live snapshot of free slots, regular lessons, and assigned covers across active faculty.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-muted border border-border" />
              {isAr ? 'متاح' : 'Free'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary/25 border border-primary/40" />
              {isAr ? 'حصة أساسية' : 'Teaching'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-success/30 border border-success/50" />
              {isAr ? 'تغطية' : 'Covering'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-danger/20 border border-danger/40" />
              {isAr ? 'غائب' : 'Absent'}
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-muted-foreground">
                <th className="px-5 py-2 text-start font-medium">{isAr ? 'المعلم والتخصص' : 'Teacher & Subjects'}</th>
                <th className="px-3 py-2 text-center font-medium">{isAr ? 'توزيع الحصص P1–P6' : 'Schedule P1–P6'}</th>
                <th className="px-4 py-2 text-end font-medium">{isAr ? 'العبء اليومي' : 'Daily Load'}</th>
                <th className="px-4 py-2 text-end font-medium">{isAr ? 'تغطيات الأسبوع' : 'Weekly Covers'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {summary.workloads.map((w) => (
                <tr key={w.teacherId} className={cn(w.isAbsent && 'bg-muted/20')}>
                  <td className="px-5 py-2.5">
                    <p className="text-sm font-medium text-foreground">
                      {isAr ? w.nameAr : w.nameEn}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {w.subjects
                        .map((subj) => {
                          if (!isAr) return subj;
                          const map: Record<string, string> = {
                            Mathematics: 'الرياضيات',
                            Physics: 'الفيزياء',
                            Chemistry: 'الكيمياء',
                            Biology: 'الأحياء',
                            English: 'اللغة الإنجليزية',
                            Arabic: 'اللغة العربية',
                            History: 'التاريخ',
                            'Computer Science': 'الحاسب الآلي',
                          };
                          return map[subj] ?? subj;
                        })
                        .join(' · ')}
                      {w.branchId !== 'branch-riyadh' ? (isAr ? ' · فرع جدة' : ' · Jeddah Branch') : ''}
                    </p>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-center gap-1.5" dir="ltr">
                      {w.periodStates.map((ps) => (
                        <span
                          key={ps.period}
                          title={
                            isAr
                              ? ps.state === 'covering'
                                ? `الحصة ${ps.period}: تغطية ${ps.label ?? ''}`
                                : ps.state === 'teaching'
                                  ? `الحصة ${ps.period}: حصة أساسية`
                                  : ps.state === 'absent'
                                    ? `الحصة ${ps.period}: غائب`
                                    : `الحصة ${ps.period}: متاح`
                              : ps.state === 'covering'
                                ? `P${ps.period}: Covering ${ps.label ?? ''}`
                                : `P${ps.period}: ${ps.state}`
                          }
                          className={cn(
                            'inline-flex h-6 w-8 items-center justify-center rounded border font-mono text-[10px] font-medium tabular-nums',
                            ps.state === 'free' && 'border-border bg-muted/50 text-muted-foreground',
                            ps.state === 'teaching' && 'border-primary/40 bg-primary/15 text-primary',
                            ps.state === 'covering' && 'border-success/50 bg-[var(--success-surface)] text-success',
                            ps.state === 'absent' && 'border-danger/40 bg-[var(--danger-surface)] text-danger'
                          )}
                        >
                          P{ps.period}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono tabular-nums text-foreground">
                    {w.isAbsent
                      ? '—'
                      : `${w.dailyPeriodLoad}${w.assignedCoversToday > 0 ? ` + ${w.assignedCoversToday}` : ''}`}
                  </td>
                  <td className="px-4 py-2.5 text-end font-mono tabular-nums text-foreground">
                    {w.weeklyCoverCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Assign / Manage Substitute Dialog */}
      <Dialog open={Boolean(activeSlot)} onOpenChange={(open) => { if (!open) setActiveSlotId(null); }}>
        <DialogContent
          className="max-w-lg"
          title={
            activeSlot?.status === 'open'
              ? isAr ? 'اختيار معلم بديل دون تعارض' : 'Assign Conflict-Free Substitute'
              : isAr ? 'إدارة تكليف التغطية' : 'Manage Cover Assignment'
          }
          description={
            activeSlot
              ? `${activeSlot.sectionLabel}${activeSlot.roomLabel ? ` · ${activeSlot.roomLabel}` : ''} · ${isAr ? activeSlot.subjectAr : activeSlot.subjectEn} · ${activeSlot.dayOfWeek} P${activeSlot.period} (${activeSlot.startTime})`
              : undefined
          }
        >
          {activeSlot ? (
            <div className="space-y-4">
              {activeSlot.substituteTeacherId ? (
                <div className="rounded-lg border border-border bg-muted/35 p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {isAr ? 'البديل المعيّن حالياً' : 'Currently Assigned Substitute'}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-foreground">
                        {isAr ? activeSlot.substituteTeacherAr : activeSlot.substituteTeacherEn}
                      </p>
                      {activeSlot.notifiedAt ? (
                        <p className="mt-0.5 text-[11px] text-success">
                          {isAr ? 'تم إرسال إشعار واتساب (محاكاة)' : 'WhatsApp alert dispatched (sandbox)'}
                        </p>
                      ) : null}
                    </div>
                    <StatusText
                      tone={activeSlot.status === 'completed' ? 'primary' : 'success'}
                      label={
                        activeSlot.status === 'completed'
                          ? isAr ? 'مكتملة' : 'Completed'
                          : isAr ? 'مغطّاة' : 'Assigned'
                      }
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => onNotifySubstitute(activeSlot.id)}>
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{isAr ? 'إشعار واتساب' : 'Notify Substitute'}</span>
                    </Button>
                    {activeSlot.status === 'assigned' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          onCompleteCover(activeSlot.id);
                          setActiveSlotId(null);
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isAr ? 'تحديد كمكتملة' : 'Mark Completed'}</span>
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onUnassignCover(activeSlot.id);
                        setActiveSlotId(null);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{isAr ? 'إلغاء التغطية' : 'Reopen Slot'}</span>
                    </Button>
                  </div>
                </div>
              ) : null}

              {onUpdateCoverNotes ? (
                <div className="rounded-lg border border-border bg-card p-3.5 space-y-2">
                  <Label htmlFor="cover-handover-notes" className="text-xs flex items-center gap-1.5">
                    <StickyNote className="h-3.5 w-3.5 text-primary" />
                    <span>{isAr ? 'ملاحظات تسليم الدرس والأنشطة' : 'Lesson Handover Notes'}</span>
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="cover-handover-notes"
                      value={notesDrafts[activeSlot.id] ?? activeSlot.handoverNotes ?? ''}
                      onChange={(e) =>
                        setNotesDrafts((prev) => ({ ...prev, [activeSlot.id]: e.target.value }))
                      }
                      placeholder={
                        isAr
                          ? 'مثال: صفحة 64 كتاب النشاط + أوراق العمل على المكتب'
                          : 'e.g. Worksheet stack on desk; complete Ch.4 review'
                      }
                      className="text-xs"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onUpdateCoverNotes(
                          activeSlot.id,
                          (notesDrafts[activeSlot.id] ?? activeSlot.handoverNotes ?? '').trim()
                        )
                      }
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{isAr ? 'حفظ' : 'Save'}</span>
                    </Button>
                  </div>
                </div>
              ) : null}

              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  {isAr ? 'المرشحون المتاحون مرتّبون حسب الأفضلية والعدالة' : 'Ranked conflict-free candidates'}
                </p>
                {activeRanked.length === 0 ? (
                  <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
                    {isAr
                      ? 'لا يوجد معلمون متاحون دون تعارض في هذه الحصة.'
                      : 'No conflict-free faculty available for this period.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border max-h-80 overflow-y-auto">
                    {activeRanked.map((cand, index) => (
                      <li key={cand.teacherId} className="flex items-center justify-between gap-3 p-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-foreground">
                              {index + 1}. {isAr ? cand.nameAr : cand.nameEn}
                            </p>
                            <span dir="ltr" className="font-mono text-[11px] font-medium text-primary">
                              {cand.score} pts
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {isAr ? cand.reasonAr : cand.reasonEn}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={index === 0 ? 'default' : 'outline'}
                          onClick={() => {
                            onAssignCover(activeSlot.id, {
                              id: cand.teacherId,
                              nameEn: cand.nameEn,
                              nameAr: cand.nameAr,
                              mode: 'manual',
                              score: cand.score,
                              subjectMatch: cand.subjectMatch,
                            });
                            setActiveSlotId(null);
                          }}
                        >
                          <span>{isAr ? 'اعتماد' : 'Assign'}</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {activeExcluded.length > 0 ? (
                <div className="border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => setShowExcluded((v) => !v)}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showExcluded
                      ? isAr ? `إخفاء المستبعدين (${activeExcluded.length})` : `Hide excluded (${activeExcluded.length})`
                      : isAr ? `عرض المستبعدين بسبب التعارض (${activeExcluded.length})` : `Show excluded conflicts (${activeExcluded.length})`}
                  </button>
                  {showExcluded ? (
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {activeExcluded.map((ex) => (
                        <li key={ex.teacherId} className="flex items-center justify-between gap-2 text-muted-foreground">
                          <span>{isAr ? ex.nameAr : ex.nameEn}</span>
                          <span>{isAr ? EXCLUDED_REASON_LABEL[ex.reason].ar : EXCLUDED_REASON_LABEL[ex.reason].en}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Report Daily Absence Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent
          className="max-w-lg"
          title={isAr ? 'تسجيل غياب معلم وتوليد الحصص' : 'Report Teacher Absence'}
          description={
            isAr
              ? `سيتم توليد حصص التغطية تلقائياً من جدول يوم ${dayOfWeek} (${serviceDate}).`
              : `Open cover slots will be generated automatically from ${dayOfWeek} (${serviceDate}) timetable.`
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="abs-teacher">{isAr ? 'المعلم' : 'Teacher'}</Label>
                <NativeSelect
                  id="abs-teacher"
                  value={effectiveReportTeacherId}
                  onChange={(e) => setReportTeacherId(e.target.value)}
                >
                  {reportableTeachers.map((t) => (
                    <option key={t.teacherId} value={t.teacherId}>
                      {isAr ? t.nameAr : t.nameEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="abs-reason">{isAr ? 'السبب' : 'Reason'}</Label>
                <NativeSelect
                  id="abs-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as AbsenceReason)}
                >
                  <option value="sick_leave">{isAr ? REASON_LABEL.sick_leave.ar : REASON_LABEL.sick_leave.en}</option>
                  <option value="emergency">{isAr ? REASON_LABEL.emergency.ar : REASON_LABEL.emergency.en}</option>
                  <option value="official_duty">{isAr ? REASON_LABEL.official_duty.ar : REASON_LABEL.official_duty.en}</option>
                  <option value="training">{isAr ? REASON_LABEL.training.ar : REASON_LABEL.training.en}</option>
                </NativeSelect>
              </div>
            </div>

            <div>
              <Label htmlFor="abs-notes">{isAr ? 'ملاحظات (اختياري)' : 'Notes (optional)'}</Label>
              <Input
                id="abs-notes"
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder={isAr ? 'مثال: بلاغ صباحي من الإدارة' : 'e.g. Morning call to academic coordinator'}
              />
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-medium text-foreground">
                {isAr
                  ? `الحصص المتأثرة من الجدول (${previewSchedules.length})`
                  : `Affected timetable periods (${previewSchedules.length})`}
              </p>
              {previewSchedules.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {isAr ? 'لا توجد حصص مجدولة لهذا المعلم اليوم.' : 'No lessons scheduled for this teacher today.'}
                </p>
              ) : (
                <ul className="divide-y divide-border/70 text-xs">
                  {previewSchedules.map((ls) => (
                    <li key={ls.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="font-medium text-foreground">
                        {isAr ? ls.subjectAr : ls.subjectEn} · {ls.sectionLabel}
                      </span>
                      <span dir="ltr" className="font-mono text-muted-foreground tabular-nums">
                        P{ls.period} ({ls.startTime}) · {ls.roomLabel}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={reportAutoAssign}
                onChange={(e) => setReportAutoAssign(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-input accent-primary"
              />
              <span>
                {isAr
                  ? 'تعيين أفضل البدلاء المتاحين تلقائياً فور التسجيل'
                  : 'Auto-assign best conflict-free substitutes immediately'}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setReportOpen(false)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                disabled={!effectiveReportTeacherId}
                onClick={() => {
                  onReportAbsence({
                    teacherId: effectiveReportTeacherId,
                    reason: reportReason,
                    notes: reportNotes.trim(),
                    autoAssign: reportAutoAssign,
                  });
                  setReportOpen(false);
                }}
              >
                <span>{isAr ? 'اعتماد وتوليد التغطيات' : 'Log Absence & Generate Covers'}</span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
