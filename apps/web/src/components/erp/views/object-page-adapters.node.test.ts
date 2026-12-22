import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_AUDIT,
  INITIAL_BRANCHES,
  INITIAL_FEE_PLANS,
  INITIAL_INVOICES,
  INITIAL_POS,
  INITIAL_STAFF,
  INITIAL_STUDENTS,
} from '@manara/domain';
import {
  buildBranchObjectFacets,
  buildFeePlanFacets,
  buildObjectDeepLinkSearch,
  buildPurchaseOrderFacets,
  computeLiveBranchMetrics,
  computeLiveFeePlanMetrics,
  filterEntityAuditTimeline,
  parseObjectDeepLinkSearch,
  validateBranchDraft,
  validateFeePlanDraft,
  validatePurchaseOrderDraft,
} from './object-page-adapters';

test('computeLiveBranchMetrics aggregates students, staff, invoices, and occupancy accurately', () => {
  const riyadh = INITIAL_BRANCHES[0]!;
  const metrics = computeLiveBranchMetrics(riyadh, INITIAL_STUDENTS, INITIAL_STAFF, INITIAL_INVOICES);
  assert.ok(metrics.activeStudents >= 3);
  assert.ok(metrics.billedTotal > 0);
  assert.ok(metrics.occupancyPercent >= 0 && metrics.occupancyPercent <= 100);

  const facets = buildBranchObjectFacets(riyadh, metrics, 'en');
  assert.equal(facets.length, 5);
  assert.equal(facets[0]!.kind, 'datapoint');
  assert.equal(facets[1]!.kind, 'progress');
  assert.equal(facets[2]!.kind, 'rating');
  assert.equal(facets[3]!.kind, 'form');
  assert.equal(facets[4]!.kind, 'contact');
});

test('computeLiveFeePlanMetrics matches plan invoices and computes collection ratio', () => {
  const plan = INITIAL_FEE_PLANS[0]!;
  const metrics = computeLiveFeePlanMetrics(plan, INITIAL_INVOICES, INITIAL_STUDENTS);
  assert.ok(metrics.matchedStudentsCount >= 1);
  assert.ok(metrics.collectionPercent >= 0 && metrics.collectionPercent <= 100);

  const facets = buildFeePlanFacets(plan, INITIAL_BRANCHES[0], metrics, 'SAR', 'ar');
  assert.equal(facets.length, 5);
  assert.equal(facets[3]!.kind, 'form');
});

test('buildPurchaseOrderFacets builds 5 header facets for live procurement record', () => {
  const po = INITIAL_POS[0]!;
  const branch = INITIAL_BRANCHES.find((b) => b.id === po.branchId);
  const facets = buildPurchaseOrderFacets(po, branch, 'SAR', 100000, 'en');
  assert.equal(facets.length, 5);
  assert.equal(facets[0]!.label, 'Purchase Order Value');
});

test('validatePurchaseOrderDraft, validateBranchDraft, and validateFeePlanDraft emit errors & success messages', () => {
  const badPo = validatePurchaseOrderDraft(
    {
      vendorAr: '',
      vendorEn: '',
      branchId: 'br-riyadh',
      category: '',
      amount: 0,
      requestedDate: '2026-12-21',
      status: 'draft',
    },
    'en'
  );
  assert.equal(badPo.filter((m) => m.severity === 'error').length, 3);
  assert.equal(badPo.filter((m) => m.severity === 'warning').length, 1);

  const goodPo = validatePurchaseOrderDraft(
    {
      vendorAr: 'شركة النخبة',
      vendorEn: 'Elite Tech Co.',
      branchId: 'br-riyadh',
      category: 'STEM Equipment',
      amount: 12000,
      requestedDate: '2026-12-21',
      status: 'pending',
    },
    'en'
  );
  assert.equal(goodPo[0]!.severity, 'success');

  const badBranch = validateBranchDraft(
    {
      code: '',
      nameAr: '',
      nameEn: '',
      cityAr: 'الخبر',
      cityEn: 'Khobar',
      principalAr: 'أ. فيصل',
      principalEn: 'Faisal',
      phone: '+966 13',
      capacity: 10,
      defaultLanguage: 'ar',
      status: 'active',
      stagesAr: 'K-12',
      stagesEn: 'K-12',
    },
    'en'
  );
  assert.equal(badBranch.filter((m) => m.severity === 'error').length, 3);

  const badPlan = validateFeePlanDraft(
    {
      code: '',
      branchId: 'br-riyadh',
      gradeLevel: 'Grade 10',
      category: 'tuition',
      nameAr: '',
      nameEn: '',
      annualAmount: -5,
      installmentsCount: 2,
      term: 'Term 2',
      siblingDiscountPercent: 10,
      autoGenerateOnEnroll: true,
      active: true,
    },
    'ar'
  );
  assert.equal(badPlan.filter((m) => m.severity === 'error').length, 3);
});

test('filterEntityAuditTimeline and object deep-link query serialization round-trip cleanly', () => {
  const entries = filterEntityAuditTimeline(INITIAL_AUDIT, ['RUH-HQ', 'br-riyadh'], 'br-riyadh', 'en');
  assert.ok(entries.length >= 1);

  const query = buildObjectDeepLinkSearch({ kind: 'po', id: 'po-1' });
  assert.equal(query, '?kind=po&id=po-1');
  assert.deepEqual(parseObjectDeepLinkSearch(query), { kind: 'po', id: 'po-1' });
  assert.equal(parseObjectDeepLinkSearch('?kind=unknown&id=123'), null);
});
