import type { Branch, GradeRecord, Student } from '@manara/domain';

export type GradeBand = 'distinction' | 'merit' | 'pass' | 'marginal' | 'warning';

export interface AnalyticalCohortFilter {
  branchId: string;
  term: string;
  gradeLevel: string;
  gradeBand: GradeBand | 'all';
  subjectCode: string;
  searchQuery: string;
}

export interface CourseGradeDetail {
  code: string;
  nameAr: string;
  nameEn: string;
  creditHours: number;
  midterm: number;
  coursework: number;
  finalExam: number;
  totalScore: number;
  letterGrade: string;
  gradePoint: number;
  evaluationAr: string;
  evaluationEn: string;
  teacherRemarksAr: string;
  teacherRemarksEn: string;
}

export interface StudentGradeSummary {
  studentId: string;
  studentNo: string;
  studentNameAr: string;
  studentNameEn: string;
  nationalId: string;
  gender: Student['gender'];
  branchId: string;
  branchNameAr: string;
  branchNameEn: string;
  gradeLevel: string;
  section: string;
  term: string;
  academicYear: string;
  gpa: number;
  cumulativeGpa: number;
  attendanceRate: number;
  conductRatingAr: string;
  conductRatingEn: string;
  totalCredits: number;
  classRank: number;
  cohortSize: number;
  overallScore: number;
  letterGrade: string;
  gradeBand: GradeBand;
  honorsEligible: boolean;
  courses: CourseGradeDetail[];
}

export interface VisualFilterDataset {
  gradeBands: Array<{
    id: GradeBand;
    labelAr: string;
    labelEn: string;
    count: number;
    percent: number;
    colorTone: 'success' | 'primary' | 'warning' | 'danger';
  }>;
  subjectAverages: Array<{
    code: string;
    nameAr: string;
    nameEn: string;
    averageScore: number;
    enrolledCount: number;
  }>;
  campusAverages: Array<{
    branchId: string;
    nameAr: string;
    nameEn: string;
    averageGpa: number;
    studentCount: number;
  }>;
}

export interface AnalyticalKpiStats {
  averageGpa: number;
  totalGradedStudents: number;
  honorsCount: number;
  honorsPercent: number;
  warningsCount: number;
  warningsPercent: number;
  averageAttendance: number;
  totalCreditHours: number;
}

export function computeGradeBand(score: number): GradeBand {
  if (score >= 90) return 'distinction';
  if (score >= 80) return 'merit';
  if (score >= 70) return 'pass';
  if (score >= 60) return 'marginal';
  return 'warning';
}

export function calculateGradeScaleDetails(score: number): {
  letter: string;
  gradePoint: number;
  labelAr: string;
  labelEn: string;
} {
  if (score >= 95) return { letter: 'A+', gradePoint: 4.0, labelAr: 'ممتاز مرتفع', labelEn: 'High Distinction' };
  if (score >= 90) return { letter: 'A', gradePoint: 3.75, labelAr: 'ممتاز', labelEn: 'Distinction' };
  if (score >= 85) return { letter: 'B+', gradePoint: 3.5, labelAr: 'جيد جداً مرتفع', labelEn: 'High Merit' };
  if (score >= 80) return { letter: 'B', gradePoint: 3.0, labelAr: 'جيد جداً', labelEn: 'Merit' };
  if (score >= 75) return { letter: 'C+', gradePoint: 2.5, labelAr: 'جيد مرتفع', labelEn: 'Above Average' };
  if (score >= 70) return { letter: 'C', gradePoint: 2.0, labelAr: 'جيد', labelEn: 'Average' };
  if (score >= 60) return { letter: 'D', gradePoint: 1.0, labelAr: 'مقبول', labelEn: 'Pass' };
  return { letter: 'F', gradePoint: 0.0, labelAr: 'راسب / إنذار أكاديمي', labelEn: 'Fail / Academic Warning' };
}

export function aggregateStudentGradeSummaries(
  students: readonly Student[],
  grades: readonly GradeRecord[],
  branches: readonly Branch[],
  term = 'Term 2',
  academicYear = '2026-2027'
): StudentGradeSummary[] {
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const branchStudents = students.filter((s) => s.status === 'active');

  const summaries: StudentGradeSummary[] = branchStudents.map((stu) => {
    const branch = branchMap.get(stu.branchId);
    const stuGrades = grades.filter((g) => g.studentId === stu.id && (!term || g.term === term));

    const courses: CourseGradeDetail[] = stuGrades.map((g) => {
      const total = Number((g.midterm + g.coursework + g.finalExam).toFixed(1));
      const scale = calculateGradeScaleDetails(total);
      return {
        code: g.subjectCode,
        nameAr: g.subjectAr,
        nameEn: g.subjectEn,
        creditHours: g.creditHours,
        midterm: g.midterm,
        coursework: g.coursework,
        finalExam: g.finalExam,
        totalScore: total,
        letterGrade: scale.letter,
        gradePoint: scale.gradePoint,
        evaluationAr: scale.labelAr,
        evaluationEn: scale.labelEn,
        teacherRemarksAr: total >= 90 ? 'أداء استثنائي وتفوق ملحوظ' : total >= 75 ? 'مستوى جيد مع مشاركة منتظمة' : 'يحتاج إلى تعزيز المتابعة والمراجعة',
        teacherRemarksEn: total >= 90 ? 'Outstanding academic excellence' : total >= 75 ? 'Consistent effort and positive class engagement' : 'Additional academic tutoring recommended',
      };
    });

    const totalCredits = courses.reduce((sum, c) => sum + c.creditHours, 0);
    const weightedPoints = courses.reduce((sum, c) => sum + c.gradePoint * c.creditHours, 0);
    const gpa = totalCredits > 0 ? Number((weightedPoints / totalCredits).toFixed(2)) : 0;
    const overallScore =
      courses.length > 0
        ? Number((courses.reduce((sum, c) => sum + c.totalScore, 0) / courses.length).toFixed(1))
        : 0;

    const cumulativeGpa = Number(Math.min(4.0, Math.max(0, gpa * 0.98 + (stu.attendanceRate > 95 ? 0.08 : 0))).toFixed(2));
    const gradeBand = computeGradeBand(overallScore);
    const scale = calculateGradeScaleDetails(overallScore);

    return {
      studentId: stu.id,
      studentNo: stu.studentNo,
      studentNameAr: stu.nameAr,
      studentNameEn: stu.nameEn,
      nationalId: `1${stu.studentNo.replace(/\D/g, '').padEnd(9, '8')}`,
      gender: stu.gender,
      branchId: stu.branchId,
      branchNameAr: branch ? branch.nameAr : stu.branchId,
      branchNameEn: branch ? branch.nameEn : stu.branchId,
      gradeLevel: stu.gradeLevel,
      section: stu.section,
      term,
      academicYear,
      gpa,
      cumulativeGpa,
      attendanceRate: stu.attendanceRate,
      conductRatingAr: stu.attendanceRate >= 95 ? 'ممتاز (قدوة)' : 'جيد جداً',
      conductRatingEn: stu.attendanceRate >= 95 ? 'Exemplary' : 'Good Standing',
      totalCredits,
      classRank: 1, // Will be computed below
      cohortSize: branchStudents.length,
      overallScore,
      letterGrade: scale.letter,
      gradeBand,
      honorsEligible: gpa >= 3.75,
      courses,
    };
  });

  // Calculate ranking by GPA and overall score within grade levels
  const gradeLevelGroups = new Map<string, StudentGradeSummary[]>();
  summaries.forEach((s) => {
    const list = gradeLevelGroups.get(s.gradeLevel) ?? [];
    list.push(s);
    gradeLevelGroups.set(s.gradeLevel, list);
  });

  gradeLevelGroups.forEach((cohort) => {
    cohort.sort((a, b) => b.gpa - a.gpa || b.overallScore - a.overallScore);
    cohort.forEach((item, idx) => {
      item.classRank = idx + 1;
      item.cohortSize = cohort.length;
    });
  });

  return summaries.sort((a, b) => b.gpa - a.gpa);
}

export function computeVisualFilterDataset(summaries: readonly StudentGradeSummary[]): VisualFilterDataset {
  const total = summaries.length || 1;

  const bandCounts: Record<GradeBand, number> = {
    distinction: 0,
    merit: 0,
    pass: 0,
    marginal: 0,
    warning: 0,
  };

  summaries.forEach((s) => {
    bandCounts[s.gradeBand] = (bandCounts[s.gradeBand] || 0) + 1;
  });

  const gradeBands: VisualFilterDataset['gradeBands'] = [
    {
      id: 'distinction',
      labelAr: 'ممتاز / تفوق (90–100%)',
      labelEn: 'Distinction (90–100%)',
      count: bandCounts.distinction,
      percent: Math.round((bandCounts.distinction / total) * 100),
      colorTone: 'success',
    },
    {
      id: 'merit',
      labelAr: 'جيد جداً (80–89%)',
      labelEn: 'Merit (80–89%)',
      count: bandCounts.merit,
      percent: Math.round((bandCounts.merit / total) * 100),
      colorTone: 'primary',
    },
    {
      id: 'pass',
      labelAr: 'جيد (70–79%)',
      labelEn: 'Pass (70–79%)',
      count: bandCounts.pass,
      percent: Math.round((bandCounts.pass / total) * 100),
      colorTone: 'primary',
    },
    {
      id: 'marginal',
      labelAr: 'مقبول (60–69%)',
      labelEn: 'Marginal Pass (60–69%)',
      count: bandCounts.marginal,
      percent: Math.round((bandCounts.marginal / total) * 100),
      colorTone: 'warning',
    },
    {
      id: 'warning',
      labelAr: 'إنذار أكاديمي (< 60%)',
      labelEn: 'Academic Warning (< 60%)',
      count: bandCounts.warning,
      percent: Math.round((bandCounts.warning / total) * 100),
      colorTone: 'danger',
    },
  ];

  // Subject Averages
  const subjectMap = new Map<string, { code: string; nameAr: string; nameEn: string; scores: number[] }>();
  summaries.forEach((s) => {
    s.courses.forEach((c) => {
      const entry = subjectMap.get(c.code) ?? {
        code: c.code,
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        scores: [],
      };
      entry.scores.push(c.totalScore);
      subjectMap.set(c.code, entry);
    });
  });

  const subjectAverages = Array.from(subjectMap.values())
    .map((sub) => ({
      code: sub.code,
      nameAr: sub.nameAr,
      nameEn: sub.nameEn,
      averageScore: sub.scores.length > 0 ? Number((sub.scores.reduce((a, b) => a + b, 0) / sub.scores.length).toFixed(1)) : 0,
      enrolledCount: sub.scores.length,
    }))
    .sort((a, b) => b.averageScore - a.averageScore);

  // Campus Averages
  const campusMap = new Map<string, { branchId: string; nameAr: string; nameEn: string; gpas: number[] }>();
  summaries.forEach((s) => {
    const entry = campusMap.get(s.branchId) ?? {
      branchId: s.branchId,
      nameAr: s.branchNameAr,
      nameEn: s.branchNameEn,
      gpas: [],
    };
    entry.gpas.push(s.gpa);
    campusMap.set(s.branchId, entry);
  });

  const campusAverages = Array.from(campusMap.values()).map((camp) => ({
    branchId: camp.branchId,
    nameAr: camp.nameAr,
    nameEn: camp.nameEn,
    averageGpa: camp.gpas.length > 0 ? Number((camp.gpas.reduce((a, b) => a + b, 0) / camp.gpas.length).toFixed(2)) : 0,
    studentCount: camp.gpas.length,
  }));

  return { gradeBands, subjectAverages, campusAverages };
}

export function computeAnalyticalKpiStats(summaries: readonly StudentGradeSummary[]): AnalyticalKpiStats {
  if (summaries.length === 0) {
    return {
      averageGpa: 0,
      totalGradedStudents: 0,
      honorsCount: 0,
      honorsPercent: 0,
      warningsCount: 0,
      warningsPercent: 0,
      averageAttendance: 0,
      totalCreditHours: 0,
    };
  }

  const total = summaries.length;
  const avgGpa = Number((summaries.reduce((sum, s) => sum + s.gpa, 0) / total).toFixed(2));
  const honors = summaries.filter((s) => s.honorsEligible).length;
  const warnings = summaries.filter((s) => s.gradeBand === 'warning').length;
  const avgAttendance = Number((summaries.reduce((sum, s) => sum + s.attendanceRate, 0) / total).toFixed(1));
  const totalCredits = summaries.reduce((sum, s) => sum + s.totalCredits, 0);

  return {
    averageGpa: avgGpa,
    totalGradedStudents: total,
    honorsCount: honors,
    honorsPercent: Math.round((honors / total) * 100),
    warningsCount: warnings,
    warningsPercent: Math.round((warnings / total) * 100),
    averageAttendance: avgAttendance,
    totalCreditHours: totalCredits,
  };
}

export function filterStudentGradeSummaries(
  summaries: readonly StudentGradeSummary[],
  filters: AnalyticalCohortFilter
): StudentGradeSummary[] {
  return summaries.filter((s) => {
    if (filters.branchId !== 'all' && s.branchId !== filters.branchId) return false;
    if (filters.term !== 'all' && s.term !== filters.term) return false;
    if (filters.gradeLevel !== 'all' && s.gradeLevel !== filters.gradeLevel) return false;
    if (filters.gradeBand !== 'all' && s.gradeBand !== filters.gradeBand) return false;
    if (filters.subjectCode !== 'all' && !s.courses.some((c) => c.code === filters.subjectCode)) return false;

    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.trim().toLowerCase();
      const matchName = s.studentNameAr.toLowerCase().includes(q) || s.studentNameEn.toLowerCase().includes(q);
      const matchNo = s.studentNo.toLowerCase().includes(q);
      const matchNat = s.nationalId.toLowerCase().includes(q);
      return matchName || matchNo || matchNat;
    }

    return true;
  });
}
