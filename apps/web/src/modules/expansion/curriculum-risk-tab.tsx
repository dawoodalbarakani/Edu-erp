'use client';

import * as React from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CURRICULUM_TEMPLATES,
  DEFAULT_EARLY_WARNING_WEIGHTS,
  buildEarlyWarningCsv,
  computeEarlyWarningSummary,
  convertScoreToCurriculumGrade,
  evaluateStudentRisk,
  type CurriculumFrameworkCode,
  type EarlyWarningWeights,
  type ExpansionRiskStudent,
  type InterventionActionType,
  type RiskTier,
  type StudentTrendPoint,
} from '@manara/domain';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
  Textarea,
} from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { downloadUtf8Csv, exportStructuredTablePdf } from './tabular-report-export';

interface CurriculumRiskTabProps {
  language: 'ar' | 'en';
  activeFramework: CurriculumFrameworkCode;
  riskWeights: EarlyWarningWeights;
  riskStudents: ExpansionRiskStudent[];
  onSelectFramework: (code: CurriculumFrameworkCode) => void;
  onSaveWeights: (weights: EarlyWarningWeights) => void;
  onLogIntervention: (
    studentId: string,
    note: string,
    meta?: { actionType: InterventionActionType; owner: string; followUpDate?: string | null }
  ) => void;
  onToggleInterventionStatus?: (studentId: string, interventionId: string) => void;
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

const ACTION_TYPE_LABELS: Record<InterventionActionType, { ar: string; en: string }> = {
  guardian_call: { ar: 'تواصل مع ولي الأمر', en: 'Guardian Call' },
  counseling: { ar: 'إرشاد طلابي', en: 'Counseling' },
  tutoring: { ar: 'دعم دراسي', en: 'Tutoring' },
  attendance_plan: { ar: 'خطة انضباط وحضور', en: 'Attendance Plan' },
  note: { ar: 'ملاحظة متابعة', en: 'Follow-Up Note' },
};

const SHORT_FRAMEWORK_LABELS: Record<CurriculumFrameworkCode, { ar: string; en: string }> = {
  national_sa: { ar: 'المنهج الوطني', en: 'National (SA)' },
  ib_dp: { ar: 'الدبلوم الدولي IB', en: 'IB Diploma (DP)' },
  ib_myp: { ar: 'السنوات المتوسطة MYP', en: 'IB MYP' },
  cambridge_igcse: { ar: 'كامبريدج IGCSE', en: 'Cambridge IGCSE' },
  cambridge_alevel: { ar: 'كامبريدج A-Level', en: 'Cambridge A-Level' },
  us_gpa: { ar: 'النظام الأمريكي GPA', en: 'US GPA / AP' },
};

function TrendSparkline({
  points,
  isAr,
}: {
  points: StudentTrendPoint[];
  isAr: boolean;
}) {
  if (!points || points.length < 2) {
    return (
      <p className="py-4 text-center text-xs text-muted-foreground">
        {isAr ? 'لا تتوفر بيانات زمنية كافية.' : 'Insufficient weekly trend data.'}
      </p>
    );
  }
  const w = 440;
  const h = 132;
  const padX = 28;
  const padY = 18;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const toX = (i: number) => padX + (i / (points.length - 1)) * innerW;
  const normY = (pct: number) => {
    const clamped = Math.max(40, Math.min(100, pct));
    return padY + ((100 - clamped) / 60) * innerH;
  };

  const attPath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${normY(p.attendancePct).toFixed(1)}`).join(' ');
  const scorePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${normY(p.avgScore).toFixed(1)}`).join(' ');

  return (
    <div className="space-y-2">
      <div dir="ltr">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 rounded-md border border-border bg-muted/20" role="img" aria-label="Weekly attendance and grade trend">
        {[100, 80, 60, 40].map((tick) => {
          const y = normY(tick);
          return (
            <g key={tick}>
              <line x1={padX} y1={y} x2={w - padX} y2={y} stroke="currentColor" className="text-border" strokeDasharray="3 3" strokeWidth="1" />
              <text x={padX - 6} y={y + 3} textAnchor="end" className="fill-muted-foreground text-[9px] font-mono">
                {tick}%
              </text>
            </g>
          );
        })}
        <path d={attPath} fill="none" stroke="var(--primary)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d={scorePath} fill="none" stroke="var(--warning)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={p.label}>
            <circle cx={toX(i)} cy={normY(p.attendancePct)} r="3.2" fill="var(--primary)" />
            <circle cx={toX(i)} cy={normY(p.avgScore)} r="3.2" fill="var(--warning)" />
            <text x={toX(i)} y={h - 4} textAnchor="middle" className="fill-muted-foreground text-[9px] font-mono">
              {p.label}
            </text>
          </g>
        ))}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-4 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" />
          {isAr ? 'نسبة الحضور %' : 'Attendance %'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-warning" />
          {isAr ? 'المعدل الدراسي %' : 'Grade Average %'}
        </span>
      </div>
    </div>
  );
}

export function CurriculumRiskTab({
  language,
  activeFramework,
  riskWeights,
  riskStudents,
  onSelectFramework,
  onSaveWeights,
  onLogIntervention,
  onToggleInterventionStatus,
}: CurriculumRiskTabProps) {
  const isAr = language === 'ar';
  const [sampleScore, setSampleScore] = React.useState<string>('86');
  const [rulesOpen, setRulesOpen] = React.useState(false);
  const [draftWeights, setDraftWeights] = React.useState<EarlyWarningWeights>(riskWeights);

  const [tierFilter, setTierFilter] = React.useState<'all' | RiskTier>('all');
  const [actionFilter, setActionFilter] = React.useState<'all' | 'needs_action' | 'intervened'>('all');
  const [studentQuery, setStudentQuery] = React.useState('');

  const [inspectId, setInspectId] = React.useState<string | null>(null);
  const [noteTarget, setNoteTarget] = React.useState<ExpansionRiskStudent | null>(null);
  const [noteText, setNoteText] = React.useState('');
  const [actionType, setActionType] = React.useState<InterventionActionType>('guardian_call');
  const [ownerName, setOwnerName] = React.useState('');
  const [followUpDate, setFollowUpDate] = React.useState('2026-12-28');

  const template = CURRICULUM_TEMPLATES.find((t) => t.code === activeFramework) ?? CURRICULUM_TEMPLATES[0];
  const numericSample = Number(sampleScore) || 0;
  const converted = convertScoreToCurriculumGrade(numericSample, activeFramework);

  const cohortSummary = React.useMemo(
    () => computeEarlyWarningSummary(riskStudents, riskWeights),
    [riskStudents, riskWeights]
  );

  const evaluations = React.useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return riskStudents
      .map((s) => ({
        student: s,
        eval: evaluateStudentRisk(s, riskWeights),
        estScore: Math.max(0, Math.min(100, Math.round(s.currentAvgScore ?? 92 - s.gradeDropPct))),
        hasIntervention: Boolean(
          (s.interventionNote && s.interventionNote.trim().length > 0) ||
          (s.interventionHistory && s.interventionHistory.length > 0)
        ),
      }))
      .filter((row) => {
        if (tierFilter !== 'all' && row.eval.tier !== tierFilter) return false;
        if (actionFilter === 'needs_action' && row.hasIntervention) return false;
        if (actionFilter === 'intervened' && !row.hasIntervention) return false;
        if (!q) return true;
        return (
          row.student.nameEn.toLowerCase().includes(q) ||
          row.student.nameAr.includes(q) ||
          row.student.studentNo.toLowerCase().includes(q) ||
          row.student.gradeLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.eval.score - a.eval.score);
  }, [riskStudents, riskWeights, tierFilter, actionFilter, studentQuery]);

  const inspectedStudent = React.useMemo(
    () => riskStudents.find((s) => s.studentId === inspectId) ?? null,
    [riskStudents, inspectId]
  );
  const inspectedEval = React.useMemo(
    () => (inspectedStudent ? evaluateStudentRisk(inspectedStudent, riskWeights) : null),
    [inspectedStudent, riskWeights]
  );

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filteredStudents = evaluations.map((e) => e.student);
    const csv = buildEarlyWarningCsv(filteredStudents, riskWeights, activeFramework, language);
    downloadUtf8Csv(`early-warning-report-${dateStamp}.csv`, csv);
    toast.success(
      isAr
        ? `تم تصدير تقرير الإنذار المبكر (${filteredStudents.length} طلاب).`
        : `Exported early warning report (${filteredStudents.length} students) to CSV.`
    );
  };

  const handleExportPdf = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const rows = evaluations.map(({ student, eval: ev, estScore }) => {
      const band = convertScoreToCurriculumGrade(estScore, activeFramework);
      const factorsSummary =
        ev.factors.length === 0
          ? isAr ? 'ضمن المعدل' : 'Nominal'
          : ev.factors.map((f) => `${isAr ? f.labelAr : f.labelEn} (${f.valueLabel})`).join(' · ');
      const latestNote =
        student.interventionHistory && student.interventionHistory.length > 0
          ? student.interventionHistory[0].note
          : student.interventionNote || '—';
      return [
        isAr ? student.nameAr : student.nameEn,
        student.studentNo,
        student.gradeLabel,
        `${ev.score}/100 (${isAr ? TIER_LABEL[ev.tier].ar : TIER_LABEL[ev.tier].en})`,
        `${estScore}% (${band.symbol})`,
        factorsSummary,
        latestNote,
      ];
    });

    const filename = exportStructuredTablePdf({
      filename: `early-warning-report-${dateStamp}.pdf`,
      language,
      orientation: 'landscape',
      titleAr: 'تقرير الإنذار المبكر وتحويل المناهج',
      titleEn: 'Manara ERP — Early Warning Risk Report',
      subtitleAr: `الإطار: ${template.nameAr} · متوسط المخاطر: ${cohortSummary.avgScore}/100`,
      subtitleEn: `Framework: ${template.nameEn} | Avg Risk Score: ${cohortSummary.avgScore}/100`,
      footerAr: 'نظام منارة للتحليلات التربوية والإنذار المبكر',
      footerEn: 'Confidential — Manara School ERP Early Warning Analytics',
      kpis: [
        { labelAr: 'الحالات الحرجة', labelEn: 'Critical', value: String(cohortSummary.critical) },
        { labelAr: 'المرتفعة', labelEn: 'High Risk', value: String(cohortSummary.high) },
        { labelAr: 'متوسط الخطورة', labelEn: 'Avg Risk Score', value: `${cohortSummary.avgScore}/100` },
        { labelAr: 'بلا تدخل (حرج/مرتفع)', labelEn: 'Unaddressed At-Risk', value: String(cohortSummary.unaddressedAtRisk) },
      ],
      columns: [
        { labelAr: 'الطالب', labelEn: 'Student', widthWeight: 18 },
        { labelAr: 'الرقم الأكاديمي', labelEn: 'Student No', widthWeight: 14 },
        { labelAr: 'الصف', labelEn: 'Grade', widthWeight: 10 },
        { labelAr: 'المستوى / النقاط', labelEn: 'Risk / Tier', widthWeight: 15 },
        { labelAr: 'المتوسط / الرمز', labelEn: 'Score / Band', widthWeight: 12 },
        { labelAr: 'العوامل المؤثرة', labelEn: 'Factors', widthWeight: 18 },
        { labelAr: 'آخر تدخل', labelEn: 'Intervention', widthWeight: 13 },
      ],
      rows,
    });
    toast.success(isAr ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`);
  };

  return (
    <div className="space-y-8">
      {/* Multi-Curriculum Templates */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <BookOpenCheck className="h-4 w-4 text-primary" />
              {isAr ? 'أطر المناهج ومقاييس التقييم المتعددة' : 'Multi-Curriculum Grading Frameworks'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isAr
                ? 'معاينة فورية لتحويل الدرجات عبر 6 أنظمة تقييم وطنية ودولية.'
                : 'Preview score bands and convert grades live across 6 national and international frameworks.'}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2 shadow-[var(--shadow-surface)]">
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
              dir="ltr"
            />
            <span className="font-mono text-sm font-semibold text-primary tabular-nums" dir="ltr">
              {converted.symbol}
            </span>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {isAr ? converted.labelAr : converted.labelEn} · <span dir="ltr" className="font-mono">{converted.points}/{template.maxPoints}</span>
            </span>
          </div>
        </div>

        {/* Cross-framework instant comparison strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {CURRICULUM_TEMPLATES.map((fw) => {
            const band = convertScoreToCurriculumGrade(numericSample, fw.code);
            const active = fw.code === activeFramework;
            return (
              <button
                key={fw.code}
                type="button"
                onClick={() => onSelectFramework(fw.code)}
                className={cn(
                  'rounded-lg border p-3 text-start transition-colors cursor-pointer',
                  active
                    ? 'border-primary bg-accent/50 shadow-[var(--shadow-surface)]'
                    : 'border-border bg-card hover:bg-muted/40'
                )}
              >
                <p className="text-[11px] font-medium text-muted-foreground truncate">
                  {isAr ? SHORT_FRAMEWORK_LABELS[fw.code].ar : SHORT_FRAMEWORK_LABELS[fw.code].en}
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span className="font-mono text-lg font-semibold tabular-nums text-foreground" dir="ltr">
                    {band.symbol}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground tabular-nums" dir="ltr">
                    {band.points}/{fw.maxPoints}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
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
                  <td className="px-4 py-2 font-mono font-semibold text-foreground" dir="ltr">{band.symbol}</td>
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" />
              {isAr ? 'مؤشرات الإنذار المبكر القابلة للتفسير' : 'Explainable Early Warning Analytics'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isAr
                ? 'تحليل استباقي بالأوزان القابلة للضبط مع سجل زمني للحضور والدرجات وخطط التدخل.'
                : 'Rule-based scoring across attendance, grades, behavior, and tasks with trend history and intervention logs.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            <Button size="sm" variant="outline" onClick={handleExportCsv}>
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
            </Button>
            <Button size="sm" onClick={handleExportPdf}>
              <FileText className="h-3.5 w-3.5" />
              <span>{isAr ? 'تصدير PDF' : 'Export PDF'}</span>
            </Button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {(['critical', 'high', 'moderate', 'low'] as RiskTier[]).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter((prev) => (prev === tier ? 'all' : tier))}
              className={cn(
                'rounded-lg border p-3.5 text-start transition-colors cursor-pointer',
                tierFilter === tier ? 'border-primary bg-accent/40' : 'border-border bg-card hover:bg-muted/30'
              )}
            >
              <p className="text-xs text-muted-foreground">{isAr ? TIER_LABEL[tier].ar : TIER_LABEL[tier].en}</p>
              <p className={cn(
                'mt-1 font-mono text-2xl font-semibold tabular-nums',
                tier === 'critical' ? 'text-danger' : tier === 'high' ? 'text-warning' : tier === 'low' ? 'text-success' : 'text-foreground'
              )}>
                {cohortSummary[tier]}
              </p>
            </button>
          ))}
          <div className="rounded-lg border border-border bg-card p-3.5 shadow-[var(--shadow-surface)]">
            <p className="text-xs text-muted-foreground">{isAr ? 'متوسط الخطورة' : 'Avg Score'}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
              {cohortSummary.avgScore}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-3.5 shadow-[var(--shadow-surface)]">
            <p className="text-xs text-muted-foreground">{isAr ? 'بانتظار التدخل' : 'Unaddressed'}</p>
            <p className={cn(
              'mt-1 font-mono text-2xl font-semibold tabular-nums',
              cohortSummary.unaddressedAtRisk > 0 ? 'text-danger' : 'text-success'
            )}>
              {cohortSummary.unaddressedAtRisk}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1 overflow-x-auto" role="group" aria-label={isAr ? 'تصفية مستوى الخطورة' : 'Filter risk tier'}>
            {(['all', 'critical', 'high', 'moderate', 'low'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  tierFilter === tier ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tier === 'all' ? (isAr ? 'الكل' : 'All') : isAr ? TIER_LABEL[tier].ar : TIER_LABEL[tier].en}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect
              aria-label={isAr ? 'حالة التدخل' : 'Intervention status'}
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value as 'all' | 'needs_action' | 'intervened')}
              className="h-9 w-40 text-xs"
            >
              <option value="all">{isAr ? 'كل الحالات' : 'All Actions'}</option>
              <option value="needs_action">{isAr ? 'بلا خطة تدخل' : 'Needs Action'}</option>
              <option value="intervened">{isAr ? 'لديه خطة تدخل' : 'Has Intervention'}</option>
            </NativeSelect>
            <div className="relative w-52">
              <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder={isAr ? 'بحث باسم الطالب أو رقمه...' : 'Search student or ID...'}
                className="h-9 ps-8 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطالب' : 'Student'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'درجة الخطورة' : 'Risk Score'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المعدل / التقدير' : 'Est. Grade'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'العوامل المؤثرة' : 'Contributing Factors'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التدخل' : 'Intervention'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {evaluations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-muted-foreground">
                    {isAr ? 'لا يوجد طلاب مطابقون للتصفية.' : 'No students match the active filter.'}
                  </td>
                </tr>
              ) : (
                evaluations.map(({ student, eval: ev, estScore }) => {
                  const band = convertScoreToCurriculumGrade(estScore, activeFramework);
                  const latestHistory = student.interventionHistory?.[0] ?? null;
                  const noteDisplay = latestHistory?.note || student.interventionNote || null;
                  return (
                    <tr key={student.studentId} className="hover:bg-muted/25 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{isAr ? student.nameAr : student.nameEn}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          <span dir="ltr" className="inline-block">{student.studentNo}</span> · {student.gradeLabel}
                        </p>
                      </td>
                      <td className="px-4 py-3 min-w-[145px]">
                        <div className="flex items-center justify-between gap-2">
                          <StatusText
                            tone={TIER_TONE[ev.tier]}
                            label={isAr ? TIER_LABEL[ev.tier].ar : TIER_LABEL[ev.tier].en}
                          />
                          <span dir="ltr" className="font-mono text-xs font-semibold tabular-nums text-foreground">
                            {ev.score}/100
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              'h-full transition-transform duration-200 ltr:origin-left rtl:origin-right',
                              ev.tier === 'critical'
                                ? 'bg-danger'
                                : ev.tier === 'high'
                                  ? 'bg-warning'
                                  : ev.tier === 'moderate'
                                    ? 'bg-primary'
                                    : 'bg-success'
                            )}
                            style={{ transform: `scaleX(${Math.max(0.03, ev.score / 100)})` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        <span className="font-semibold text-foreground" dir="ltr">{band.symbol}</span>
                        <span className="ms-1.5 text-muted-foreground" dir="ltr">({estScore}%)</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-[230px]">
                        {ev.factors.length === 0
                          ? isAr ? 'ضمن المعدل الطبيعي' : 'Within nominal range'
                          : ev.factors.map((f) => `${isAr ? f.labelAr : f.labelEn} (${f.valueLabel})`).join(' · ')}
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground max-w-[190px]">
                        {noteDisplay ? (
                          <div className="space-y-0.5">
                            <p className="truncate">{noteDisplay}</p>
                            {student.interventionHistory && student.interventionHistory.length > 0 ? (
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {isAr
                                  ? `${student.interventionHistory.length} إجراءات مسجّلة`
                                  : `${student.interventionHistory.length} logged action(s)`}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setInspectId(student.studentId)}
                          >
                            <Activity className="h-3.5 w-3.5" />
                            <span>{isAr ? 'تحليل' : 'Inspect'}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant={ev.tier === 'critical' || ev.tier === 'high' ? 'default' : 'outline'}
                            onClick={() => {
                              setNoteTarget(student);
                              setNoteText('');
                              setActionType('guardian_call');
                              setOwnerName(isAr ? 'المرشد الطلابي' : 'Student Counselor');
                              setFollowUpDate('2026-12-28');
                            }}
                          >
                            <span>{isAr ? 'تدخل' : 'Log Action'}</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Student Risk Explainability & History Modal */}
      <Dialog open={Boolean(inspectedStudent)} onOpenChange={(open) => { if (!open) setInspectId(null); }}>
        <DialogContent
          className="max-w-2xl"
          title={
            inspectedStudent
              ? isAr
                ? `ملف الإنذار المبكر: ${inspectedStudent.nameAr}`
                : `Risk Explainability: ${inspectedStudent.nameEn}`
              : ''
          }
          description={
            inspectedStudent && inspectedEval
              ? `${inspectedStudent.studentNo} · ${inspectedStudent.gradeLabel} · ${inspectedEval.score}/100 (${isAr ? TIER_LABEL[inspectedEval.tier].ar : TIER_LABEL[inspectedEval.tier].en})`
              : undefined
          }
        >
          {inspectedStudent && inspectedEval ? (
            <div className="space-y-5 max-h-[75vh] overflow-y-auto pe-1">
              {/* Factor breakdown bars */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold text-foreground">
                  {isAr ? 'تفسير مساهمة العوامل في درجة الخطورة' : 'Risk Factor Contribution Breakdown'}
                </h4>
                {inspectedEval.factors.length === 0 ? (
                  <p className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                    {isAr ? 'لا توجد مؤشرات خطر تتجاوز العتبات المعتمدة حالياً.' : 'No risk factors currently exceed configured thresholds.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {inspectedEval.factors.map((f) => (
                      <div key={f.code} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-foreground font-medium">
                            {isAr ? f.labelAr : f.labelEn}{' '}
                            <span dir="ltr" className="font-mono text-muted-foreground font-normal">({f.valueLabel})</span>
                          </span>
                          <span dir="ltr" className="font-mono font-semibold text-foreground tabular-nums">
                            +{f.contribution} pts
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full bg-warning transition-transform duration-200 ltr:origin-left rtl:origin-right"
                            style={{ transform: `scaleX(${Math.min(1, f.contribution / 40)})` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Trend Chart */}
              <div className="space-y-2 border-t border-border pt-4">
                <h4 className="text-xs font-semibold text-foreground">
                  {isAr ? 'الاتجاه الأسبوعي (آخر 5 أسابيع)' : '5-Week Attendance & Grade Trend'}
                </h4>
                <TrendSparkline points={inspectedStudent.trendHistory ?? []} isAr={isAr} />
              </div>

              {/* Intervention History */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-foreground">
                    {isAr ? 'سجل خطط التدخل والمتابعة' : 'Intervention History Timeline'}
                  </h4>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNoteTarget(inspectedStudent);
                      setNoteText('');
                      setActionType('guardian_call');
                      setOwnerName(isAr ? 'المرشد الطلابي' : 'Student Counselor');
                      setFollowUpDate('2026-12-28');
                    }}
                  >
                    {isAr ? 'إضافة إجراء' : 'Add Action'}
                  </Button>
                </div>
                {!inspectedStudent.interventionHistory || inspectedStudent.interventionHistory.length === 0 ? (
                  <p className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                    {isAr ? 'لم يتم تسجيل إجراءات تدخل بعد.' : 'No intervention actions logged yet.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {inspectedStudent.interventionHistory.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 p-3 text-xs">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {isAr ? ACTION_TYPE_LABELS[item.actionType].ar : ACTION_TYPE_LABELS[item.actionType].en}
                            </span>
                            <StatusText
                              tone={item.status === 'completed' ? 'success' : 'warning'}
                              label={item.status === 'completed' ? (isAr ? 'مكتمل' : 'Completed') : (isAr ? 'مفتوح' : 'Open')}
                            />
                          </div>
                          <p className="text-foreground">{item.note}</p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {item.owner} · <span dir="ltr" className="font-mono">{item.createdAt.slice(0, 10)}</span>
                            {item.followUpDate ? (
                              <>
                                {' '}· {isAr ? 'متابعة:' : 'Follow-up:'}{' '}
                                <span dir="ltr" className="font-mono">{item.followUpDate}</span>
                              </>
                            ) : null}
                          </p>
                        </div>
                        {onToggleInterventionStatus ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onToggleInterventionStatus(inspectedStudent.studentId, item.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>
                              {item.status === 'completed'
                                ? isAr ? 'إعادة فتح' : 'Reopen'
                                : isAr ? 'إتمام' : 'Mark Done'}
                            </span>
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Configure ALL 7 Early Warning Weights */}
      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent
          className="max-w-lg"
          title={isAr ? 'تعديل أوزان الإنذار المبكر' : 'Early Warning Weight Rules'}
          description={
            isAr
              ? 'اضبط العتبات والأوزان السبعة ليتم إعادة احتساب درجات خطورة جميع الطلاب فوراً.'
              : 'Adjust all 7 scoring thresholds and weights to immediately recalculate cohort risk.'
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="w-abs-thr">{isAr ? 'عتبة الغياب %' : 'Absence Threshold %'}</Label>
                <Input id="w-abs-thr" type="number" min={1} max={100} value={draftWeights.absenceThresholdPct} onChange={(e) => setDraftWeights((w) => ({ ...w, absenceThresholdPct: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" dir="ltr" />
              </div>
              <div>
                <Label htmlFor="w-abs-wt">{isAr ? 'وزن الغياب' : 'Absence Weight'}</Label>
                <Input id="w-abs-wt" type="number" min={0} max={100} value={draftWeights.absenceWeight} onChange={(e) => setDraftWeights((w) => ({ ...w, absenceWeight: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" dir="ltr" />
              </div>
              <div>
                <Label htmlFor="w-con-wt">{isAr ? 'وزن الغياب المتواصل' : 'Consecutive Absence Weight'}</Label>
                <Input id="w-con-wt" type="number" min={0} max={100} value={draftWeights.consecutiveAbsenceWeight} onChange={(e) => setDraftWeights((w) => ({ ...w, consecutiveAbsenceWeight: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" dir="ltr" />
              </div>
              <div>
                <Label htmlFor="w-grd-thr">{isAr ? 'عتبة تراجع الدرجات %' : 'Grade Drop Threshold %'}</Label>
                <Input id="w-grd-thr" type="number" min={1} max={100} value={draftWeights.gradeDropThresholdPct} onChange={(e) => setDraftWeights((w) => ({ ...w, gradeDropThresholdPct: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" dir="ltr" />
              </div>
              <div>
                <Label htmlFor="w-grd-wt">{isAr ? 'وزن تراجع الدرجات' : 'Grade Drop Weight'}</Label>
                <Input id="w-grd-wt" type="number" min={0} max={100} value={draftWeights.gradeDropWeight} onChange={(e) => setDraftWeights((w) => ({ ...w, gradeDropWeight: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" dir="ltr" />
              </div>
              <div>
                <Label htmlFor="w-beh-wt">{isAr ? 'وزن الملاحظات السلوكية' : 'Behavior Incident Weight'}</Label>
                <Input id="w-beh-wt" type="number" min={0} max={100} value={draftWeights.behaviorIncidentWeight} onChange={(e) => setDraftWeights((w) => ({ ...w, behaviorIncidentWeight: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" dir="ltr" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="w-tsk-wt">{isAr ? 'وزن الواجبات المتأخرة' : 'Missing Tasks Weight'}</Label>
                <Input id="w-tsk-wt" type="number" min={0} max={100} value={draftWeights.missingTaskWeight} onChange={(e) => setDraftWeights((w) => ({ ...w, missingTaskWeight: Number(e.target.value) }))} className="mt-1 font-mono tabular-nums" dir="ltr" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDraftWeights({ ...DEFAULT_EARLY_WARNING_WEIGHTS })}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setRulesOpen(false)}>{isAr ? 'إلغاء' : 'Cancel'}</Button>
                <Button onClick={() => { onSaveWeights(draftWeights); setRulesOpen(false); }}>
                  {isAr ? 'حفظ وإعادة الحساب' : 'Save & Recalculate'}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Log Intervention Modal */}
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="int-type">{isAr ? 'نوع الإجراء' : 'Action Type'}</Label>
                  <NativeSelect
                    id="int-type"
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value as InterventionActionType)}
                    className="mt-1"
                  >
                    {(Object.keys(ACTION_TYPE_LABELS) as InterventionActionType[]).map((key) => (
                      <option key={key} value={key}>
                        {isAr ? ACTION_TYPE_LABELS[key].ar : ACTION_TYPE_LABELS[key].en}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="int-follow">{isAr ? 'تاريخ المتابعة' : 'Follow-Up Date'}</Label>
                  <Input
                    id="int-follow"
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="mt-1 font-mono"
                    dir="ltr"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="int-owner">{isAr ? 'المسؤول عن المتابعة' : 'Assigned Owner'}</Label>
                <Input
                  id="int-owner"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="mt-1"
                />
              </div>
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
                    onLogIntervention(noteTarget.studentId, noteText.trim(), {
                      actionType,
                      owner: ownerName.trim() || (isAr ? 'المرشد الطلابي' : 'Student Counselor'),
                      followUpDate: followUpDate || null,
                    });
                    setNoteTarget(null);
                  }}
                >
                  {isAr ? 'حفظ الإجراء' : 'Save Action'}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
