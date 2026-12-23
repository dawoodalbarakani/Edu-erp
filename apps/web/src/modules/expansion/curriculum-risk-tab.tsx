'use client';

import * as React from 'react';
import { AlertTriangle, BookOpenCheck, SlidersHorizontal } from 'lucide-react';
import {
  CURRICULUM_TEMPLATES,
  convertScoreToCurriculumGrade,
  evaluateStudentRisk,
  type CurriculumFrameworkCode,
  type EarlyWarningWeights,
  type ExpansionRiskStudent,
  type RiskTier,
} from '@manara/domain';
import { Button, Dialog, DialogContent, Input, Label, StatusText, Textarea } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

interface CurriculumRiskTabProps {
  language: 'ar' | 'en';
  activeFramework: CurriculumFrameworkCode;
  riskWeights: EarlyWarningWeights;
  riskStudents: ExpansionRiskStudent[];
  onSelectFramework: (code: CurriculumFrameworkCode) => void;
  onSaveWeights: (weights: EarlyWarningWeights) => void;
  onLogIntervention: (studentId: string, note: string) => void;
}

const TIER_TONE: Record<RiskTier, 'neutral' | 'warning' | 'danger' | 'success'> = {
  low: 'success',
  moderate: 'neutral',
  high: 'warning',
  critical: 'danger',
};

const TIER_LABEL: Record<RiskTier, { ar: string; en: string }> = {
  low: { ar: 'منخفض', en: 'Low' },
  moderate: { ar: 'متوسط', en: 'Moderate' },
  high: { ar: 'مرتفع', en: 'High' },
  critical: { ar: 'حرج', en: 'Critical' },
};

export function CurriculumRiskTab({
  language,
  activeFramework,
  riskWeights,
  riskStudents,
  onSelectFramework,
  onSaveWeights,
  onLogIntervention,
}: CurriculumRiskTabProps) {
  const isAr = language === 'ar';
  const [sampleScore, setSampleScore] = React.useState<string>('86');
  const [rulesOpen, setRulesOpen] = React.useState(false);
  const [draftWeights, setDraftWeights] = React.useState<EarlyWarningWeights>(riskWeights);
  const [noteTarget, setNoteTarget] = React.useState<ExpansionRiskStudent | null>(null);
  const [noteText, setNoteText] = React.useState('');

  const template = CURRICULUM_TEMPLATES.find((t) => t.code === activeFramework) ?? CURRICULUM_TEMPLATES[0];
  const converted = convertScoreToCurriculumGrade(Number(sampleScore) || 0, activeFramework);

  const evaluations = React.useMemo(() => {
    return riskStudents
      .map((s) => ({
        student: s,
        eval: evaluateStudentRisk(s, riskWeights),
      }))
      .sort((a, b) => b.eval.score - a.eval.score);
  }, [riskStudents, riskWeights]);

  const counts = React.useMemo(() => {
    return {
      critical: evaluations.filter((e) => e.eval.tier === 'critical').length,
      high: evaluations.filter((e) => e.eval.tier === 'high').length,
      moderate: evaluations.filter((e) => e.eval.tier === 'moderate').length,
      low: evaluations.filter((e) => e.eval.tier === 'low').length,
    };
  }, [evaluations]);

  return (
    <div className="space-y-8">
      {/* Multi-Curriculum Templates */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <BookOpenCheck className="h-4 w-4 text-primary" />
              {isAr ? 'أطر المناهج ومقاييس التقييم المتعددة' : 'Multi-Curriculum Grading Frameworks'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isAr ? 'اختر الإطار النشط لمعاينة تحويل الدرجات وتطبيقه على الشهادات.' : 'Select a framework to preview bands and live score conversion.'}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2">
            <Label htmlFor="sample-score" className="mb-0 text-xs whitespace-nowrap">
              {isAr ? 'تجربة درجة (0–100):' : 'Test score (0–100):'}
            </Label>
            <Input
              id="sample-score"
              type="number"
              min={0}
              max={100}
              value={sampleScore}
              onChange={(e) => setSampleScore(e.target.value)}
              className="h-8 w-20 font-mono tabular-nums"
            />
            <span className="font-mono text-sm font-semibold text-primary tabular-nums">
              {converted.symbol}
            </span>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {isAr ? converted.labelAr : converted.labelEn} · {converted.points}/{template.maxPoints}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-lg bg-muted p-1" role="tablist">
          {CURRICULUM_TEMPLATES.map((fw) => (
            <button
              key={fw.code}
              type="button"
              role="tab"
              aria-selected={fw.code === activeFramework}
              onClick={() => onSelectFramework(fw.code)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                fw.code === activeFramework
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isAr ? fw.nameAr : fw.nameEn}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[540px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2 text-start font-medium">{isAr ? 'الرمز' : 'Symbol'}</th>
                <th className="px-4 py-2 text-start font-medium">{isAr ? 'النطاق' : 'Score Range'}</th>
                <th className="px-4 py-2 text-start font-medium">{isAr ? 'الوصف' : 'Descriptor'}</th>
                <th className="px-4 py-2 text-end font-medium">{isAr ? 'النقاط' : 'Points'}</th>
                <th className="px-4 py-2 text-end font-medium">{isAr ? 'النتيجة' : 'Outcome'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {template.bands.map((band) => (
                <tr key={band.symbol}>
                  <td className="px-4 py-2 font-mono font-semibold text-foreground">{band.symbol}</td>
                  <td className="px-4 py-2 font-mono text-xs tabular-nums text-muted-foreground">
                    <span dir="ltr" className="inline-block">{band.minScore} – {band.maxScore}</span>
                  </td>
                  <td className="px-4 py-2 text-foreground">{isAr ? band.labelAr : band.labelEn}</td>
                  <td className="px-4 py-2 text-end font-mono tabular-nums text-foreground">{band.points}</td>
                  <td className="px-4 py-2 text-end">
                    <StatusText
                      tone={band.passing ? 'success' : 'danger'}
                      label={band.passing ? (isAr ? 'اجتياز' : 'Pass') : (isAr ? 'دون الحد' : 'Fail')}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Early Warning Risk Engine */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" />
              {isAr ? 'مؤشرات الإنذار المبكر القابلة للتفسير' : 'Explainable Early Warning Analytics'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isAr ? 'رصد استباقي مبني على أوزان الغياب وتراجع الدرجات والسلوك.' : 'Rule-based scoring across attendance, grade decline, behavior, and tasks.'}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setDraftWeights(riskWeights);
              setRulesOpen(true);
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{isAr ? 'ضبط الأوزان' : 'Configure Weights'}</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {(['critical', 'high', 'moderate', 'low'] as RiskTier[]).map((tier) => (
            <div key={tier} className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{isAr ? TIER_LABEL[tier].ar : TIER_LABEL[tier].en}</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">{counts[tier]}</p>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[740px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطالب' : 'Student'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المستوى / النقاط' : 'Tier / Score'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'العوامل المؤثرة' : 'Contributing Factors'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'خطة التدخل' : 'Intervention'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {evaluations.map(({ student, eval: ev }) => (
                <tr key={student.studentId} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{isAr ? student.nameAr : student.nameEn}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      <span dir="ltr" className="inline-block">{student.studentNo}</span> · {student.gradeLabel}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusText
                      tone={TIER_TONE[ev.tier]}
                      label={isAr ? TIER_LABEL[ev.tier].ar : TIER_LABEL[ev.tier].en}
                    />
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">{ev.score} / 100</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {ev.factors.length === 0
                      ? isAr ? 'ضمن المعدل الطبيعي' : 'Within nominal range'
                      : ev.factors.map((f) => `${isAr ? f.labelAr : f.labelEn} (${f.valueLabel})`).join(' · ')}
                  </td>
                  <td className="px-4 py-3 text-xs text-foreground max-w-[200px] truncate">
                    {student.interventionNote || <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNoteTarget(student);
                        setNoteText(student.interventionNote || '');
                      }}
                    >
                      <span>{isAr ? 'توثيق تدخل' : 'Log Action'}</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent
          className="max-w-md"
          title={isAr ? 'تعديل أوزان الإنذار المبكر' : 'Early Warning Weight Rules'}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="w-abs-thr">{isAr ? 'عتبة الغياب %' : 'Absence Threshold %'}</Label>
                <Input id="w-abs-thr" type="number" value={draftWeights.absenceThresholdPct} onChange={(e) => setDraftWeights((w) => ({ ...w, absenceThresholdPct: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" />
              </div>
              <div>
                <Label htmlFor="w-abs-wt">{isAr ? 'وزن الغياب' : 'Absence Weight'}</Label>
                <Input id="w-abs-wt" type="number" value={draftWeights.absenceWeight} onChange={(e) => setDraftWeights((w) => ({ ...w, absenceWeight: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" />
              </div>
              <div>
                <Label htmlFor="w-grd-thr">{isAr ? 'عتبة تراجع الدرجات %' : 'Grade Drop Threshold %'}</Label>
                <Input id="w-grd-thr" type="number" value={draftWeights.gradeDropThresholdPct} onChange={(e) => setDraftWeights((w) => ({ ...w, gradeDropThresholdPct: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" />
              </div>
              <div>
                <Label htmlFor="w-grd-wt">{isAr ? 'وزن الدرجات' : 'Grade Drop Weight'}</Label>
                <Input id="w-grd-wt" type="number" value={draftWeights.gradeDropWeight} onChange={(e) => setDraftWeights((w) => ({ ...w, gradeDropWeight: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRulesOpen(false)}>{isAr ? 'إلغاء' : 'Cancel'}</Button>
              <Button onClick={() => { onSaveWeights(draftWeights); setRulesOpen(false); }}>{isAr ? 'حفظ وإعادة الحساب' : 'Save & Recalculate'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(noteTarget)} onOpenChange={(open) => { if (!open) setNoteTarget(null); }}>
        <DialogContent
          className="max-w-md"
          title={
            noteTarget
              ? isAr ? `توثيق تدخل: ${noteTarget.nameAr}` : `Log Intervention: ${noteTarget.nameEn}`
              : isAr ? 'توثيق تدخل' : 'Log Intervention'
          }
        >
          {noteTarget ? (
            <div className="space-y-4">
              <div>
                <Label htmlFor="intervention-note">{isAr ? 'الإجراء المتخذ' : 'Intervention Note'}</Label>
                <Textarea
                  id="intervention-note"
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  className="mt-1"
                  placeholder={isAr ? 'مثال: جدولة اجتماع مع ولي الأمر وخطة دعم دراسي' : 'e.g. Scheduled parent conference and tutoring plan'}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setNoteTarget(null)}>{isAr ? 'إلغاء' : 'Cancel'}</Button>
                <Button
                  disabled={noteText.trim().length < 2}
                  onClick={() => {
                    onLogIntervention(noteTarget.studentId, noteText.trim());
                    setNoteTarget(null);
                  }}
                >
                  {isAr ? 'حفظ الملاحظة' : 'Save Note'}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
