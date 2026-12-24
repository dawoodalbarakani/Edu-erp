import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceTowardPoint,
  autoAssignDailyCovers,
  buildCoverSheetCsv,
  buildEarlyWarningCsv,
  buildGpsPingsCsv,
  buildMessageLogsCsv,
  buildPortalExcusesCsv,
  buildPortalInvoicesCsv,
  buildPortalTranscriptCsv,
  buildPunchLogsCsv,
  buildReadReceiptsCsv,
  buildTripLogsCsv,
  buildWebhookDeliveriesCsv,
  buildWebhookPayloadEnvelope,
  bulkUpdateStopBoarding,
  calculateBearingDeg,
  calculateStopEtas,
  canTransitionTripStatus,
  computeAggregateReceiptsSummary,
  computeAnnouncementChannelBreakdown,
  computeEarlyWarningSummary,
  computeScheduleVarianceMinutes,
  computeWhatsAppHealthSummary,
  getWhatsAppTemplateMeta,
  simulateWhatsAppStatusTransition,
  WHATSAPP_TEMPLATE_CATALOG,
  computeStudentPortalSummary,
  computeTripProgressPct,
  computeWebhookHealthSummary,
  convertScoreToCurriculumGrade,
  createDefaultWebhookSubscriptions,
  createGeoProjector,
  createInitialExpansionState,
  createInitialPortalState,
  easeInOutCubic,
  evaluateStudentRisk,
  formatProjectedArrivalClock,
  generateCoverSlotsFromAbsence,
  getExcludedSubstituteCandidates,
  haversineDistanceKm,
  lerpAngleDeg,
  lerpCoord,
  matchesOneRosterFilter,
  parseOneRosterFilter,
  rankSubstituteCandidates,
  resolveWebhookIntegrationForEvent,
  simulateWebhookRetry,
  summarizeAnnouncementReceipts,
  summarizeDailyCoverBoard,
} from './enterprise-expansion';

test('initial expansion workspace factory returns independent nested state snapshots', () => {
  const first = createInitialExpansionState();
  const second = createInitialExpansionState();

  assert.notEqual(first, second);
  assert.notEqual(first.trips, second.trips);
  assert.notEqual(first.trips[0], second.trips[0]);
  assert.notEqual(first.trips[0].stops, second.trips[0].stops);
  assert.notEqual(first.trips[0].boarding, second.trips[0].boarding);
  assert.equal(first.activeFramework, 'national_sa');
  assert.ok(first.trips.length > 0);
  assert.ok(first.teachers.length > 0);
  assert.ok(first.webhookDeliveries && first.webhookDeliveries.length > 0);

  first.trips[0].routeNameEn = 'mutated';
  first.trips[0].stops[0].nameEn = 'mutated stop';
  first.trips[0].boarding[0].status = 'absent_no_show';

  assert.notEqual(second.trips[0].routeNameEn, 'mutated');
  assert.notEqual(second.trips[0].stops[0].nameEn, 'mutated stop');
  assert.notEqual(second.trips[0].boarding[0].status, 'absent_no_show');
});

test('multi-curriculum grade conversion maps scores accurately across National, IB, Cambridge, and US frameworks', () => {
  assert.equal(convertScoreToCurriculumGrade(96, 'national_sa').symbol, 'A+');
  assert.equal(convertScoreToCurriculumGrade(45, 'national_sa').passing, false);
  assert.equal(convertScoreToCurriculumGrade(84, 'ib_dp').symbol, '6');
  assert.equal(convertScoreToCurriculumGrade(58, 'ib_dp').passing, true);
  assert.equal(convertScoreToCurriculumGrade(92, 'cambridge_igcse').symbol, 'A*');
  assert.equal(convertScoreToCurriculumGrade(15, 'cambridge_igcse').symbol, 'U');
  assert.equal(convertScoreToCurriculumGrade(94, 'us_gpa').points, 4.0);
  assert.equal(convertScoreToCurriculumGrade(88, 'us_gpa').symbol, 'B+');
});

test('transport trip state machine enforces valid transitions and progress percentage', () => {
  assert.equal(canTransitionTripStatus('scheduled', 'active'), true);
  assert.equal(canTransitionTripStatus('active', 'completed'), true);
  assert.equal(canTransitionTripStatus('completed', 'active'), false);
  assert.equal(canTransitionTripStatus('scheduled', 'completed'), false);
  assert.equal(computeTripProgressPct(4, 2, 'active'), 50);
  assert.equal(computeTripProgressPct(4, 1, 'completed'), 100);
  assert.equal(computeTripProgressPct(4, 0, 'scheduled'), 0);
});

test('haversine and stop ETA calculator computes cumulative monotonic ETAs', () => {
  const dist = haversineDistanceKm(24.6949, 46.6850, 24.7136, 46.6753);
  assert.ok(dist > 1.5 && dist < 3.5);
  const etas = calculateStopEtas({
    currentStopSeq: 1,
    currentLat: 24.6949,
    currentLng: 46.6850,
    speedKph: 30,
    stops: [
      { id: 's1', sequence: 1, nameEn: 'Start', nameAr: 'البداية', lat: 24.6949, lng: 46.6850, scheduledTime: '06:25' },
      { id: 's2', sequence: 2, nameEn: 'Mid', nameAr: 'الوسط', lat: 24.6895, lng: 46.6871, scheduledTime: '06:34' },
      { id: 's3', sequence: 3, nameEn: 'Campus', nameAr: 'المدرسة', lat: 24.7136, lng: 46.6753, scheduledTime: '07:00' },
    ],
  });
  assert.equal(etas[0].status, 'passed');
  assert.equal(etas[1].status, 'next');
  assert.equal(etas[2].status, 'upcoming');
  assert.ok(etas[2].etaMinutes > etas[1].etaMinutes);
});

test('teacher substitution ranker excludes conflicts and prioritizes matching subject and lower load', () => {
  const ranked = rankSubstituteCandidates({
    absentTeacherId: 'tch-absent',
    branchId: 'br-1',
    subject: 'Mathematics',
    dayOfWeek: 'Tue',
    period: 2,
    candidates: [
      { teacherId: 'tch-absent', nameEn: 'Absent', nameAr: 'غائب', branchId: 'br-1', subjects: ['Mathematics'], busyPeriods: [], dailyPeriodLoad: 0, weeklyCoverCount: 0 },
      { teacherId: 'tch-busy', nameEn: 'Busy', nameAr: 'مشغول', branchId: 'br-1', subjects: ['Mathematics'], busyPeriods: [{ dayOfWeek: 'Tue', period: 2 }], dailyPeriodLoad: 1, weeklyCoverCount: 0 },
      { teacherId: 'tch-general', nameEn: 'General', nameAr: 'عام', branchId: 'br-1', subjects: ['History'], busyPeriods: [], dailyPeriodLoad: 3, weeklyCoverCount: 1 },
      { teacherId: 'tch-math', nameEn: 'Math Free', nameAr: 'رياضيات متاح', branchId: 'br-1', subjects: ['Mathematics'], busyPeriods: [], dailyPeriodLoad: 2, weeklyCoverCount: 0 },
    ],
  });
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].teacherId, 'tch-math');
  assert.equal(ranked[0].subjectMatch, true);
});

test('announcement read receipts summary deduplicates repeated reads idempotently', () => {
  const summary = summarizeAnnouncementReceipts(
    ['u1', 'u2', 'u3', 'u4'],
    [
      { announcementId: 'a1', userId: 'u1', readAt: '2026-12-22T01:00:00Z', acknowledgedAt: null, channel: 'portal' },
      { announcementId: 'a1', userId: 'u1', readAt: '2026-12-22T01:05:00Z', acknowledgedAt: '2026-12-22T01:05:00Z', channel: 'portal' },
      { announcementId: 'a1', userId: 'u2', readAt: '2026-12-22T02:00:00Z', acknowledgedAt: null, channel: 'whatsapp_sandbox' },
      { announcementId: 'other', userId: 'u3', readAt: '2026-12-22T02:00:00Z', acknowledgedAt: null, channel: 'portal' },
    ],
    'a1'
  );
  assert.deepEqual(summary, {
    totalRecipients: 4,
    readCount: 2,
    unreadCount: 2,
    acknowledgedCount: 1,
    reachPct: 50,
  });
});

test('early warning risk engine computes explainable tier and factor breakdown', () => {
  const critical = evaluateStudentRisk({
    studentId: 's1',
    absenceRatePct: 24,
    consecutiveAbsences: 5,
    gradeDropPct: 25,
    behaviorIncidents: 4,
    missingTasks: 5,
  });
  assert.equal(critical.tier, 'critical');
  assert.ok(critical.score >= 70);
  assert.equal(critical.factors.length, 5);

  const low = evaluateStudentRisk({
    studentId: 's2',
    absenceRatePct: 2,
    consecutiveAbsences: 0,
    gradeDropPct: 0,
    behaviorIncidents: 0,
    missingTasks: 0,
  });
  assert.equal(low.tier, 'low');
  assert.equal(low.score, 0);
});

test('OneRoster v1.2 filter parser supports escaped quotes, delta sync, and blocks disallowed fields', () => {
  const parsed = parseOneRosterFilter("status='active' AND dateLastModified>'2026-01-01T00:00:00Z'");
  assert.equal(parsed.combinator, 'AND');
  assert.equal(matchesOneRosterFilter({ status: 'active', dateLastModified: '2026-12-22T00:00:00Z' }, parsed), true);
  assert.equal(matchesOneRosterFilter({ status: 'tobedeleted', dateLastModified: '2026-12-22T00:00:00Z' }, parsed), false);

  const escaped = parseOneRosterFilter("sourcedId='o''connor'");
  assert.equal(escaped.clauses[0].value, "o'connor");

  assert.throws(() => parseOneRosterFilter("passwordHash='secret'"), /Unsupported OneRoster filter field/);
  assert.throws(() => parseOneRosterFilter("status='active'; DROP TABLE Student"), /Invalid OneRoster filter clause/);
});

test('generateCoverSlotsFromAbsence produces non-duplicate open slots from timetable', () => {
  const absence = {
    id: 'abs-test',
    branchId: 'branch-riyadh',
    serviceDate: '2026-12-22',
    dayOfWeek: 'Tue',
    teacherId: 'tch-1',
    teacherNameEn: 'Dr. Faisal',
    teacherNameAr: 'د. فيصل',
    reason: 'sick_leave' as const,
    reportedAt: '2026-12-22T06:00:00Z',
  };
  const schedules = [
    { id: 's1', teacherId: 'tch-1', branchId: 'branch-riyadh', dayOfWeek: 'Tue', period: 2, startTime: '08:40', endTime: '09:25', sectionLabel: '12-A', roomLabel: 'R-301', subjectEn: 'Physics', subjectAr: 'الفيزياء' },
    { id: 's2', teacherId: 'tch-1', branchId: 'branch-riyadh', dayOfWeek: 'Tue', period: 5, startTime: '11:30', endTime: '12:15', sectionLabel: '11-A', roomLabel: 'R-304', subjectEn: 'Mathematics', subjectAr: 'الرياضيات' },
    { id: 's3', teacherId: 'tch-2', branchId: 'branch-riyadh', dayOfWeek: 'Tue', period: 4, startTime: '10:40', endTime: '11:25', sectionLabel: '9-B', roomLabel: 'IT-1', subjectEn: 'CS', subjectAr: 'حاسب' },
  ];
  const created = generateCoverSlotsFromAbsence({ absence, schedules, existingSlots: [] });
  assert.equal(created.length, 2);
  assert.deepEqual(created.map((s) => s.period), [2, 5]);

  // Re-running with existing slots is idempotent
  const dup = generateCoverSlotsFromAbsence({ absence, schedules, existingSlots: created });
  assert.equal(dup.length, 0);
});

test('autoAssignDailyCovers prevents double-booking, excludes absent faculty, and maximizes specialists', () => {
  const initial = createInitialExpansionState();
  const absentIds = new Set(initial.dailyAbsences.map((a) => a.teacherId));
  const result = autoAssignDailyCovers({
    coverSlots: initial.coverSlots,
    teachers: initial.teachers,
    absentTeacherIds: absentIds,
    serviceDate: '2026-12-22',
  });
  assert.equal(result.summary.totalEvaluated, 4);
  assert.equal(result.summary.assignedCount, 4);
  assert.equal(result.summary.unassignedCount, 0);
  assert.ok(result.summary.specialistMatches >= 3);

  // Ensure no absent teacher was assigned
  for (const a of result.assignments) {
    assert.equal(absentIds.has(a.teacherId), false);
  }

  // Apply proposals and verify zero double-booking conflicts in summary
  const updatedSlots = initial.coverSlots.map((slot) => {
    const match = result.assignments.find((a) => a.slotId === slot.id);
    return match
      ? {
          ...slot,
          substituteTeacherId: match.teacherId,
          substituteTeacherEn: match.teacherNameEn,
          substituteTeacherAr: match.teacherNameAr,
          status: 'assigned' as const,
          assignmentMode: 'auto' as const,
          matchScore: match.score,
          subjectMatch: match.subjectMatch,
        }
      : slot;
  });
  const board = summarizeDailyCoverBoard({
    coverSlots: updatedSlots,
    teachers: initial.teachers,
    dailyAbsences: initial.dailyAbsences,
    serviceDate: '2026-12-22',
    dayOfWeek: 'Tue',
  });
  assert.equal(board.coveragePct, 100);
  assert.equal(board.doubleBookConflicts, 0);

  // Verify excluded reasons classify busy/absent correctly for cov-2 (Tue P2, Sami)
  const excluded = getExcludedSubstituteCandidates({
    candidates: initial.teachers,
    slot: initial.coverSlots.find((s) => s.id === 'cov-2')!,
    coverSlots: initial.coverSlots,
    absentTeacherIds: absentIds,
  });
  assert.ok(excluded.some((e) => e.teacherId === 'tch-1' && e.reason === 'teaching_conflict'));
  assert.ok(excluded.some((e) => e.teacherId === 'tch-absent-2' && e.reason === 'absent_today'));
});

test('buildCoverSheetCsv neutralizes spreadsheet formula injection', () => {
  const csv = buildCoverSheetCsv(
    [
      {
        id: 'x',
        branchId: 'b1',
        serviceDate: '2026-12-22',
        dayOfWeek: 'Tue',
        period: 1,
        startTime: '07:45',
        sectionLabel: '=CMD|calc',
        subjectEn: 'Math',
        subjectAr: 'رياضيات',
        absentTeacherId: 'a1',
        absentTeacherEn: 'Teacher A',
        absentTeacherAr: 'معلم أ',
        substituteTeacherId: null,
        substituteTeacherEn: null,
        substituteTeacherAr: null,
        status: 'open',
      },
    ],
    'en'
  );
  assert.ok(csv.includes("\"'=CMD|calc\""));
});

test('GPS interpolation, shortest-arc bearing lerp, and geo projector work accurately', () => {
  const north = calculateBearingDeg(24.7, 46.6, 24.8, 46.6);
  assert.ok(north < 1 || north > 359);
  const east = calculateBearingDeg(24.7, 46.6, 24.7, 46.7);
  assert.ok(east > 85 && east < 95);

  const mid = lerpCoord({ lat: 24.6, lng: 46.6 }, { lat: 24.8, lng: 46.8 }, 0.5);
  assert.ok(Math.abs(mid.lat - 24.7) < 1e-9);
  assert.ok(Math.abs(mid.lng - 46.7) < 1e-9);

  // Crossing 355° -> 5° must pass through 0°, not 180°
  const angleMid = lerpAngleDeg(355, 5, 0.5);
  assert.ok(angleMid < 1 || angleMid > 359);

  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);

  const step = advanceTowardPoint({
    from: { lat: 24.6949, lng: 46.6850 },
    to: { lat: 24.7136, lng: 46.6753 },
    stepFraction: 0.5,
  });
  assert.equal(step.arrived, false);
  assert.ok(step.remainingKm > 0.5);

  const projector = createGeoProjector(
    [
      { lat: 24.68, lng: 46.61 },
      { lat: 24.81, lng: 46.71 },
    ],
    800,
    500,
    40
  );
  const pMin = projector.project({ lat: 24.68, lng: 46.61 });
  const pMax = projector.project({ lat: 24.81, lng: 46.71 });
  assert.ok(pMin.y > pMax.y); // higher latitude renders higher on screen
  assert.ok(pMax.x > pMin.x); // higher longitude renders farther right
});

test('schedule ETA clock projection and trip/GPS CSV exporters neutralize formula injection', () => {
  assert.equal(formatProjectedArrivalClock('06:27', 12), '06:39');
  assert.equal(computeScheduleVarianceMinutes('06:34', '06:39'), 5);
  assert.equal(computeScheduleVarianceMinutes('06:34', '06:32'), -2);

  const state = createInitialExpansionState();
  const tripsWithEvil = state.trips.map((t, i) =>
    i === 0 ? { ...t, routeNameEn: '=HYPERLINK("http://evil")' } : t
  );
  const logsCsv = buildTripLogsCsv(tripsWithEvil, state.driverEvents, 'en');
  assert.ok(logsCsv.includes("\"'=HYPERLINK"));

  const pingsWithEvil = [
    ...state.tripPings,
    { id: 'px', tripId: 'trip-r01-am', routeCode: '+BAD', lat: 24.7, lng: 46.6, speedKph: 30, heading: 90, recordedAt: '2026-12-22T06:29:00Z' },
  ];
  const pingsCsv = buildGpsPingsCsv(pingsWithEvil, state.trips, 'en');
  assert.ok(pingsCsv.includes("\"'+BAD\""));
});

test('read receipts channel/role breakdown and aggregate summary deduplicate accurately', () => {
  const state = createInitialExpansionState();
  const ann1 = state.announcements[0];
  const breakdown = computeAnnouncementChannelBreakdown(ann1);
  assert.equal(breakdown.portalCount, 1);
  assert.equal(breakdown.whatsappCount, 2);
  assert.equal(breakdown.unreadCount, 2);
  assert.equal(breakdown.byRole.length, 1);
  assert.equal(breakdown.byRole[0].role, 'parent');
  assert.equal(breakdown.byRole[0].reachPct, 60);
  assert.ok(breakdown.avgReadMinutes !== null && breakdown.avgReadMinutes > 0);

  const agg = computeAggregateReceiptsSummary(state.announcements);
  assert.equal(agg.announcementCount, 3);
  assert.equal(agg.totalTargets, 14);
  assert.equal(agg.totalRead, 8);
  assert.equal(agg.totalUnread, 6);
  assert.equal(agg.overallReachPct, 57);
  assert.equal(agg.totalRemindersSent, 2);

  const evilAnnouncements = state.announcements.map((a, i) =>
    i === 0 ? { ...a, titleEn: '=SUM(A1:A2)' } : a
  );
  const receiptsCsv = buildReadReceiptsCsv(evilAnnouncements, 'en');
  assert.ok(receiptsCsv.includes("\"'=SUM(A1:A2)\""));
});

test('early warning cohort summary and CSV exports compute accurately and neutralize formulas', () => {
  const state = createInitialExpansionState();
  const summary = computeEarlyWarningSummary(state.riskStudents, state.riskWeights);
  assert.equal(summary.total, 6);
  assert.equal(summary.critical, 2);
  assert.equal(summary.high, 1);
  assert.equal(summary.intervenedCount, 1);
  assert.equal(summary.unaddressedAtRisk, 2);
  assert.ok(summary.avgScore > 20 && summary.avgScore < 65);

  const evilStudents = state.riskStudents.map((s, i) =>
    i === 0 ? { ...s, nameEn: '@cmd' } : s
  );
  const riskCsv = buildEarlyWarningCsv(evilStudents, state.riskWeights, 'ib_dp', 'en');
  assert.ok(riskCsv.includes("\"'@cmd\""));

  const msgCsv = buildMessageLogsCsv(
    [{ ...state.messageLogs[0], bodyPreview: '+1234' }],
    'en'
  );
  assert.ok(msgCsv.includes("\"'+1234\""));

  const punchCsv = buildPunchLogsCsv(
    [{ ...state.punchLogs[0], resolvedName: '-bad' }],
    'en'
  );
  assert.ok(punchCsv.includes("\"'-bad\""));
});

test('webhook retry simulation transitions status, tracks attempt history, and exports formula-safe CSV', () => {
  const state = createInitialExpansionState();
  const deliveries = state.webhookDeliveries ?? [];
  assert.ok(deliveries.length >= 5);
  assert.ok(deliveries.some((d) => d.eventType === 'finance.invoice_posted'));

  const subs = createDefaultWebhookSubscriptions();
  assert.ok(subs.some((s) => s.subscribedEvents.includes('finance.invoice_posted')));

  const health = computeWebhookHealthSummary(deliveries);
  assert.equal(health.delivered, 3);
  assert.equal(health.failed, 1);
  assert.equal(health.retrying, 1);
  assert.equal(health.successRatePct, 60);
  assert.ok(health.avgLatencyMs > 0);

  const envelope = buildWebhookPayloadEnvelope({
    deliveryId: 'wh-test-1',
    eventType: 'finance.invoice_posted',
    summary: 'INV-900 posted',
    timestampIso: '2026-12-22T09:00:00Z',
  });
  assert.equal(envelope.event, 'finance.invoice_posted');
  assert.equal(envelope.source, 'manara-school-erp');

  const failedItem = deliveries.find((d) => d.status === 'failed')!;
  const backoffRetry = simulateWebhookRetry(failedItem, {
    forceFail: true,
    simulatedHttpStatus: 503,
    nowIso: '2026-12-22T07:55:00Z',
    latencyMs: 1920,
  });
  assert.equal(backoffRetry.status, 'retrying');
  assert.equal(backoffRetry.httpStatus, 503);
  assert.equal(backoffRetry.attemptHistory?.length, (failedItem.attemptHistory?.length ?? 1) + 1);

  const recovered = simulateWebhookRetry(backoffRetry, { nowIso: '2026-12-22T08:00:00Z', latencyMs: 145 });
  assert.equal(recovered.status, 'delivered');
  assert.equal(recovered.httpStatus, 200);
  assert.equal(recovered.attemptCount, backoffRetry.attemptCount + 1);
  assert.equal(recovered.nextRetryAt, null);
  assert.equal(recovered.errorMessage, null);

  const exhausted = simulateWebhookRetry(
    { ...failedItem, attemptCount: failedItem.maxAttempts - 1 },
    { forceFail: true, nowIso: '2026-12-22T08:05:00Z' }
  );
  assert.equal(exhausted.status, 'failed');
  assert.equal(exhausted.httpStatus, 504);

  const csv = buildWebhookDeliveriesCsv([{ ...failedItem, payloadSummary: '=SUM(A1:A5)' }], 'en');
  assert.ok(csv.includes("\"'=SUM(A1:A5)\""));
});

test('bulkUpdateStopBoarding updates only target stop students and respects onlyPending flag', () => {
  const sample = [
    { studentId: 's1', stopSeq: 1, status: 'boarded' as const, updatedAt: '2026-12-22T06:25:00Z' },
    { studentId: 's2', stopSeq: 2, status: 'pending' as const, updatedAt: null },
    { studentId: 's3', stopSeq: 2, status: 'absent_no_show' as const, updatedAt: '2026-12-22T06:29:00Z' },
    { studentId: 's4', stopSeq: 3, status: 'pending' as const, updatedAt: null },
  ];

  const pendingOnly = bulkUpdateStopBoarding(sample, 2, 'boarded', '2026-12-22T06:34:00Z', { onlyPending: true });
  assert.equal(pendingOnly.changedStudents.length, 1);
  assert.equal(pendingOnly.changedStudents[0].studentId, 's2');
  assert.equal(pendingOnly.updated[2].status, 'absent_no_show');
  assert.equal(pendingOnly.updated[3].status, 'pending');

  const forceAllStop2 = bulkUpdateStopBoarding(sample, 2, 'dropped', '2026-12-22T07:05:00Z');
  assert.equal(forceAllStop2.changedStudents.length, 2);
});

test('portal domain summary, excuse webhook routing, and formula-safe CSV exports work accurately', () => {
  const portal = createInitialPortalState();
  const summary = computeStudentPortalSummary('stu-001', portal);
  assert.equal(summary.pendingHomework, 2);
  assert.equal(summary.submittedHomework, 1);
  assert.equal(summary.pendingExcuses, 1);

  const subResolution = resolveWebhookIntegrationForEvent('portal.excuse_submitted');
  assert.equal(subResolution.integrationName, 'Staff & Parent Notification Relay');

  const transcriptCsv = buildPortalTranscriptCsv(
    [
      {
        studentNo: 'MNR-26-1001',
        studentName: '=CMD()',
        subjectCode: 'MATH-301',
        subjectName: 'Math',
        term: 'Term 2',
        midterm: 29,
        coursework: 19,
        finalExam: 48,
        total: 96,
        letter: 'A+',
      },
    ],
    'en'
  );
  assert.ok(transcriptCsv.includes("\"'=CMD()\""));

  const excusesCsv = buildPortalExcusesCsv(
    [{ ...portal.excuses[0], reason: '+HYPERLINK("http://evil")' }],
    'en'
  );
  assert.ok(excusesCsv.includes("\"'+HYPERLINK"));

  const invoicesCsv = buildPortalInvoicesCsv(
    [
      {
        invoiceNo: 'INV-2026-881',
        studentName: '-Formula',
        category: 'tuition',
        dueDate: '2026-12-28',
        total: 26000,
        paid: 26000,
        balance: 0,
        status: 'paid',
      },
    ],
    'en'
  );
  assert.ok(invoicesCsv.includes("\"'-Formula\""));
});

test('WhatsApp template catalog, health summary, and status transition helpers work accurately', () => {
  assert.ok(WHATSAPP_TEMPLATE_CATALOG.length >= 10);
  const admTpl = getWhatsAppTemplateMeta('admission_status_update');
  assert.equal(admTpl?.triggerEvent, 'admission.status_changed');

  const initial = [
    { id: 'm1', channel: 'whatsapp_sandbox' as const, templateCode: 'bus_boarding_alert', recipientLabel: '+966500000001', bodyPreview: 'Boarded', status: 'delivered_sandbox' as const, createdAt: '2026-12-22T07:00:00Z' },
    { id: 'm2', channel: 'whatsapp_sandbox' as const, templateCode: 'fee_due_reminder', recipientLabel: '+966500000002', bodyPreview: 'Due', status: 'read' as const, createdAt: '2026-12-22T07:05:00Z' },
    { id: 'm3', channel: 'whatsapp_sandbox' as const, templateCode: 'admission_status_update', recipientLabel: '+966500000003', bodyPreview: 'Approved', status: 'failed' as const, createdAt: '2026-12-22T07:10:00Z' },
    { id: 'm4', channel: 'whatsapp_sandbox' as const, templateCode: 'teacher_cover_assigned', recipientLabel: '+966500000004', bodyPreview: 'Cover', status: 'queued' as const, createdAt: '2026-12-22T07:15:00Z' },
  ];
  const summary = computeWhatsAppHealthSummary(initial);
  assert.equal(summary.total, 4);
  assert.equal(summary.delivered, 2);
  assert.equal(summary.read, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.queued, 1);
  assert.equal(summary.deliveryRatePct, 50);

  const retried = simulateWhatsAppStatusTransition(initial[2], 'delivered_sandbox', { nowIso: '2026-12-22T07:20:00Z' });
  assert.equal(retried.status, 'delivered_sandbox');
  assert.equal(retried.retryCount, 1);
  assert.equal(retried.lastError, null);

  const read = simulateWhatsAppStatusTransition(retried, 'read', { nowIso: '2026-12-22T07:25:00Z' });
  assert.equal(read.status, 'read');
  assert.equal(read.retryCount, 1);

  const failedAgain = simulateWhatsAppStatusTransition(read, 'failed', { errorMessage: 'Rate limited', nowIso: '2026-12-22T07:30:00Z' });
  assert.equal(failedAgain.status, 'failed');
  assert.equal(failedAgain.lastError, 'Rate limited');
});
