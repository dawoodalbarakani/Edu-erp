'use client';

import * as React from 'react';
import { Printer } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { calculateGradeTotal, calculateLetterGrade, calculateWeightedGpa, filterByBranch, formatNumber } from '@/lib/erp/domain';
import { useErp } from '../store';

export function ExamsView() {
  const { language, t, organization, students, grades, examSchedule, selectedBranchId, updateGradeScore } = useErp();
  const scopedStudents = React.useMemo(() => filterByBranch(students, selectedBranchId), [selectedBranchId, students]);
  const [reportStudentId, setReportStudentId] = React.useState(scopedStudents[0]?.id || 'stu-001');
  const activeReportStudent = scopedStudents.find((s) => s.id === reportStudentId) || scopedStudents[0] || students[0];
  const scopedGrades = React.useMemo(() => filterByBranch(grades, selectedBranchId), [grades, selectedBranchId]);
  const scopedSchedule = React.useMemo(() => filterByBranch(examSchedule, selectedBranchId), [examSchedule, selectedBranchId]);
  const reportGrades = React.useMemo(() => (activeReportStudent ? grades.filter((g) => g.studentId === activeReportStudent.id) : []), [activeReportStudent, grades]);
  const reportGpa = React.useMemo(() => calculateWeightedGpa(reportGrades), [reportGrades]);
  const studentName = (studentId: string) => { const s = students.find((i) => i.id === studentId); return s ? (language === 'ar' ? s.nameAr : s.nameEn) : studentId; };

  return (
    <div className="space-y-6">
      <PageHeader title={t.exams.title} subtitle={t.exams.subtitle} />
      <Tabs defaultValue="scores">
        <TabsList className="no-print"><TabsTrigger value="scores">{t.exams.tabScores}</TabsTrigger><TabsTrigger value="schedule">{t.exams.tabSchedule}</TabsTrigger><TabsTrigger value="reportCard">{t.exams.tabReportCard}</TabsTrigger></TabsList>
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
        <TabsContent value="schedule">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الرمز' : 'Code'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المادة' : 'Subject'}</th><th className="px-4 py-2.5 text-start font-medium">{t.date}</th><th className="px-4 py-2.5 text-start font-medium">{t.academics.room}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المراقب' : 'Invigilator'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedSchedule.map((ex) => (<tr key={ex.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{ex.code}</td><td className="px-4 py-3 font-medium">{language === 'ar' ? ex.subjectAr : ex.subjectEn}</td><td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{ex.date} · {ex.time}</td><td dir="ltr" className="px-4 py-3 text-xs text-start">{ex.room}</td><td className="px-4 py-3 text-xs text-muted-foreground">{language === 'ar' ? ex.invigilatorAr : ex.invigilatorEn}</td><td className="px-4 py-3"><StatusText tone={ex.status === 'completed' ? 'success' : ex.status === 'grading' ? 'warning' : 'primary'} label={ex.status} /></td></tr>))}</tbody>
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
                <div className="flex items-center gap-3"><img src="/images/manara-emblem.jpg" alt={organization.nameEn} className="h-10 w-10 rounded-md object-cover border border-border" /><div><CardTitle>{language === 'ar' ? organization.nameAr : organization.nameEn}</CardTitle><p className="text-xs text-muted-foreground">{t.exams.tabReportCard} · <span dir="ltr">{organization.academicYear}</span></p></div></div>
                <div className="text-end"><div className="text-xs text-muted-foreground">{t.exams.gpaLabel}</div><div className="text-2xl font-semibold text-primary tabular-nums">{formatNumber(reportGpa, language, 2)} / 4.00</div></div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm border-b border-border pb-4">
                  <div><div className="text-xs text-muted-foreground">{t.students.name}</div><div className="font-semibold mt-0.5">{language === 'ar' ? activeReportStudent.nameAr : activeReportStudent.nameEn}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t.students.studentNo}</div><div dir="ltr" className="font-mono mt-0.5 text-start">{activeReportStudent.studentNo}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t.students.grade}</div><div dir="ltr" className="mt-0.5 text-start">{activeReportStudent.gradeLevel} · {activeReportStudent.section}</div></div>
                </div>
                {reportGrades.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">{t.noData}</p> : (
                  <div className="overflow-x-auto"><table className="w-full text-sm border-collapse"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'المقرر' : 'Subject'}</th><th className="px-3 py-2 text-end font-medium">{t.academics.creditHours}</th><th className="px-3 py-2 text-end font-medium">{t.exams.totalScore}</th><th className="px-4 py-2 text-start font-medium">{t.exams.gradeLetter}</th></tr></thead><tbody className="divide-y divide-border">{reportGrades.map((g) => { const total = calculateGradeTotal(g); const letter = calculateLetterGrade(total); return (<tr key={g.id}><td className="px-4 py-2.5 font-medium">{language === 'ar' ? g.subjectAr : g.subjectEn}</td><td className="px-3 py-2.5 text-end tabular-nums">{formatNumber(g.creditHours, language)}</td><td className="px-3 py-2.5 text-end font-semibold tabular-nums">{formatNumber(total, language, 1)}</td><td className="px-4 py-2.5"><span dir="ltr" className="font-mono font-semibold me-2">{letter.letter}</span><span className="text-xs text-muted-foreground">{language === 'ar' ? letter.labelAr : letter.labelEn}</span></td></tr>); })}</tbody></table></div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}
