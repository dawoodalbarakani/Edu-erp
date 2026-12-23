'use client';

import * as React from 'react';
import { AlertTriangle, CheckCheck, FileSpreadsheet, FileText, Save } from 'lucide-react';
import { Button, Input, PageHeader } from '@/components/ui/primitives';
import { buildCsvExport, calculateAttendanceSummary, filterByBranch, formatNumber } from '@/lib/erp/domain';
import { downloadUtf8Csv, exportStructuredTablePdf } from '@/lib/tabular-report-export';
import type { AttendanceStatus } from '@/lib/erp/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';

export function AttendanceView() {
  const { language, t, students, attendance, selectedBranchId, updateAttendanceStatus, markAllAttendancePresent, saveAttendanceDate } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const [selectedDate, setSelectedDate] = React.useState(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const scopedStudents = React.useMemo(() => filterByBranch(students, selectedBranchId).filter((s) => s.status === 'active'), [selectedBranchId, students]);
  const lowAttendanceStudents = React.useMemo(() => scopedStudents.filter((s) => s.attendanceRate < 90), [scopedStudents]);
  const dayRecords = React.useMemo(() => {
    const map = new Map(attendance.filter((r) => r.date === selectedDate).map((r) => [r.studentId, r]));
    return scopedStudents.map((student) => ({ student, status: map.get(student.id)?.status ?? null }));
  }, [attendance, scopedStudents, selectedDate]);
  const markedRecords = React.useMemo(
    () => dayRecords.filter((item): item is typeof item & { status: AttendanceStatus } => item.status !== null),
    [dayRecords]
  );
  const summary = React.useMemo(() => calculateAttendanceSummary(markedRecords.map((item) => ({ id: item.student.id, studentId: item.student.id, branchId: item.student.branchId, classLabel: item.student.section, date: selectedDate, status: item.status }))), [markedRecords, selectedDate]);

  const statusButtons: Array<{ value: AttendanceStatus; label: string; activeClass: string }> = [
    { value: 'present', label: t.attendance.present, activeClass: 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/40 font-semibold' },
    { value: 'late', label: t.attendance.late, activeClass: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/40 font-semibold' },
    { value: 'absent', label: t.attendance.absent, activeClass: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/40 font-semibold' },
    { value: 'excused', label: t.attendance.excused, activeClass: 'bg-accent text-accent-foreground border-primary/40 font-semibold' },
  ];

  const attendanceStatusText = (st: AttendanceStatus | null) => {
    if (!st) return language === 'ar' ? 'غير محدد' : 'Not marked';
    if (st === 'present') return t.attendance.present;
    if (st === 'late') return t.attendance.late;
    if (st === 'absent') return t.attendance.absent;
    return t.attendance.excused;
  };

  const handleExportCsv = () => {
    const headers = [t.students.studentNo, t.students.name, t.students.grade, t.status, t.date];
    const csv = buildCsvExport(
      headers,
      dayRecords.map(({ student, status }) => [
        student.studentNo,
        language === 'ar' ? student.nameAr : student.nameEn,
        `${student.gradeLevel} · ${student.section}`,
        attendanceStatusText(status),
        selectedDate,
      ])
    );
    downloadUtf8Csv(`attendance-${selectedDate}.csv`, csv);
    toast.success(language === 'ar' ? `تم تصدير سجل الحضور (${dayRecords.length}).` : `Exported attendance (${dayRecords.length} students) to CSV.`);
  };

  const handleExportPdf = () => {
    const filename = exportStructuredTablePdf({
      filename: `attendance-${selectedDate}.pdf`,
      language,
      orientation: language === 'ar' ? 'portrait' : 'landscape',
      titleAr: 'كشف الحضور والغياب اليومي للطلاب',
      titleEn: 'Manara School ERP — Daily Student Attendance Sheet',
      subtitleAr: `التاريخ: ${selectedDate} · نسبة الحضور: ${summary.rate.toFixed(1)}%`,
      subtitleEn: `Date: ${selectedDate} | Attendance Rate: ${summary.rate.toFixed(1)}%`,
      kpis: [
        { labelAr: 'نسبة الحضور', labelEn: 'Rate', value: `${summary.rate.toFixed(1)}%` },
        { labelAr: 'حاضر', labelEn: 'Present', value: String(summary.present) },
        { labelAr: 'متأخر', labelEn: 'Late', value: String(summary.late) },
        { labelAr: 'غائب', labelEn: 'Absent', value: String(summary.absent) },
      ],
      columns: [
        { labelAr: 'الرقم الأكاديمي', labelEn: 'Student No', widthWeight: 18 },
        { labelAr: 'اسم الطالب', labelEn: 'Student Name', widthWeight: 34 },
        { labelAr: 'الصف والشعبة', labelEn: 'Grade / Section', widthWeight: 22 },
        { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 14 },
        { labelAr: 'التاريخ', labelEn: 'Date', widthWeight: 12 },
      ],
      rows: dayRecords.map(({ student, status }) => [
        student.studentNo,
        language === 'ar' ? student.nameAr : student.nameEn,
        `${student.gradeLevel} · ${student.section}`,
        attendanceStatusText(status),
        selectedDate,
      ]),
    });
    toast.success(language === 'ar' ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.attendance.title} subtitle={t.attendance.subtitle}
        actions={
          <>
            <Input dir="ltr" type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="h-9 w-40 text-xs" />
            <Button variant="outline" onClick={handleExportCsv} disabled={dayRecords.length === 0}>
              <FileSpreadsheet className="h-4 w-4" />
              <span>CSV</span>
            </Button>
            <Button variant="outline" onClick={handleExportPdf} disabled={dayRecords.length === 0}>
              <FileText className="h-4 w-4" />
              <span>PDF</span>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                confirmOperation({
                  title: language === 'ar' ? 'تأكيد تحضير جميع الطلاب' : 'Confirm Mark All Present',
                  description: language === 'ar'
                    ? `تحديد جميع الطلاب (${formatNumber(scopedStudents.length, language)}) كحاضرين ليوم ${selectedDate}؟`
                    : `Mark all ${scopedStudents.length} students as present for ${selectedDate}?`,
                  confirmLabel: t.attendance.markAllPresent,
                  destructive: false,
                  onConfirm: () => markAllAttendancePresent(selectedBranchId, selectedDate),
                })
              }
            >
              <CheckCheck className="h-4 w-4" />
              <span>{t.attendance.markAllPresent}</span>
            </Button>
            <Button
              disabled={markedRecords.length === 0}
              onClick={() =>
                confirmOperation({
                  title: language === 'ar' ? 'تأكيد حفظ كشف الحضور' : 'Confirm Attendance Save',
                  description: language === 'ar'
                    ? `حفظ سجل الحضور (${formatNumber(markedRecords.length, language)} طالب) ليوم ${selectedDate}؟`
                    : `Save attendance records (${markedRecords.length} students) for ${selectedDate}?`,
                  confirmLabel: t.save,
                  destructive: false,
                  onConfirm: async () => {
                    await saveAttendanceDate(selectedBranchId, selectedDate);
                  },
                })
              }
            >
              <Save className="h-4 w-4" />
              <span>{t.save}</span>
            </Button>
          </>
        }
      />
      {lowAttendanceStudents.length > 0 ? (
        <div className="flex items-start gap-3 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-4 py-3 text-sm">
          <AlertTriangle className="h-4 w-4 text-[var(--warning)] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-medium text-foreground">
              {language === 'ar'
                ? `تنبيه انخفاض الحضور (${formatNumber(lowAttendanceStudents.length, language)} طلاب دون ٩٠%)`
                : `Low Attendance Alert (${lowAttendanceStudents.length} student${lowAttendanceStudents.length === 1 ? '' : 's'} below 90%)`}
            </div>
            <div className="text-xs text-muted-foreground">
              {lowAttendanceStudents.map((s) => `${language === 'ar' ? s.nameAr : s.nameEn} (${formatNumber(s.attendanceRate, language, 1)}%)`).join(' · ')}
            </div>
          </div>
        </div>
      ) : null}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-lg border border-border bg-card p-4"><div className="text-xs text-muted-foreground">{t.attendance.rate}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{formatNumber(summary.rate, language, 1)}%</div></div>
        <div className="rounded-lg border border-border bg-card p-4"><div className="text-xs text-muted-foreground">{t.attendance.present}</div><div className="mt-1 text-2xl font-semibold text-[var(--success)] tabular-nums">{formatNumber(summary.present, language)}</div></div>
        <div className="rounded-lg border border-border bg-card p-4"><div className="text-xs text-muted-foreground">{t.attendance.late}</div><div className="mt-1 text-2xl font-semibold text-[var(--warning)] tabular-nums">{formatNumber(summary.late, language)}</div></div>
        <div className="rounded-lg border border-border bg-card p-4"><div className="text-xs text-muted-foreground">{t.attendance.absent}</div><div className="mt-1 text-2xl font-semibold text-[var(--danger)] tabular-nums">{formatNumber(summary.absent, language)}</div></div>
        <div className="rounded-lg border border-border bg-card p-4"><div className="text-xs text-muted-foreground">{t.attendance.excused}</div><div className="mt-1 text-2xl font-semibold text-primary tabular-nums">{formatNumber(summary.excused, language)}</div></div>
      </div>
      <div className="rounded-lg border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm border-collapse min-w-[640px]">
          <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{t.students.studentNo}</th><th className="px-4 py-2.5 text-start font-medium">{t.students.name}</th><th className="px-4 py-2.5 text-start font-medium">{t.students.grade}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th></tr></thead>
          <tbody className="divide-y divide-border">{dayRecords.map(({ student, status }) => (<tr key={student.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{student.studentNo}</td><td className="px-4 py-3 font-medium">{language === 'ar' ? student.nameAr : student.nameEn}</td><td dir="ltr" className="px-4 py-3 text-xs text-muted-foreground text-start">{student.gradeLevel} · {student.section}</td><td className="px-4 py-2.5"><div className="inline-flex flex-wrap items-center gap-1.5">{statusButtons.map((btn) => (<button key={btn.value} type="button" aria-pressed={status === btn.value} onClick={() => updateAttendanceStatus(student.id, btn.value, selectedDate)} className={cn('rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer', status === btn.value ? btn.activeClass : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted')}>{btn.label}</button>))}{status === null ? <span className="text-xs text-muted-foreground">{language === 'ar' ? 'غير محدد' : 'Not marked'}</span> : null}</div></td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
