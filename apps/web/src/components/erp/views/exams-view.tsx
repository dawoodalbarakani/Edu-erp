'use client';

import * as React from 'react';
import { FileSpreadsheet, FileText, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { buildCsvExport, calculateGradeTotal, calculateLetterGrade, calculateWeightedGpa, filterByBranch, formatNumber } from '@/lib/erp/domain';
import { downloadUtf8Csv, exportStructuredTablePdf } from '@/lib/tabular-report-export';
import type { ExamScheduleItem } from '@/lib/erp/types';
import { toast } from 'sonner';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import { ControlRoomTab } from '@/modules/smart-school/control-room-tab';
import { LmsTab } from '@/modules/smart-school/lms-tab';

export function ExamsView() {
  const { language, t, organization, branches, students, grades, examSchedule, selectedBranchId, updateGradeScore, addExamSchedule, updateExamSchedule, deleteExamSchedule, setActiveSection } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const scopedStudents = React.useMemo(() => filterByBranch(students, selectedBranchId), [selectedBranchId, students]);
  const [reportStudentId, setReportStudentId] = React.useState(scopedStudents[0]?.id || 'stu-001');
  const activeReportStudent = scopedStudents.find((s) => s.id === reportStudentId) || scopedStudents[0] || students[0];
  const scopedGrades = React.useMemo(() => filterByBranch(grades, selectedBranchId), [grades, selectedBranchId]);
  const scopedSchedule = React.useMemo(() => filterByBranch(examSchedule, selectedBranchId), [examSchedule, selectedBranchId]);
  const reportGrades = React.useMemo(() => (activeReportStudent ? grades.filter((g) => g.studentId === activeReportStudent.id) : []), [activeReportStudent, grades]);
  const reportGpa = React.useMemo(() => calculateWeightedGpa(reportGrades), [reportGrades]);
  const studentName = (studentId: string) => { const s = students.find((i) => i.id === studentId); return s ? (language === 'ar' ? s.nameAr : s.nameEn) : studentId; };
  const branchLabel = (branchId: string) => { const b = branches.find((i) => i.id === branchId); return b ? (language === 'ar' ? b.nameAr : b.nameEn) : branchId; };

  const [examOpen, setExamOpen] = React.useState(false);
  const [editingExam, setEditingExam] = React.useState<ExamScheduleItem | null>(null);
  const [deletingExam, setDeletingExam] = React.useState<ExamScheduleItem | null>(null);
  const [exForm, setExForm] = React.useState({ branchId: branches[0]?.id || 'br-riyadh', code: '', subjectAr: '', subjectEn: '', gradeLevel: 'Grade 10', date: '2027-01-18', time: '08:00 – 10:00', room: 'Main Hall A', invigilatorAr: '', invigilatorEn: '', status: 'scheduled' as ExamScheduleItem['status'] });

  const examStatusLabel = (status: ExamScheduleItem['status']) => {
    if (language === 'ar') return status === 'completed' ? 'مكتمل' : status === 'grading' ? 'قيد التصحيح' : 'مجدول';
    return status === 'completed' ? 'Completed' : status === 'grading' ? 'Grading' : 'Scheduled';
  };

  const openNewExam = () => {
    setEditingExam(null);
    setExForm({ branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId, code: '', subjectAr: '', subjectEn: '', gradeLevel: 'Grade 10', date: '2027-01-18', time: '08:00 – 10:00', room: 'Main Hall A', invigilatorAr: '', invigilatorEn: '', status: 'scheduled' });
    setExamOpen(true);
  };

  const openEditExam = (ex: ExamScheduleItem) => {
    setEditingExam(ex);
    setExForm({ branchId: ex.branchId, code: ex.code, subjectAr: ex.subjectAr, subjectEn: ex.subjectEn, gradeLevel: ex.gradeLevel, date: ex.date, time: ex.time, room: ex.room, invigilatorAr: ex.invigilatorAr, invigilatorEn: ex.invigilatorEn, status: ex.status });
    setExamOpen(true);
  };

  const submitExam = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...exForm };
    confirmOperation({
      title: editingExam
        ? (language === 'ar' ? 'تأكيد تعديل موعد الاختبار' : 'Confirm Exam Update')
        : (language === 'ar' ? 'تأكيد جدولة اختبار جديد' : 'Confirm New Exam'),
      description: language === 'ar'
        ? `${editingExam ? 'حفظ تعديلات' : 'جدولة'} اختبار "${payload.subjectAr}" (${payload.code}) بتاريخ ${payload.date}؟`
        : `${editingExam ? 'Save updates for' : 'Schedule'} exam "${payload.subjectEn}" (${payload.code}) on ${payload.date}?`,
      confirmLabel: editingExam ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editingExam) await updateExamSchedule(editingExam.id, payload);
        else await addExamSchedule(payload);
        setExamOpen(false);
      },
    });
  };

  const handleExportGradesCsv = () => {
    const headers = [
      t.students.name,
      language === 'ar' ? 'المقرر' : 'Subject',
      t.exams.midterm,
      t.exams.coursework,
      t.exams.finalExam,
      t.exams.totalScore,
      t.exams.gradeLetter,
    ];
    const csv = buildCsvExport(
      headers,
      scopedGrades.map((g) => {
        const total = calculateGradeTotal(g);
        const letter = calculateLetterGrade(total);
        return [
          studentName(g.studentId),
          language === 'ar' ? g.subjectAr : g.subjectEn,
          g.midterm,
          g.coursework,
          g.finalExam,
          total,
          letter.letter,
        ];
      })
    );
    downloadUtf8Csv(`exam-gradebook-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    toast.success(
      language === 'ar'
        ? `تم تصدير سجل الدرجات (${scopedGrades.length}).`
        : `Exported gradebook (${scopedGrades.length} entries) to CSV.`
    );
  };

  const handleExportGradesPdf = () => {
    const avgScore =
      scopedGrades.length === 0
        ? 0
        : Math.round(
            scopedGrades.reduce((sum, g) => sum + calculateGradeTotal(g), 0) / scopedGrades.length
          );
    const filename = exportStructuredTablePdf({
      filename: `exam-gradebook-${new Date().toISOString().slice(0, 10)}.pdf`,
      language,
      orientation: language === 'ar' ? 'portrait' : 'landscape',
      titleAr: 'سجل نتائج الاختبارات والمقررات',
      titleEn: 'Manara School ERP — Examination Gradebook Report',
      subtitleAr: `العام الدراسي: ${organization.academicYear} · متوسط الدرجات: ${avgScore}`,
      subtitleEn: `Academic Year: ${organization.academicYear} | Mean Score: ${avgScore}`,
      columns: [
        { labelAr: 'الطالب', labelEn: 'Student', widthWeight: 25 },
        { labelAr: 'المقرر', labelEn: 'Subject', widthWeight: 22 },
        { labelAr: 'نصفي', labelEn: 'Midterm', widthWeight: 10, align: 'end' },
        { labelAr: 'أعمال', labelEn: 'Coursework', widthWeight: 10, align: 'end' },
        { labelAr: 'نهائي', labelEn: 'Final', widthWeight: 10, align: 'end' },
        { labelAr: 'المجموع', labelEn: 'Total', widthWeight: 11, align: 'end' },
        { labelAr: 'التقدير', labelEn: 'Grade', widthWeight: 12 },
      ],
      rows: scopedGrades.map((g) => {
        const total = calculateGradeTotal(g);
        const letter = calculateLetterGrade(total);
        return [
          studentName(g.studentId),
          language === 'ar' ? g.subjectAr : g.subjectEn,
          String(g.midterm),
          String(g.coursework),
          String(g.finalExam),
          total.toFixed(1),
          letter.letter,
        ];
      }),
    });
    toast.success(language === 'ar' ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <PageHeader title={t.exams.title} subtitle={t.exams.subtitle} />
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleExportGradesCsv} disabled={scopedGrades.length === 0}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>CSV</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportGradesPdf} disabled={scopedGrades.length === 0}>
            <FileText className="h-3.5 w-3.5" />
            <span>PDF</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setActiveSection('analytics_grades')}
            className="cursor-pointer"
          >
            <span>{language === 'ar' ? 'لوحة التحليلات المرئية (ALP)' : 'Visual Analytics (ALP)'}</span>
          </Button>
        </div>
      </div>
      <Tabs defaultValue="scores">
        <TabsList className="no-print">
          <TabsTrigger value="scores">{t.exams.tabScores}</TabsTrigger>
          <TabsTrigger value="schedule">{t.exams.tabSchedule}</TabsTrigger>
          <TabsTrigger value="reportCard">{t.exams.tabReportCard}</TabsTrigger>
          <TabsTrigger value="controlRoom">{language === 'ar' ? 'الكنترول واللجان' : 'Control Room'}</TabsTrigger>
          <TabsTrigger value="lms">{language === 'ar' ? 'منصة التعلم (LMS)' : 'LMS & E-Learning'}</TabsTrigger>
        </TabsList>
        <TabsContent value="scores">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[760px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{t.students.name}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المقرر' : 'Subject'}</th><th className="px-3 py-2.5 text-center font-medium">{t.exams.midterm}</th><th className="px-3 py-2.5 text-center font-medium">{t.exams.coursework}</th><th className="px-3 py-2.5 text-center font-medium">{t.exams.finalExam}</th><th className="px-4 py-2.5 text-end font-medium">{t.exams.totalScore}</th><th className="px-4 py-2.5 text-start font-medium">{t.exams.gradeLetter}</th></tr></thead>
              <tbody className="divide-y divide-border">
                {scopedGrades.map((g) => {
                  const total = calculateGradeTotal(g);
                  const letter = calculateLetterGrade(total);
                  return (
                    <tr key={g.id}>
                      <td className="px-4 py-2.5 font-medium">{studentName(g.studentId)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{language === 'ar' ? g.subjectAr : g.subjectEn}</td>
                      <td className="px-3 py-2 text-center"><Input dir="ltr" type="number" min={0} max={30} value={g.midterm} onChange={(e) => updateGradeScore(g.id, 'midterm', Number(e.target.value))} className="h-8 w-20 mx-auto text-center tabular-nums" /></td>
                      <td className="px-3 py-2 text-center"><Input dir="ltr" type="number" min={0} max={20} value={g.coursework} onChange={(e) => updateGradeScore(g.id, 'coursework', Number(e.target.value))} className="h-8 w-20 mx-auto text-center tabular-nums" /></td>
                      <td className="px-3 py-2 text-center"><Input dir="ltr" type="number" min={0} max={50} value={g.finalExam} onChange={(e) => updateGradeScore(g.id, 'finalExam', Number(e.target.value))} className="h-8 w-20 mx-auto text-center tabular-nums" /></td>
                      <td className="px-4 py-2.5 text-end font-semibold tabular-nums">{formatNumber(total, language, 1)}</td>
                      <td className="px-4 py-2.5"><StatusText tone={total >= 85 ? 'success' : total >= 70 ? 'primary' : total >= 60 ? 'warning' : 'danger'} label={`${letter.letter} · ${language === 'ar' ? letter.labelAr : letter.labelEn}`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="schedule" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={openNewExam}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'جدولة اختبار' : 'Schedule Exam'}</span></Button></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[740px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الرمز' : 'Code'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المادة' : 'Subject'}</th><th className="px-4 py-2.5 text-start font-medium">{t.date}</th><th className="px-4 py-2.5 text-start font-medium">{t.academics.room}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المراقب' : 'Invigilator'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedSchedule.map((ex) => (
                <tr key={ex.id}>
                  <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{ex.code}</td>
                  <td className="px-4 py-3 font-medium">{language === 'ar' ? ex.subjectAr : ex.subjectEn}</td>
                  <td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{ex.date} · {ex.time}</td>
                  <td dir="ltr" className="px-4 py-3 text-xs text-start">{ex.room}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{language === 'ar' ? ex.invigilatorAr : ex.invigilatorEn}</td>
                  <td className="px-4 py-3"><StatusText tone={ex.status === 'completed' ? 'success' : ex.status === 'grading' ? 'warning' : 'primary'} label={examStatusLabel(ex.status)} /></td>
                  <td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-0.5"><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditExam(ex)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingExam(ex)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="reportCard" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="w-72"><NativeSelect value={activeReportStudent?.id || ''} onChange={(e) => setReportStudentId(e.target.value)}>{scopedStudents.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}</NativeSelect></div>
            <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /><span>{t.exams.printCard}</span></Button>
          </div>
          {activeReportStudent ? (
            <Card className="print-area">
              <CardHeader className="flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img src="/images/manara-emblem.jpg" alt={organization.nameEn} className="h-12 w-12 rounded-md object-cover border border-border" />
                  <div>
                    <CardTitle>{organization.nameAr} / {organization.nameEn}</CardTitle>
                    <p className="text-xs text-muted-foreground">{language === 'ar' ? 'كشف الدرجات الرسمي · Official Report Card' : 'Official Report Card · كشف الدرجات الرسمي'} · <span dir="ltr">{organization.academicYear}</span></p>
                  </div>
                </div>
                <div className="text-end"><div className="text-xs text-muted-foreground">{t.exams.gpaLabel}</div><div className="text-2xl font-semibold text-primary tabular-nums">{formatNumber(reportGpa, language, 2)} / 4.00</div></div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm border-b border-border pb-4">
                  <div><div className="text-xs text-muted-foreground">{t.students.name}</div><div className="font-semibold mt-0.5">{language === 'ar' ? activeReportStudent.nameAr : activeReportStudent.nameEn}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t.students.studentNo}</div><div dir="ltr" className="font-mono mt-0.5 text-start">{activeReportStudent.studentNo}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t.branch}</div><div className="mt-0.5">{branchLabel(activeReportStudent.branchId)}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t.students.attendance}</div><div className="font-semibold mt-0.5 tabular-nums">{formatNumber(activeReportStudent.attendanceRate, language, 1)}%</div></div>
                </div>
                {reportGrades.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">{t.noData}</p> : (
                  <div className="overflow-x-auto"><table className="w-full text-sm border-collapse"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'المقرر' : 'Subject'}</th><th className="px-3 py-2 text-end font-medium">{t.exams.midterm}</th><th className="px-3 py-2 text-end font-medium">{t.exams.coursework}</th><th className="px-3 py-2 text-end font-medium">{t.exams.finalExam}</th><th className="px-3 py-2 text-end font-medium">{t.academics.creditHours}</th><th className="px-3 py-2 text-end font-medium">{t.exams.totalScore}</th><th className="px-4 py-2 text-start font-medium">{t.exams.gradeLetter}</th></tr></thead><tbody className="divide-y divide-border">{reportGrades.map((g) => { const total = calculateGradeTotal(g); const letter = calculateLetterGrade(total); return (<tr key={g.id}><td className="px-4 py-2.5 font-medium">{language === 'ar' ? g.subjectAr : g.subjectEn}</td><td className="px-3 py-2.5 text-end tabular-nums">{formatNumber(g.midterm, language, 1)}</td><td className="px-3 py-2.5 text-end tabular-nums">{formatNumber(g.coursework, language, 1)}</td><td className="px-3 py-2.5 text-end tabular-nums">{formatNumber(g.finalExam, language, 1)}</td><td className="px-3 py-2.5 text-end tabular-nums">{formatNumber(g.creditHours, language)}</td><td className="px-3 py-2.5 text-end font-semibold tabular-nums">{formatNumber(total, language, 1)}</td><td className="px-4 py-2.5"><span dir="ltr" className="font-mono font-semibold me-2">{letter.letter}</span><span className="text-xs text-muted-foreground">{language === 'ar' ? letter.labelAr : letter.labelEn}</span></td></tr>); })}</tbody></table></div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-border text-xs text-muted-foreground">
                  <div className="text-center"><div className="h-10 border-b border-dashed border-border mb-1.5" /><div>{language === 'ar' ? 'توقيع مدير الفرع / Principal' : 'Branch Principal Signature'}</div></div>
                  <div className="text-center"><div className="h-10 border-b border-dashed border-border mb-1.5" /><div>{language === 'ar' ? 'توقيع المرشد الأكاديمي / Advisor' : 'Academic Advisor Signature'}</div></div>
                  <div className="text-center"><div className="h-10 border-b border-dashed border-border mb-1.5" /><div>{language === 'ar' ? 'توقيع ولي الأمر / Guardian' : 'Guardian Signature'}</div></div>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>
        <TabsContent value="controlRoom">
          <ControlRoomTab />
        </TabsContent>
        <TabsContent value="lms">
          <LmsTab />
        </TabsContent>
      </Tabs>

      <Dialog open={examOpen} onOpenChange={setExamOpen}>
        <DialogContent title={editingExam ? (language === 'ar' ? 'تعديل موعد الاختبار' : 'Edit Exam') : (language === 'ar' ? 'جدولة اختبار جديد' : 'Schedule New Exam')}>
          <form onSubmit={(e) => void submitExam(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.branch}</Label><NativeSelect value={exForm.branchId} onChange={(e) => setExForm({ ...exForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{language === 'ar' ? 'الرمز' : 'Code'}</Label><Input dir="ltr" value={exForm.code} onChange={(e) => setExForm({ ...exForm, code: e.target.value.toUpperCase() })} required /></div>
              <div><Label>{language === 'ar' ? 'المادة (AR)' : 'Subject (AR)'}</Label><Input value={exForm.subjectAr} onChange={(e) => setExForm({ ...exForm, subjectAr: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'المادة (EN)' : 'Subject (EN)'}</Label><Input dir="ltr" value={exForm.subjectEn} onChange={(e) => setExForm({ ...exForm, subjectEn: e.target.value })} required /></div>
              <div><Label>{t.date}</Label><Input dir="ltr" type="date" value={exForm.date} onChange={(e) => setExForm({ ...exForm, date: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'الوقت' : 'Time'}</Label><Input dir="ltr" value={exForm.time} onChange={(e) => setExForm({ ...exForm, time: e.target.value })} required /></div>
              <div><Label>{t.academics.room}</Label><Input dir="ltr" value={exForm.room} onChange={(e) => setExForm({ ...exForm, room: e.target.value })} required /></div>
              <div><Label>{t.status}</Label><NativeSelect value={exForm.status} onChange={(e) => setExForm({ ...exForm, status: e.target.value as ExamScheduleItem['status'] })}><option value="scheduled">{examStatusLabel('scheduled')}</option><option value="grading">{examStatusLabel('grading')}</option><option value="completed">{examStatusLabel('completed')}</option></NativeSelect></div>
              <div><Label>{language === 'ar' ? 'المراقب (AR)' : 'Invigilator (AR)'}</Label><Input value={exForm.invigilatorAr} onChange={(e) => setExForm({ ...exForm, invigilatorAr: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'المراقب (EN)' : 'Invigilator (EN)'}</Label><Input dir="ltr" value={exForm.invigilatorEn} onChange={(e) => setExForm({ ...exForm, invigilatorEn: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setExamOpen(false)}>{t.cancel}</Button><Button type="submit">{editingExam ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={Boolean(deletingExam)} onOpenChange={(o) => !o && setDeletingExam(null)} title={language === 'ar' ? 'حذف موعد الاختبار' : 'Delete Exam'} description={deletingExam ? deletingExam.code : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => deletingExam && deleteExamSchedule(deletingExam.id)} />
    </div>
  );
}
