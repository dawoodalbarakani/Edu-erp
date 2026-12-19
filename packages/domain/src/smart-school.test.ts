import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activateSinglePoll,
  calculateInvoiceTaxAndDiscount,
  canDeleteLibraryBook,
  computeBalanceSheetSummary,
  computeEnrollmentStatsByGrade,
  computeTaxReturnSummary,
  findAvailableSubstitutes,
  generateExamCommittees,
  generateSeatingAssignments,
  generateSecretCodes,
  gradeOnlineExamAttempt,
  INITIAL_SMART_SCHOOL_STATE,
  validateBalancedVoucher,
  validateCurrencyRateBounds,
  validateHomeworkDates,
} from './smart-school';

test('generateExamCommittees splits students cleanly by maxCapacity', () => {
  const students = Array.from({ length: 34 }, (_, i) => ({ id: `s-${i}`, gradeLevel: 'Grade 10' }));
  const committees = generateExamCommittees(students, 15, 1);
  assert.equal(committees.length, 3);
  assert.equal(committees[0].studentIds.length, 15);
  assert.equal(committees[1].studentIds.length, 15);
  assert.equal(committees[2].studentIds.length, 4);
  assert.equal(committees[2].committeeNo, 3);
});

test('generateSeatingAssignments and generateSecretCodes assign sequential seats and blind codes', () => {
  const students = [
    { id: '1', studentNo: 'STU-1', nameAr: 'طالب 1', nameEn: 'S1', gradeLevel: 'G10', section: 'A' },
    { id: '2', studentNo: 'STU-2', nameAr: 'طالب 2', nameEn: 'S2', gradeLevel: 'G10', section: 'A' },
  ];
  const committees = generateExamCommittees(students, 10, 4);
  const seats = generateSeatingAssignments(students, committees, 'manual', 10001, false);
  assert.equal(seats[0].seatNo, '10001');
  assert.equal(seats[1].seatNo, '10002');
  assert.equal(seats[0].committeeNo, 4);

  const coded = generateSecretCodes(seats, 'SEC', 5000);
  assert.ok(coded[0].secretCode?.startsWith('SEC'));
  assert.notEqual(coded[0].secretCode, coded[1].secretCode);
});

test('validateHomeworkDates enforces publish <= due <= grading and answerReveal >= due', () => {
  const ok = validateHomeworkDates({
    publishDate: '2026-12-10',
    dueDate: '2026-12-15',
    gradingDate: '2026-12-16',
    answerRevealDate: '2026-12-17',
  });
  assert.equal(ok.valid, true);

  const bad = validateHomeworkDates({
    publishDate: '2026-12-20',
    dueDate: '2026-12-15',
    gradingDate: '2026-12-14',
    answerRevealDate: '2026-12-12',
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length, 3);
});

test('gradeOnlineExamAttempt scores single, multi, text and marks direct manual pending', () => {
  const result = gradeOnlineExamAttempt(
    [
      { id: 'q1', typeLabel: 'single', kind: 'single_choice', promptAr: '', promptEn: '', marks: 10, options: ['a', 'b'], correctOptions: ['b'] },
      { id: 'q2', typeLabel: 'multi', kind: 'multi_choice', promptAr: '', promptEn: '', marks: 10, options: ['1', '2', '3'], correctOptions: ['1', '3'] },
      { id: 'q3', typeLabel: 'text', kind: 'text_value', promptAr: '', promptEn: '', marks: 5, acceptedTextValues: ['الرياض', 'Riyadh'] },
      { id: 'q4', typeLabel: 'manual', kind: 'direct_manual', promptAr: '', promptEn: '', marks: 15 },
    ],
    { q1: 'b', q2: ['3', '1'], q3: 'riyadh', q4: 'essay text' }
  );
  assert.equal(result.autoScore, 25);
  assert.equal(result.manualPendingMarks, 15);
  assert.equal(result.totalPossible, 40);
});

test('calculateInvoiceTaxAndDiscount honors taxBeforeDiscount toggle', () => {
  const afterDisc = calculateInvoiceTaxAndDiscount({
    subtotal: 1000,
    discounts: [{ kind: 'percent', value: 10 }, { kind: 'fixed', value: 50 }],
    taxRatePct: 15,
    taxBeforeDiscount: false,
  });
  assert.equal(afterDisc.discountTotal, 150);
  assert.equal(afterDisc.taxableBase, 850);
  assert.equal(afterDisc.taxAmount, 127.5);
  assert.equal(afterDisc.netTotal, 977.5);

  const beforeDisc = calculateInvoiceTaxAndDiscount({
    subtotal: 1000,
    discounts: [{ kind: 'percent', value: 10 }],
    taxRatePct: 15,
    taxBeforeDiscount: true,
  });
  assert.equal(beforeDisc.taxableBase, 1000);
  assert.equal(beforeDisc.taxAmount, 150);
  assert.equal(beforeDisc.netTotal, 1050);
});

test('validateBalancedVoucher and validateCurrencyRateBounds enforce financial controls', () => {
  assert.equal(validateBalancedVoucher(1000, [{ amount: 600 }, { amount: 400 }]).balanced, true);
  assert.equal(validateBalancedVoucher(1000, [{ amount: 600 }, { amount: 300 }]).difference, 100);
  assert.equal(validateCurrencyRateBounds(3.75, 3.7, 3.8), true);
  assert.equal(validateCurrencyRateBounds(3.9, 3.7, 3.8), false);
});

test('library delete safeguard, single active poll, and substitute finder work accurately', () => {
  assert.equal(canDeleteLibraryBook('bk-1', INITIAL_SMART_SCHOOL_STATE.libraryBorrows), false);
  assert.equal(canDeleteLibraryBook('bk-999', INITIAL_SMART_SCHOOL_STATE.libraryBorrows), true);

  const activated = activateSinglePoll(INITIAL_SMART_SCHOOL_STATE.polls, 'poll-2');
  assert.equal(activated.filter((p) => p.active).length, 1);
  assert.equal(activated.find((p) => p.id === 'poll-2')?.active, true);

  const subs = findAvailableSubstitutes(
    [{ nameAr: 'أ', nameEn: 'Alice' }, { nameAr: 'ب', nameEn: 'Bob' }],
    [{ day: 'Sun', period: 1, teacherEn: 'Alice' }],
    'Sun',
    1
  );
  assert.deepEqual(subs, [{ nameAr: 'ب', nameEn: 'Bob' }]);
});

test('tax return, balance sheet, and enrollment stats summarize accurately', () => {
  const tax = computeTaxReturnSummary({
    invoices: [{ amount: 10000, discount: 1000 }],
    salesReturns: [{ amount: 500 }],
    vatRatePct: 15,
  });
  assert.equal(tax.netTaxableSales, 8500);
  assert.equal(tax.outputVat, 1275);

  const bs = computeBalanceSheetSummary([
    { code: '1000', nameAr: 'أصول', nameEn: 'Assets', type: 'asset', balance: 150000 },
    { code: '2000', nameAr: 'التزامات', nameEn: 'Liabilities', type: 'liability', balance: 50000 },
    { code: '3000', nameAr: 'ملكية', nameEn: 'Equity', type: 'equity', balance: 80000 },
    { code: '4000', nameAr: 'إيرادات', nameEn: 'Revenue', type: 'revenue', balance: 30000 },
    { code: '5000', nameAr: 'مصروفات', nameEn: 'Expense', type: 'expense', balance: 10000 },
  ]);
  assert.equal(bs.currentPeriodSurplus, 20000);
  assert.equal(bs.totalEquity, 100000);
  assert.equal(bs.balanced, true);

  const stats = computeEnrollmentStatsByGrade([
    { gradeLevel: 'Grade 10', gender: 'male', status: 'active' },
    { gradeLevel: 'Grade 10', gender: 'female', status: 'active' },
    { gradeLevel: 'Grade 10', gender: 'female', status: 'graduated' },
  ]);
  assert.deepEqual(stats, [{ gradeLevel: 'Grade 10', male: 1, female: 1, total: 2 }]);
});
