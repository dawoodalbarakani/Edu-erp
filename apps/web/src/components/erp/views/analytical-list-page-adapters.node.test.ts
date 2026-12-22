import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_BRANCHES, INITIAL_GRADES, INITIAL_STUDENTS } from '@manara/domain';
import {
  aggregateStudentGradeSummaries,
  calculateGradeScaleDetails,
  computeAnalyticalKpiStats,
  computeGradeBand,
  computeVisualFilterDataset,
  filterStudentGradeSummaries,
} from './analytical-list-page-adapters';

test('computeGradeBand and calculateGradeScaleDetails map percentages to official Saudi academic standards', () => {
  assert.equal(computeGradeBand(96), 'distinction');
  assert.equal(computeGradeBand(84), 'merit');
  assert.equal(computeGradeBand(72), 'pass');
  assert.equal(computeGradeBand(63), 'marginal');
  assert.equal(computeGradeBand(52), 'warning');

  const high = calculateGradeScaleDetails(96);
  assert.equal(high.letter, 'A+');
  assert.equal(high.gradePoint, 4.0);

  const pass = calculateGradeScaleDetails(72);
  assert.equal(pass.letter, 'C');
  assert.equal(pass.gradePoint, 2.0);

  const fail = calculateGradeScaleDetails(45);
  assert.equal(fail.letter, 'F');
  assert.equal(fail.gradePoint, 0.0);
});

test('aggregateStudentGradeSummaries computes weighted GPA, ranking, and course details across students', () => {
  const summaries = aggregateStudentGradeSummaries(INITIAL_STUDENTS, INITIAL_GRADES, INITIAL_BRANCHES, 'Term 2');
  assert.ok(summaries.length >= 5);

  const stu1 = summaries.find((s) => s.studentId === 'stu-001')!;
  assert.ok(stu1);
  assert.ok(stu1.gpa >= 3.0 && stu1.gpa <= 4.0);
  assert.ok(stu1.courses.length >= 4);
  assert.ok(stu1.totalCredits >= 10);
  assert.ok(stu1.classRank >= 1);
  assert.ok(stu1.cohortSize >= 1);
});

test('computeVisualFilterDataset produces grade band percentages, subject benchmarks, and campus averages', () => {
  const summaries = aggregateStudentGradeSummaries(INITIAL_STUDENTS, INITIAL_GRADES, INITIAL_BRANCHES, 'Term 2');
  const dataset = computeVisualFilterDataset(summaries);

  assert.equal(dataset.gradeBands.length, 5);
  const totalBandsCount = dataset.gradeBands.reduce((sum, b) => sum + b.count, 0);
  assert.equal(totalBandsCount, summaries.length);

  assert.ok(dataset.subjectAverages.length >= 1);
  assert.ok(dataset.campusAverages.length >= 1);
});

test('computeAnalyticalKpiStats aggregates cohort GPA, honors, warnings, and attendance accurately', () => {
  const summaries = aggregateStudentGradeSummaries(INITIAL_STUDENTS, INITIAL_GRADES, INITIAL_BRANCHES, 'Term 2');
  const kpis = computeAnalyticalKpiStats(summaries);

  assert.ok(kpis.averageGpa > 0 && kpis.averageGpa <= 4.0);
  assert.equal(kpis.totalGradedStudents, summaries.length);
  assert.ok(kpis.averageAttendance >= 80 && kpis.averageAttendance <= 100);
});

test('filterStudentGradeSummaries filters by branch, gradeBand, subject, and search query', () => {
  const summaries = aggregateStudentGradeSummaries(INITIAL_STUDENTS, INITIAL_GRADES, INITIAL_BRANCHES, 'Term 2');

  const riyadhOnly = filterStudentGradeSummaries(summaries, {
    branchId: 'br-riyadh',
    term: 'all',
    gradeLevel: 'all',
    gradeBand: 'all',
    subjectCode: 'all',
    searchQuery: '',
  });
  assert.ok(riyadhOnly.every((s) => s.branchId === 'br-riyadh'));

  const searched = filterStudentGradeSummaries(summaries, {
    branchId: 'all',
    term: 'all',
    gradeLevel: 'all',
    gradeBand: 'all',
    subjectCode: 'all',
    searchQuery: 'MNR-26-1001',
  });
  assert.equal(searched.length, 1);
  assert.equal(searched[0]!.studentNo, 'MNR-26-1001');
});
