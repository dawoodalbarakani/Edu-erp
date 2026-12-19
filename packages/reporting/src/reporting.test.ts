import test from 'node:test';
import assert from 'node:assert/strict';
import { runDatasetAggregation, type ReportDatasetDef } from './index';

test('runDatasetAggregation filters with safe DomainNode and aggregates grouped measures', () => {
  const dataset: ReportDatasetDef = {
    code: 'finance.revenue_by_branch',
    modelCode: 'finance.invoice',
    titleEn: 'Revenue by Branch',
    titleAr: 'الإيرادات حسب الفرع',
    baseDomain: ['status', '!=', 'void'],
    groupByField: 'branchId',
    measures: [
      { key: 'invoiceCount', field: 'id', op: 'count', labelEn: 'Count', labelAr: 'العدد' },
      { key: 'totalBilled', field: 'totalAmount', op: 'sum', labelEn: 'Total', labelAr: 'الإجمالي' },
    ],
  };

  const rows = runDatasetAggregation({
    dataset,
    allowedFields: new Set(['id', 'branchId', 'status', 'totalAmount']),
    records: [
      { id: '1', branchId: 'RYD', status: 'paid', totalAmount: 1000 },
      { id: '2', branchId: 'RYD', status: 'partial', totalAmount: 500 },
      { id: '3', branchId: 'RYD', status: 'void', totalAmount: 9999 },
      { id: '4', branchId: 'JED', status: 'paid', totalAmount: 800 },
    ],
  });

  const ryd = rows.find((r) => r.groupKey === 'RYD');
  const jed = rows.find((r) => r.groupKey === 'JED');
  assert.equal(ryd?.metrics.invoiceCount, 2);
  assert.equal(ryd?.metrics.totalBilled, 1500);
  assert.equal(jed?.metrics.totalBilled, 800);
});
