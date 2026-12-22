'use client';

import * as React from 'react';
import { Award, CheckCircle2, Download, Printer, QrCode, ShieldCheck, X } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/primitives';
import { Button } from '@/components/ui/primitives';
import type { StudentGradeSummary } from '../views/analytical-list-page-adapters';

export interface BilingualReportCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: StudentGradeSummary | null;
  organizationNameAr?: string;
  organizationNameEn?: string;
}

export function BilingualReportCardDialog({
  open,
  onOpenChange,
  summary,
  organizationNameAr = 'مجموعة منارة التعليمية',
  organizationNameEn = 'Manara Education Group',
}: BilingualReportCardDialogProps) {
  if (!summary) return null;

  const handlePrint = () => {
    window.print();
  };

  const documentSerial = `DOC-TR-${summary.academicYear.slice(0, 4)}-${summary.studentNo.replace(/\D/g, '') || '912'}`;
  const isHonors = summary.honorsEligible;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="كشف الدرجات والنتائج الأكاديمية الرسمي · Official Academic Report Card"
        className="max-w-4xl p-0 overflow-hidden bg-background"
      >
        {/* Modal Toolbar (hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-muted/40 no-print">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-primary">{documentSerial}</span>
            <span className="text-muted-foreground text-xs">·</span>
            <span className="text-xs text-muted-foreground">{summary.academicYear} · {summary.term}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={handlePrint} className="cursor-pointer">
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة المستند الرسمي (PDF)</span>
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)} className="cursor-pointer">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Official Printable Sheet Area */}
        <div className="p-6 sm:p-8 bg-card text-foreground print:p-0 print:bg-white print:text-black space-y-6">
          {/* 1. Official Header */}
          <div className="border-b-2 border-primary/80 pb-4">
            <div className="flex items-center justify-between gap-4">
              <div className="text-start space-y-0.5">
                <p className="text-xs font-bold text-muted-foreground">المملكة العربية السعودية</p>
                <p className="text-xs text-muted-foreground">وزارة التعليم</p>
                <p className="text-sm font-bold text-foreground">{organizationNameAr}</p>
                <p className="text-xs text-primary font-medium">{summary.branchNameAr}</p>
              </div>

              <div className="flex flex-col items-center text-center">
                <img
                  src="/images/manara-emblem.jpg"
                  alt="Manara Emblem"
                  className="h-16 w-16 rounded-md object-cover border border-border shadow-xs"
                />
                <span className="text-[10px] font-mono text-muted-foreground mt-1">EST. 1438H</span>
              </div>

              <div className="text-end space-y-0.5">
                <p className="text-xs font-bold text-muted-foreground" dir="ltr">Kingdom of Saudi Arabia</p>
                <p className="text-xs text-muted-foreground" dir="ltr">Ministry of Education</p>
                <p className="text-sm font-bold text-foreground" dir="ltr">{organizationNameEn}</p>
                <p className="text-xs text-primary font-medium" dir="ltr">{summary.branchNameEn}</p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border/60 text-center">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground tracking-wide">
                كشف الدرجات والنتائج الأكاديمية الرسمي
              </h2>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mt-0.5" dir="ltr">
                Official Academic Transcript & Student Grade Report
              </p>
            </div>
          </div>

          {/* 2. Student Bio & Cohort Metadata */}
          <div className="rounded-md border border-border/80 bg-muted/20 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block">اسم الطالب (عربي):</span>
              <span className="font-bold text-sm text-foreground">{summary.studentNameAr}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">Student Name (English):</span>
              <span className="font-bold text-sm text-foreground" dir="ltr">{summary.studentNameEn}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">الرقم الأكاديمي (Student #):</span>
              <span className="font-mono font-bold text-foreground" dir="ltr">{summary.studentNo}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">الهوية الوطنية / الإقامة:</span>
              <span className="font-mono font-bold text-foreground" dir="ltr">{summary.nationalId}</span>
            </div>

            <div>
              <span className="text-muted-foreground block">المرحلة والصف (Grade):</span>
              <span className="font-medium text-foreground">{summary.gradeLevel} · {summary.section}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">العام والفصل الدراسي:</span>
              <span className="font-medium text-foreground">{summary.academicYear} — {summary.term}</span>
            </div>
            <div>
              <span className="text-muted-foreground block">الترتيب في الدفعة (Rank):</span>
              <span className="font-semibold text-foreground">
                المركز {summary.classRank} من أصل {summary.cohortSize}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">نسبة الحضور التراكمية:</span>
              <span className="font-semibold text-foreground font-mono">{summary.attendanceRate}%</span>
            </div>
          </div>

          {/* Honors Banner if eligible */}
          {isHonors && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 flex items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="font-bold">
                  لوحة الشرف الأكاديمي · Dean&apos;s Honor Roll List
                </span>
                <span className="hidden sm:inline">
                  (حاصل على مرتبة الشرف لمعدل فصلي يفوق 3.75 من 4.00)
                </span>
              </div>
              <span className="font-mono font-bold text-xs" dir="ltr">GPA {summary.gpa.toFixed(2)}</span>
            </div>
          )}

          {/* 3. Detailed Courses & Grades Table */}
          <div className="rounded-md border border-border overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-muted-foreground">
                  <th className="px-3 py-2 text-start font-bold">الرمز / Code</th>
                  <th className="px-3 py-2 text-start font-bold">المقرر الدراسي / Subject</th>
                  <th className="px-2 py-2 text-center font-bold">الساعات / Cr</th>
                  <th className="px-2 py-2 text-end font-bold">أعمال / 20</th>
                  <th className="px-2 py-2 text-end font-bold">نصفي / 30</th>
                  <th className="px-2 py-2 text-end font-bold">نهائي / 50</th>
                  <th className="px-2 py-2 text-end font-bold">المجموع / 100</th>
                  <th className="px-2 py-2 text-center font-bold">التقدير</th>
                  <th className="px-2 py-2 text-end font-bold">النقاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {summary.courses.map((c) => (
                  <tr key={c.code} className="hover:bg-muted/20">
                    <td dir="ltr" className="px-3 py-2 font-mono font-medium text-primary text-start">
                      {c.code}
                    </td>
                    <td className="px-3 py-2 font-medium">
                      <div>{c.nameAr}</div>
                      <div className="text-[10px] text-muted-foreground font-normal" dir="ltr">{c.nameEn}</div>
                    </td>
                    <td dir="ltr" className="px-2 py-2 text-center font-mono">{c.creditHours}</td>
                    <td dir="ltr" className="px-2 py-2 text-end font-mono tabular-nums">{c.coursework}</td>
                    <td dir="ltr" className="px-2 py-2 text-end font-mono tabular-nums">{c.midterm}</td>
                    <td dir="ltr" className="px-2 py-2 text-end font-mono tabular-nums">{c.finalExam}</td>
                    <td dir="ltr" className="px-2 py-2 text-end font-mono font-bold tabular-nums text-foreground">
                      {c.totalScore}
                    </td>
                    <td className="px-2 py-2 text-center">
                      <span className="font-mono font-bold me-1">{c.letterGrade}</span>
                      <span className="text-[10px] text-muted-foreground">{c.evaluationAr}</span>
                    </td>
                    <td dir="ltr" className="px-2 py-2 text-end font-mono tabular-nums font-semibold">
                      {c.gradePoint.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4. Term Summary Box */}
          <div className="rounded-md border border-border p-4 bg-muted/10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="border-e border-border/80 pe-3">
              <span className="text-muted-foreground block">الساعات المكتسبة:</span>
              <span className="text-base font-bold font-mono text-foreground">{summary.totalCredits} ساعة</span>
            </div>
            <div className="border-e border-border/80 pe-3">
              <span className="text-muted-foreground block">المعدل الفصلي (Term GPA):</span>
              <span className="text-base font-extrabold font-mono text-primary" dir="ltr">{summary.gpa.toFixed(2)} / 4.00</span>
            </div>
            <div className="border-e border-border/80 pe-3">
              <span className="text-muted-foreground block">المعدل التراكمي (Cumulative):</span>
              <span className="text-base font-extrabold font-mono text-foreground" dir="ltr">{summary.cumulativeGpa.toFixed(2)} / 4.00</span>
            </div>
            <div>
              <span className="text-muted-foreground block">السلوك والمواظبة:</span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {summary.conductRatingAr} ({summary.conductRatingEn})
              </span>
            </div>
          </div>

          {/* 5. Official Verification Stamp & Signatures */}
          <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <div className="p-2 border border-border rounded-md bg-white text-black shrink-0">
                <QrCode className="h-12 w-12" />
              </div>
              <div className="space-y-0.5 text-[11px]">
                <p className="font-semibold text-foreground flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>وثيقة أكاديمية موثقة إلكترونياً</span>
                </p>
                <p>رمز التحقق الرقمي: <span className="font-mono" dir="ltr">{documentSerial}</span></p>
                <p>تاريخ الاعتماد: <span className="font-mono" dir="ltr">{new Date().toISOString().slice(0, 10)}</span></p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6 text-center w-full sm:w-auto">
              <div>
                <div className="h-8 border-b border-dashed border-border mb-1" />
                <p className="font-medium text-foreground">مدير المدرسة</p>
                <p className="text-[10px]">School Principal</p>
              </div>
              <div>
                <div className="h-8 border-b border-dashed border-border mb-1" />
                <p className="font-medium text-foreground">المسجل الأكاديمي</p>
                <p className="text-[10px]">Registrar</p>
              </div>
              <div>
                <div className="h-8 border-b border-dashed border-border mb-1" />
                <p className="font-medium text-foreground">ختم المجمع الرسمي</p>
                <p className="text-[10px]">Official Stamp</p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
