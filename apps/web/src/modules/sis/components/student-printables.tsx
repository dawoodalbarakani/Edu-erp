'use client';

import * as React from 'react';
import { Award, Phone, Printer, QrCode, ShieldCheck } from 'lucide-react';
import { Button, Dialog, DialogContent, StatusText } from '@/components/ui/primitives';
import { formatNumber } from '@manara/domain';
import type { OfficialTranscriptSummary, StudentIdCardPayload } from '@manara/sis';
import { useErp } from '@/components/erp/store';
import { useCore } from '@/modules/core/hooks/use-core-store';

export function StudentIdCardDialog({
  open,
  onOpenChange,
  payload,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payload: StudentIdCardPayload | null;
}) {
  const { language, organization, theme } = useErp();
  const { getPrintTemplate } = useCore();
  const tpl = getPrintTemplate('id_card');

  if (!payload) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={language === 'ar' ? 'البطاقة الجامعية / المدرسية للطالب' : 'Official Student ID Card'}
        description={`${payload.studentNo} · ${payload.serialCode}`}
        className="max-w-lg"
      >
        <div className="space-y-4">
          <div className="relative rounded-lg border border-border bg-card overflow-hidden">
            {tpl.showWatermark ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.07] -rotate-12 select-none"
              >
                <span className="text-xl font-bold tracking-widest uppercase text-foreground">
                  {tpl.watermarkText}
                </span>
              </div>
            ) : null}

            {tpl.showOrgHeader ? (
              <div
                className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5 text-white"
                style={{ backgroundColor: tpl.accentHex || 'var(--primary)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={theme.logoUrl || '/images/manara-emblem.jpg'}
                    alt={organization.nameEn}
                    className="h-8 w-8 rounded-md object-cover border border-white/25 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {language === 'ar' ? organization.nameAr : organization.nameEn}
                    </div>
                    <div className="text-[11px] opacity-85 truncate">
                      {language === 'ar' ? payload.branchNameAr : payload.branchNameEn}
                    </div>
                  </div>
                </div>
                <span dir="ltr" className="font-mono text-[11px] font-semibold tracking-wider whitespace-nowrap shrink-0">
                  {payload.academicYear}
                </span>
              </div>
            ) : null}

            <div className="relative p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-16 w-16 rounded-lg border border-border bg-muted/60 flex items-center justify-center text-lg font-semibold text-foreground shrink-0">
                  {(language === 'ar' ? payload.nameAr : payload.nameEn)
                    .split(' ')
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-base font-semibold text-foreground truncate">
                    {language === 'ar' ? payload.nameAr : payload.nameEn}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {language === 'ar' ? payload.nameEn : payload.nameAr}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span dir="ltr" className="font-mono text-foreground font-medium whitespace-nowrap">{payload.studentNo}</span>
                    <span>·</span>
                    <span dir="ltr" className="whitespace-nowrap">{payload.gradeLevel} ({payload.section})</span>
                  </div>
                </div>
              </div>
              {tpl.showQrVerification ? (
                <div className="flex flex-col items-center justify-center rounded-md border border-border bg-muted/35 p-2.5 shrink-0">
                  <QrCode className="h-10 w-10 text-foreground" />
                  <span dir="ltr" className="mt-1 font-mono text-[10px] text-muted-foreground whitespace-nowrap">{payload.serialCode}</span>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-border bg-muted/25 px-5 py-3 text-xs">
              <div>
                <div className="text-[11px] text-muted-foreground">{language === 'ar' ? 'فصيلة الدم' : 'Blood Type'}</div>
                <div className="font-mono font-semibold text-foreground">
                  <span dir="ltr">{payload.bloodType}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">{language === 'ar' ? 'ولي الأمر' : 'Emergency Contact'}</div>
                <div className="font-medium text-foreground truncate">
                  {language === 'ar' ? payload.primaryGuardianAr : payload.primaryGuardianEn}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">{language === 'ar' ? 'هاتف الطوارئ' : 'Emergency Phone'}</div>
                <div dir="ltr" className="inline-flex items-center gap-1 font-mono text-foreground tabular-nums">
                  <Phone className="h-3 w-3 shrink-0" />
                  <span>{payload.emergencyPhone}</span>
                </div>
              </div>
            </div>
            <div className="border-t border-border px-5 py-2 text-[10px] text-muted-foreground">
              {language === 'ar' ? tpl.footerNoteAr : tpl.footerNoteEn}
            </div>
          </div>

          <div className="flex justify-end gap-2 no-print">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {language === 'ar' ? 'إغلاق' : 'Close'}
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              <span>{language === 'ar' ? 'طباعة البطاقة' : 'Print ID Card'}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function OfficialTranscriptDialog({
  open,
  onOpenChange,
  transcript,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transcript: OfficialTranscriptSummary | null;
}) {
  const { language, organization, theme } = useErp();
  const { getPrintTemplate } = useCore();
  const tpl = getPrintTemplate('transcript');

  if (!transcript) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={language === 'ar' ? 'السجل الأكاديمي الرسمي (كشف الدرجات)' : 'Official Academic Transcript'}
        description={`${transcript.student.studentNo} · ${transcript.verificationCode}`}
        className="max-w-3xl"
      >
        <div className="relative space-y-5">
          {tpl.showWatermark ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06] -rotate-12 select-none"
            >
              <span className="text-3xl font-bold tracking-widest uppercase text-foreground">
                {tpl.watermarkText}
              </span>
            </div>
          ) : null}

          {tpl.showOrgHeader ? (
            <div
              className="flex flex-wrap items-center justify-between gap-4 border-b-2 pb-4"
              style={{ borderColor: tpl.accentHex || 'var(--border)' }}
            >
              <div className="flex items-center gap-3">
                <img
                  src={theme.logoUrl || '/images/manara-emblem.jpg'}
                  alt={organization.nameEn}
                  className="h-10 w-10 rounded-md object-cover border border-border"
                />
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    {language === 'ar' ? organization.nameAr : organization.nameEn}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {transcript.branch ? (language === 'ar' ? transcript.branch.nameAr : transcript.branch.nameEn) : ''}
                    {' · '}
                    <span dir="ltr">{transcript.academicYear}</span>
                  </div>
                </div>
              </div>
              <div className="text-end">
                <StatusText
                  tone={transcript.cumulativeGpa >= 3.5 ? 'success' : 'primary'}
                  label={language === 'ar' ? transcript.standingAr : transcript.standingEn}
                />
                <div className="font-mono text-[11px] text-muted-foreground mt-0.5">
                  <span dir="ltr">{transcript.verificationCode}</span>
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs rounded-md border border-border p-3.5 bg-muted/20">
            <div>
              <div className="text-muted-foreground">{language === 'ar' ? 'اسم الطالب' : 'Student Name'}</div>
              <div className="font-semibold text-foreground mt-0.5">
                {language === 'ar' ? transcript.student.nameAr : transcript.student.nameEn}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">{language === 'ar' ? 'الرقم الطلابي' : 'Student ID'}</div>
              <div className="font-mono font-semibold text-foreground mt-0.5">
                <span dir="ltr">{transcript.student.studentNo}</span>
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">{language === 'ar' ? 'الصف والشعبة' : 'Grade / Section'}</div>
              <div className="font-medium text-foreground mt-0.5">
                <span dir="ltr">{transcript.student.gradeLevel} · {transcript.student.section}</span>
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">{language === 'ar' ? 'المعدل التراكمي' : 'Cumulative GPA'}</div>
              <div className="font-semibold text-foreground tabular-nums mt-0.5">
                {formatNumber(transcript.cumulativeGpa, language, 2)} / 4.00
              </div>
            </div>
          </div>

          {transcript.terms.length === 0 ? (
            <div className="rounded-md border border-border p-8 text-center text-sm text-muted-foreground">
              {language === 'ar' ? 'لم تُرصد درجات مسجلة لهذا الطالب بعد.' : 'No graded courses have been posted for this student yet.'}
            </div>
          ) : (
            transcript.terms.map((termBlock) => (
              <div key={termBlock.term} className="rounded-md border border-border overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40 border-b border-border text-xs">
                  <span className="font-semibold text-foreground">{termBlock.term}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {language === 'ar'
                      ? `الساعات: ${termBlock.termCredits} · معدل الفصل: ${formatNumber(termBlock.termGpa, language, 2)}`
                      : `Credits: ${termBlock.termCredits} · Term GPA: ${formatNumber(termBlock.termGpa, language, 2)}`}
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'رمز المقرر' : 'Code'}</th>
                      <th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'المادة الدراسية' : 'Subject'}</th>
                      <th className="px-4 py-2 text-end font-medium">{language === 'ar' ? 'الساعات' : 'Credits'}</th>
                      <th className="px-4 py-2 text-end font-medium">{language === 'ar' ? 'الدرجة' : 'Score'}</th>
                      <th className="px-4 py-2 text-end font-medium">{language === 'ar' ? 'التقدير' : 'Grade'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {termBlock.records.map((rec) => (
                      <tr key={rec.id}>
                        <td className="px-4 py-2 font-mono text-muted-foreground text-start whitespace-nowrap">
                          <span dir="ltr">{rec.subjectCode}</span>
                        </td>
                        <td className="px-4 py-2 text-foreground font-medium">{language === 'ar' ? rec.subjectAr : rec.subjectEn}</td>
                        <td className="px-4 py-2 text-end tabular-nums">{rec.creditHours}</td>
                        <td className="px-4 py-2 text-end tabular-nums">{formatNumber(rec.totalScore, language, 1)}</td>
                        <td className="px-4 py-2 text-end font-semibold text-foreground whitespace-nowrap">
                          <span dir="ltr">{rec.letter}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
            <div className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: tpl.accentHex || 'var(--success)' }} />
              <span>{language === 'ar' ? tpl.footerNoteAr : tpl.footerNoteEn}</span>
            </div>
            <div className="flex items-center gap-3">
              {tpl.showQrVerification ? <QrCode className="h-5 w-5 text-foreground shrink-0" /> : null}
              <div className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Award className="h-4 w-4 text-primary shrink-0" />
                <span>{language === 'ar' ? `إجمالي الساعات: ${transcript.totalCredits}` : `Total Credits: ${transcript.totalCredits}`}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 no-print">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {language === 'ar' ? 'إغلاق' : 'Close'}
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              <span>{language === 'ar' ? 'طباعة السجل الأكاديمي' : 'Print Official Transcript'}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
