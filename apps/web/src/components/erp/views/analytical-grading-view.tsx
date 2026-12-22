'use client';

import * as React from 'react';
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  GraduationCap,
  Layers,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import {
  AnalyticalListPage,
  type AnalyticalKPITagItem,
  type AnalyticalVisualFilterGroup,
  type AnalyticalViewMode,
  type AnalyticalChartType,
  type FilterDisplayMode,
  clearAllAnalyticalFilters,
  createInitialAnalyticalState,
  resolveActiveFilterCount,
  selectVisualFilterSegment,
  toggleFilterDisplayMode,
} from '@manara/ui';
import { Button, Input, NativeSelect, StatusText } from '@/components/ui/primitives';
import { useErp } from '../store';
import {
  aggregateStudentGradeSummaries,
  computeAnalyticalKpiStats,
  computeVisualFilterDataset,
  filterStudentGradeSummaries,
  type AnalyticalCohortFilter,
  type GradeBand,
  type StudentGradeSummary,
} from './analytical-list-page-adapters';
import { BilingualReportCardDialog } from '../documents/bilingual-report-card-dialog';
import { BilingualFeeStatementDialog } from '../documents/bilingual-fee-statement-dialog';

export function AnalyticalGradingView() {
  const {
    language,
    students,
    grades,
    branches,
    selectedBranchId,
    organization,
    invoices,
    openStudent360,
  } = useErp();
  const isAr = language === 'ar';

  // 1. Analytical List Page floorplan state
  const [pageState, setPageState] = React.useState(() => createInitialAnalyticalState());
  const [branchFilter, setBranchFilter] = React.useState<string>(selectedBranchId || 'all');
  const [termFilter, setTermFilter] = React.useState<string>('Term 2');
  const [gradeLevelFilter, setGradeLevelFilter] = React.useState<string>('all');
  const [subjectFilter, setSubjectFilter] = React.useState<string>('all');
  const [activeReportSummary, setActiveReportSummary] = React.useState<StudentGradeSummary | null>(null);
  const [activeFeeStudentId, setActiveFeeStudentId] = React.useState<string | null>(null);

  const [prevSelectedBranchId, setPrevSelectedBranchId] = React.useState(selectedBranchId);
  if (selectedBranchId !== prevSelectedBranchId) {
    setPrevSelectedBranchId(selectedBranchId);
    if (selectedBranchId && selectedBranchId !== branchFilter) {
      setBranchFilter(selectedBranchId);
    }
  }

  // 2. Compute aggregated cohort summaries
  const allSummaries = React.useMemo(() => {
    return aggregateStudentGradeSummaries(students, grades, branches, termFilter, organization.academicYear);
  }, [branches, grades, organization.academicYear, students, termFilter]);

  // 3. Current active filter parameters
  const currentFilters: AnalyticalCohortFilter = React.useMemo(
    () => ({
      branchId: branchFilter,
      term: termFilter,
      gradeLevel: gradeLevelFilter,
      gradeBand: (pageState.selectedVisualFilterCategory === 'gradeBand'
        ? (pageState.selectedVisualFilterValue as GradeBand)
        : 'all'),
      subjectCode: (pageState.selectedVisualFilterCategory === 'subject'
        ? (pageState.selectedVisualFilterValue || 'all')
        : subjectFilter),
      searchQuery: pageState.searchTerm,
    }),
    [
      branchFilter,
      gradeLevelFilter,
      pageState.searchTerm,
      pageState.selectedVisualFilterCategory,
      pageState.selectedVisualFilterValue,
      subjectFilter,
      termFilter,
    ]
  );

  const filteredSummaries = React.useMemo(() => {
    let result = filterStudentGradeSummaries(allSummaries, currentFilters);
    if (pageState.selectedKpiId === 'kpi-honors') {
      result = result.filter((s) => s.honorsEligible);
    } else if (pageState.selectedKpiId === 'kpi-warnings') {
      result = result.filter((s) => s.gradeBand === 'warning');
    }
    return result;
  }, [allSummaries, currentFilters, pageState.selectedKpiId]);

  // 4. Analytics & visual filter dataset
  const visualDataset = React.useMemo(() => computeVisualFilterDataset(allSummaries), [allSummaries]);
  const kpiStats = React.useMemo(() => computeAnalyticalKpiStats(filteredSummaries), [filteredSummaries]);

  const activeFiltersCount = React.useMemo(
    () => resolveActiveFilterCount(branchFilter, gradeLevelFilter, subjectFilter, pageState),
    [branchFilter, gradeLevelFilter, pageState, subjectFilter]
  );

  const handleClearFilters = () => {
    setBranchFilter('all');
    setGradeLevelFilter('all');
    setSubjectFilter('all');
    setPageState((prev) => clearAllAnalyticalFilters(prev));
  };

  // 5. Visual Filter Groups
  const visualFilterGroups: AnalyticalVisualFilterGroup[] = React.useMemo(() => {
    return [
      {
        id: 'group-bands',
        title: isAr ? 'شرائح التقدير والتحصيل العام' : 'Grade Band Distribution',
        activeSegmentId:
          pageState.selectedVisualFilterCategory === 'gradeBand' ? pageState.selectedVisualFilterValue : null,
        items: visualDataset.gradeBands.map((band) => ({
          id: band.id,
          label: isAr ? band.labelAr : band.labelEn,
          count: band.count,
          percent: band.percent,
          tone: band.colorTone,
        })),
        onSelectSegment: (id) =>
          setPageState((prev) => selectVisualFilterSegment(prev, 'gradeBand', id)),
      },
      {
        id: 'group-subjects',
        title: isAr ? 'متوسط أداء المواد الأكاديمية' : 'Subject Benchmark Performance',
        activeSegmentId:
          pageState.selectedVisualFilterCategory === 'subject' ? pageState.selectedVisualFilterValue : null,
        items: visualDataset.subjectAverages.map((sub) => ({
          id: sub.code,
          label: `${isAr ? sub.nameAr : sub.nameEn} (${sub.averageScore}%)`,
          count: sub.enrolledCount,
          percent: Math.min(100, Math.round(sub.averageScore)),
          tone: sub.averageScore >= 85 ? 'success' : sub.averageScore >= 70 ? 'primary' : 'warning',
        })),
        onSelectSegment: (id) =>
          setPageState((prev) => selectVisualFilterSegment(prev, 'subject', id)),
      },
      {
        id: 'group-campuses',
        title: isAr ? 'مقارنة الفروع والمجمعات التعليمية' : 'Campus Cohort Averages',
        activeSegmentId: branchFilter !== 'all' ? branchFilter : null,
        items: visualDataset.campusAverages.map((camp) => ({
          id: camp.branchId,
          label: `${isAr ? camp.nameAr : camp.nameEn} (GPA ${camp.averageGpa})`,
          count: camp.studentCount,
          percent: Math.min(100, Math.round((camp.averageGpa / 4.0) * 100)),
          tone: camp.averageGpa >= 3.5 ? 'success' : 'primary',
        })),
        onSelectSegment: (id) => {
          setBranchFilter((prev) => (prev === id ? 'all' : id));
        },
      },
    ];
  }, [branchFilter, isAr, pageState.selectedVisualFilterCategory, pageState.selectedVisualFilterValue, visualDataset]);

  // 6. Interactive KPI Tag Strip
  const kpiTags: AnalyticalKPITagItem[] = React.useMemo(() => {
    return [
      {
        id: 'kpi-gpa',
        label: isAr ? 'المعدل الفصلي العام' : 'Cohort Average GPA',
        value: kpiStats.averageGpa.toFixed(2),
        unit: '/ 4.00',
        tone: kpiStats.averageGpa >= 3.5 ? 'success' : 'primary',
        subtext: `${kpiStats.totalGradedStudents} ${isAr ? 'طالب' : 'Students'}`,
        active: pageState.selectedKpiId === 'kpi-gpa',
        onClick: () => setPageState((prev) => ({ ...prev, selectedKpiId: null })),
      },
      {
        id: 'kpi-honors',
        label: isAr ? 'لوحة الشرف والتفوق' : 'Dean’s Honor Roll',
        value: `${kpiStats.honorsCount}`,
        unit: `(${kpiStats.honorsPercent}%)`,
        tone: 'success',
        subtext: isAr ? 'معدل >= 3.75' : 'GPA >= 3.75',
        active: pageState.selectedKpiId === 'kpi-honors',
        onClick: () =>
          setPageState((prev) => ({
            ...prev,
            selectedKpiId: prev.selectedKpiId === 'kpi-honors' ? null : 'kpi-honors',
          })),
      },
      {
        id: 'kpi-warnings',
        label: isAr ? 'الإنذارات الأكاديمية' : 'Academic Warnings',
        value: `${kpiStats.warningsCount}`,
        unit: `(${kpiStats.warningsPercent}%)`,
        tone: kpiStats.warningsCount > 0 ? 'danger' : 'success',
        subtext: isAr ? 'تحصيل < 60%' : 'Score < 60%',
        active: pageState.selectedKpiId === 'kpi-warnings',
        onClick: () =>
          setPageState((prev) => ({
            ...prev,
            selectedKpiId: prev.selectedKpiId === 'kpi-warnings' ? null : 'kpi-warnings',
          })),
      },
      {
        id: 'kpi-attendance',
        label: isAr ? 'المواظبة والحضور' : 'Cohort Attendance',
        value: `${kpiStats.averageAttendance}%`,
        tone: kpiStats.averageAttendance >= 95 ? 'success' : 'primary',
        subtext: isAr ? 'معدل عام' : 'Overall',
        active: pageState.selectedKpiId === 'kpi-attendance',
        onClick: () => setPageState((prev) => ({ ...prev, selectedKpiId: null })),
      },
    ];
  }, [isAr, kpiStats, pageState.selectedKpiId]);

  // 7. Compact Filter Node
  const compactFilterNode = (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
      <div>
        <label className="text-muted-foreground block mb-1 font-medium">{isAr ? 'الفرع / المجمع' : 'Campus / Branch'}</label>
        <NativeSelect value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
          <option value="all">{isAr ? 'جميع الفروع' : 'All Campuses'}</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{isAr ? b.nameAr : b.nameEn}</option>
          ))}
        </NativeSelect>
      </div>

      <div>
        <label className="text-muted-foreground block mb-1 font-medium">{isAr ? 'المرحلة والصف' : 'Grade Level'}</label>
        <NativeSelect value={gradeLevelFilter} onChange={(e) => setGradeLevelFilter(e.target.value)}>
          <option value="all">{isAr ? 'جميع الصفوف الدراسية' : 'All Grade Levels'}</option>
          <option value="Grade 10">Grade 10 (الصف العاشر)</option>
          <option value="Grade 11">Grade 11 (الصف الحادي عشر)</option>
          <option value="Grade 12">Grade 12 (الصف الثاني عشر)</option>
          <option value="Grade 7">Grade 7 (الصف السابع)</option>
          <option value="Grade 5">Grade 5 (الصف الخامس)</option>
        </NativeSelect>
      </div>

      <div>
        <label className="text-muted-foreground block mb-1 font-medium">{isAr ? 'المقرر الدراسي' : 'Academic Course'}</label>
        <NativeSelect value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="all">{isAr ? 'جميع المقررات' : 'All Courses'}</option>
          <option value="MATH-301">MATH-301 (الرياضيات المتقدمة)</option>
          <option value="PHYS-302">PHYS-302 (الفيزياء التطبيقية)</option>
          <option value="ARAB-201">ARAB-201 (البلاغة العربية)</option>
          <option value="CS-204">CS-204 (علوم الحاسب)</option>
        </NativeSelect>
      </div>

      <div>
        <label className="text-muted-foreground block mb-1 font-medium">{isAr ? 'الفصل الدراسي' : 'Term'}</label>
        <NativeSelect value={termFilter} onChange={(e) => setTermFilter(e.target.value)}>
          <option value="Term 2">الفصل الدراسي الثاني (Term 2)</option>
          <option value="Term 1">الفصل الدراسي الأول (Term 1)</option>
          <option value="Term 3">الفصل الدراسي الثالث (Term 3)</option>
        </NativeSelect>
      </div>
    </div>
  );

  // 8. Chart Node (Responsive Fiori micro-visualizations)
  const chartNode = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            {isAr ? 'توزيع التقديرات والمعدلات الأكاديمية التراكمية' : 'Grade Band Distribution & Score Spread'}
          </h3>
          <p className="text-xs text-muted-foreground">
            {isAr
              ? `عينة التحليل تضم ${filteredSummaries.length} طالب مؤهلين بموجب الفلاتر الحالية`
              : `Sample cohort includes ${filteredSummaries.length} enrolled students under active filters`}
          </p>
        </div>
      </div>

      {pageState.chartType === 'column' ? (
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {visualDataset.gradeBands.map((band) => {
              const countInFiltered = filteredSummaries.filter((s) => s.gradeBand === band.id).length;
              const ratio = filteredSummaries.length > 0 ? (countInFiltered / filteredSummaries.length) * 100 : 0;
              const barColor =
                band.id === 'distinction'
                  ? 'bg-emerald-500'
                  : band.id === 'merit'
                    ? 'bg-blue-600'
                    : band.id === 'pass'
                      ? 'bg-sky-500'
                      : band.id === 'marginal'
                        ? 'bg-amber-500'
                        : 'bg-rose-500';

              return (
                <div key={band.id} className="rounded-md border border-border/80 bg-muted/20 p-3 space-y-2">
                  <div className="text-xs font-semibold text-foreground truncate">{isAr ? band.labelAr : band.labelEn}</div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xl font-bold font-mono tabular-nums text-foreground">{countInFiltered}</span>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">{Math.round(ratio)}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div className={`h-full ${barColor} rounded-full transition-all duration-300`} style={{ width: `${Math.max(6, ratio)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-md border border-border/60 bg-muted/10 p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {isAr ? 'ملاحظة الاعتماد الأكاديمي:' : 'Accreditation Note:'}
            </span>
            <span>
              {isAr
                ? 'الدرجات مصنفة وفق لائحة تقويم الطالب المعتمدة من وزارة التعليم للعام 1448هـ / 2026م.'
                : 'Scoring scale complies with the Ministry of Education academic evaluation framework.'}
            </span>
          </div>
        </div>
      ) : (
        <div className="py-6 flex flex-col sm:flex-row items-center justify-around gap-6">
          <div className="space-y-2 text-xs">
            {visualDataset.gradeBands.map((band) => (
              <div key={band.id} className="flex items-center gap-2">
                <span className={`h-3 w-3 rounded-xs ${band.id === 'distinction' ? 'bg-emerald-500' : band.id === 'merit' ? 'bg-blue-600' : band.id === 'pass' ? 'bg-sky-500' : band.id === 'marginal' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                <span className="font-medium text-foreground">{isAr ? band.labelAr : band.labelEn}:</span>
                <span className="font-mono tabular-nums text-muted-foreground">{band.count} ({band.percent}%)</span>
              </div>
            ))}
          </div>

          <div className="text-center p-6 rounded-md border border-border/80 bg-muted/30">
            <div className="text-3xl font-extrabold font-mono text-primary tabular-nums" dir="ltr">
              {kpiStats.averageGpa.toFixed(2)}
            </div>
            <div className="text-xs font-bold text-foreground mt-1">
              {isAr ? 'المعدل التراكمي الموزون للدفعة' : 'Cohort Weighted Average'}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {kpiStats.totalCreditHours} {isAr ? 'ساعة معتمدة مجتازة' : 'Credit Hours Completed'}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // 9. Table Node
  const tableNode = (
    <div className="overflow-x-auto">
      <table className="w-full text-xs sm:text-sm border-collapse min-w-[760px]">
        <thead>
          <tr className="border-b border-border bg-muted/50 text-xs text-muted-foreground">
            <th className="px-3 py-3 text-start font-bold">{isAr ? 'الترتيب' : 'Rank'}</th>
            <th className="px-3 py-3 text-start font-bold">{isAr ? 'الرقم الأكاديمي' : 'Student #'}</th>
            <th className="px-4 py-3 text-start font-bold">{isAr ? 'اسم الطالب' : 'Student Name'}</th>
            <th className="px-3 py-3 text-start font-bold">{isAr ? 'الفرع / الصف' : 'Campus · Grade'}</th>
            <th className="px-3 py-3 text-end font-bold">{isAr ? 'المواظبة' : 'Attendance'}</th>
            <th className="px-3 py-3 text-end font-bold">{isAr ? 'المعدل (GPA)' : 'GPA / 4.00'}</th>
            <th className="px-3 py-3 text-center font-bold">{isAr ? 'التقدير' : 'Scale'}</th>
            <th className="px-4 py-3 text-end font-bold no-print">{isAr ? 'إجراءات الوثائق' : 'Documents & 360'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filteredSummaries.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-4 py-8 text-center text-xs text-muted-foreground">
                {isAr
                  ? 'لا توجد سجلات تطابق محددات البحث والفلاتر المختارة حالياً.'
                  : 'No student grade records match the active filter criteria.'}
              </td>
            </tr>
          ) : (
            filteredSummaries.map((s) => {
              const isWarning = s.gradeBand === 'warning';
              const isDistinction = s.gradeBand === 'distinction';

              return (
                <tr key={s.studentId} className="hover:bg-muted/25 transition-colors">
                  <td className="px-3 py-3 font-mono font-bold text-muted-foreground">
                    #{s.classRank}
                  </td>
                  <td dir="ltr" className="px-3 py-3 font-mono text-xs text-primary font-semibold text-start">
                    {s.studentNo}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-foreground">{isAr ? s.studentNameAr : s.studentNameEn}</div>
                    <div className="text-[11px] text-muted-foreground">{isAr ? s.studentNameEn : s.studentNameAr}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium">{isAr ? s.branchNameAr : s.branchNameEn}</div>
                    <div className="text-[11px] text-muted-foreground">{s.gradeLevel} · {s.section}</div>
                  </td>
                  <td dir="ltr" className="px-3 py-3 text-end font-mono tabular-nums text-xs font-medium">
                    {s.attendanceRate}%
                  </td>
                  <td dir="ltr" className="px-3 py-3 text-end font-mono font-bold text-sm text-foreground tabular-nums">
                    {s.gpa.toFixed(2)}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <StatusText
                      tone={isDistinction ? 'success' : isWarning ? 'danger' : s.gradeBand === 'merit' ? 'primary' : 'warning'}
                      label={`${s.letterGrade} · ${isAr ? (isDistinction ? 'ممتاز' : isWarning ? 'إنذار' : 'جيد جداً') : s.gradeBand}`}
                    />
                  </td>
                  <td className="px-4 py-3 text-end no-print">
                    <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveReportSummary(s)}
                        className="cursor-pointer"
                        title={isAr ? 'عرض وطباعة كشف الدرجات الرسمي' : 'Official Report Card'}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>{isAr ? 'كشف الدرجات' : 'Report Card'}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setActiveFeeStudentId(s.studentId)}
                        className="cursor-pointer"
                        title={isAr ? 'كشف حساب الرسوم والمستحقات' : 'Fee Statement'}
                      >
                        <span>{isAr ? 'كشف الرسوم' : 'Fees'}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => openStudent360(s.studentId)}
                        className="cursor-pointer p-1.5"
                        title={isAr ? 'الانتقال إلى ملف الطالب 360' : 'Student 360'}
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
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
  );

  // 10. Search & Batch Actions
  const searchNode = (
    <div className="relative w-48 sm:w-64">
      <Search className="absolute start-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
      <Input
        value={pageState.searchTerm}
        onChange={(e) => setPageState((prev) => ({ ...prev, searchTerm: e.target.value }))}
        placeholder={isAr ? 'بحث بالاسم أو الرقم الأكاديمي...' : 'Search by student name or #...'}
        className="ps-8 h-8 text-xs"
      />
    </div>
  );

  const batchActionsNode = (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          if (filteredSummaries[0]) setActiveReportSummary(filteredSummaries[0]);
        }}
        className="cursor-pointer"
      >
        <Printer className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{isAr ? 'طباعة كشف الدفعة' : 'Print Cohort'}</span>
      </Button>
    </div>
  );

  const activeFeeStudent = React.useMemo(() => {
    if (!activeFeeStudentId) return null;
    return students.find((s) => s.id === activeFeeStudentId) ?? null;
  }, [activeFeeStudentId, students]);

  return (
    <>
      <AnalyticalListPage
        title={isAr ? 'لوحة التحليلات الأكاديمية والدرجات (Analytical List Page)' : 'Academic Grading & Transcripts (Analytical List Page)'}
        subtitle={
          isAr
            ? 'منظومة تحليل نتائج الطلاب، تصنيف لوحة الشرف، كشوف الدرجات الرسمية، والفلاتر المرئية التفاعلية (SAP Fiori ALP)'
            : 'Interactive grade benchmarks, cohort ranking, bilingual official report cards, and visual analytics'
        }
        badge={
          <span className="rounded-sm border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            SAP Fiori ALP
          </span>
        }
        breadcrumbs={
          <span>
            {isAr ? 'التحليلات الأكاديمية' : 'Academic Analytics'} / {isAr ? 'لوحة الدرجات والتقارير' : 'Grading & Transcripts'}
          </span>
        }
        kpiTags={kpiTags}
        filterMode={pageState.filterMode}
        onToggleFilterMode={() =>
          setPageState((prev) => ({ ...prev, filterMode: toggleFilterDisplayMode(prev.filterMode) }))
        }
        activeFiltersCount={activeFiltersCount}
        onClearFilters={handleClearFilters}
        visualFilterGroups={visualFilterGroups}
        compactFilterNode={compactFilterNode}
        viewMode={pageState.viewMode}
        onChangeViewMode={(mode) => setPageState((prev) => ({ ...prev, viewMode: mode }))}
        chartType={pageState.chartType}
        onChangeChartType={(type) => setPageState((prev) => ({ ...prev, chartType: type }))}
        chartNode={chartNode}
        tableNode={tableNode}
        batchActionsNode={batchActionsNode}
        searchNode={searchNode}
      />

      {/* Bilingual Official Report Card Dialog */}
      <BilingualReportCardDialog
        open={Boolean(activeReportSummary)}
        onOpenChange={(open) => !open && setActiveReportSummary(null)}
        summary={activeReportSummary}
        organizationNameAr={organization.nameAr}
        organizationNameEn={organization.nameEn}
      />

      {/* Bilingual Student Fee Statement Dialog */}
      <BilingualFeeStatementDialog
        open={Boolean(activeFeeStudent)}
        onOpenChange={(open) => !open && setActiveFeeStudentId(null)}
        student={activeFeeStudent}
        invoices={invoices}
        currency={organization.currency}
        organizationNameAr={organization.nameAr}
        organizationNameEn={organization.nameEn}
        academicYear={organization.academicYear}
      />
    </>
  );
}
