import { evaluateDomainInMemory, type DomainEvalContext, type DomainNode } from '@momken/metadata';
import { roundMoney } from '@momken/shared';

export type AggregationOp = 'count' | 'sum' | 'avg' | 'min' | 'max';

export interface ReportMeasureDef {
  key: string;
  field: string;
  op: AggregationOp;
  labelEn: string;
  labelAr: string;
}

export interface ReportDatasetDef {
  code: string;
  modelCode: string;
  titleEn: string;
  titleAr: string;
  baseDomain?: DomainNode;
  groupByField?: string;
  measures: ReportMeasureDef[];
}

export interface PrintTemplateSpec {
  id: string;
  tenantId: string;
  code: string;
  moduleCode: string;
  nameEn: string;
  nameAr: string;
  paperSize: 'A4' | 'Letter' | 'CR80';
  orientation: 'portrait' | 'landscape';
  marginMm: number;
  showOrgHeader: boolean;
  showQrVerification: boolean;
  showWatermark: boolean;
  watermarkText: string;
  footerNoteEn: string;
  footerNoteAr: string;
  accentHex: string;
}

export interface AggregatedReportRow {
  groupKey: string;
  metrics: Record<string, number>;
}

export function runDatasetAggregation(input: {
  dataset: ReportDatasetDef;
  records: Array<Record<string, unknown>>;
  allowedFields: ReadonlySet<string>;
  context?: DomainEvalContext;
  runtimeDomain?: DomainNode;
}): AggregatedReportRow[] {
  const filtered = input.records.filter((rec) => {
    const baseOk = evaluateDomainInMemory(input.dataset.baseDomain, rec, input.context, input.allowedFields);
    const runOk = evaluateDomainInMemory(input.runtimeDomain, rec, input.context, input.allowedFields);
    return baseOk && runOk;
  });

  const groups = new Map<string, Array<Record<string, unknown>>>();
  for (const rec of filtered) {
    const groupKey = input.dataset.groupByField ? String(rec[input.dataset.groupByField] ?? 'Other') : 'all';
    const arr = groups.get(groupKey) ?? [];
    arr.push(rec);
    groups.set(groupKey, arr);
  }

  const rows: AggregatedReportRow[] = [];
  for (const [groupKey, items] of groups.entries()) {
    const metrics: Record<string, number> = {};
    for (const m of input.dataset.measures) {
      if (m.op === 'count') {
        metrics[m.key] = items.length;
        continue;
      }
      const nums = items.map((i) => Number(i[m.field])).filter((n) => Number.isFinite(n));
      if (nums.length === 0) {
        metrics[m.key] = 0;
        continue;
      }
      if (m.op === 'sum') metrics[m.key] = roundMoney(nums.reduce((a, b) => a + b, 0));
      else if (m.op === 'avg') metrics[m.key] = roundMoney(nums.reduce((a, b) => a + b, 0) / nums.length);
      else if (m.op === 'min') metrics[m.key] = Math.min(...nums);
      else if (m.op === 'max') metrics[m.key] = Math.max(...nums);
    }
    rows.push({ groupKey, metrics });
  }
  return rows;
}
