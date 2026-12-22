'use client';

import * as React from 'react';
import { evaluateSafeExpression, type IrModelDef } from '@momken/metadata';
import { Card, CardContent, CardHeader, CardTitle, MetricStrip } from '@manara/ui';
import type { UiDocumentSchema } from '../schema/ui-document';
import { DynamicFormEngine } from './DynamicFormEngine';
import { DynamicListEngine } from './DynamicListEngine';

export function UiDocumentRenderer({
  document,
  model,
  records,
  activeRecord,
  language,
  onFormSubmit,
  onRowClick,
}: {
  document: UiDocumentSchema;
  model: IrModelDef;
  records: Array<Record<string, unknown>>;
  activeRecord?: Record<string, unknown>;
  language: 'ar' | 'en';
  onFormSubmit?: (values: Record<string, unknown>) => void;
  onRowClick?: (row: Record<string, unknown>) => void;
}) {
  const frameClass =
    document.layout.frame === 'editorial'
      ? 'max-w-5xl mx-auto space-y-5'
      : document.layout.frame === 'dense-grid'
        ? 'space-y-3'
        : 'space-y-4';

  return (
    <div className={frameClass}>
      {document.nodes.map((node) => {
        if (node.type === 'metric_strip') {
          return (
            <MetricStrip
              key={node.id}
              items={node.metrics.map((m) => {
                let val: unknown = 0;
                try {
                  val = evaluateSafeExpression(m.valueExpr, {
                    recordsCount: records.length,
                    record: activeRecord ?? {},
                  });
                } catch {
                  val = 0;
                }
                return {
                  label: language === 'ar' ? m.labelAr : m.labelEn,
                  value: String(val ?? 0),
                  tone: m.tone,
                };
              })}
            />
          );
        }

        if (node.type === 'data_table') {
          const cols = node.columns.map((c) => {
            const meta = model.fields.find((f) => f.name === c.field);
            return {
              id: c.field,
              accessorKey: c.field,
              header: (language === 'ar' ? c.labelAr || meta?.labelAr : c.labelEn || meta?.labelEn) || c.field,
              sortable: c.sortable !== false,
            };
          });
          return (
            <DynamicListEngine
              key={node.id}
              data={records}
              columns={cols}
              language={language}
              pageSize={node.pageSize ?? 10}
              exportFilename={node.enableExport ? document.code : undefined}
              onRowClick={onRowClick}
            />
          );
        }

        if (node.type === 'form_section') {
          return (
            <Card key={node.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {language === 'ar' ? node.titleAr : node.titleEn}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <DynamicFormEngine
                  key={`${node.id}-${String(activeRecord?.id ?? 'new')}`}
                  fields={node.fields}
                  modelFields={model.fields}
                  defaultValues={activeRecord ?? {}}
                  language={language}
                  columns={node.columns ?? 2}
                  onSubmit={(vals) => onFormSubmit?.(vals)}
                />
              </CardContent>
            </Card>
          );
        }

        if (node.type === 'kanban_board') {
          return (
            <div key={node.id} className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {node.columns.map((col) => {
                const cards = records.filter((r) => String(r[node.groupField] ?? '') === col.value);
                return (
                  <div key={col.value} className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>{language === 'ar' ? col.labelAr : col.labelEn}</span>
                      <span className="tabular-nums text-muted-foreground font-mono">{cards.length}</span>
                    </div>
                    <div className="space-y-2">
                      {cards.map((card, idx) => (
                        <button
                          key={String(card.id ?? idx)}
                          type="button"
                          onClick={() => onRowClick?.(card)}
                          className="w-full text-start rounded-md border border-border bg-card p-2.5 hover:border-primary/40 transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-medium text-foreground truncate">
                            {String(card[node.titleField] ?? '')}
                          </div>
                          {node.subtitleField ? (
                            <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                              {String(card[node.subtitleField] ?? '')}
                            </div>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
