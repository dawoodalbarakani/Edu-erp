'use client';

import * as React from 'react';
import { Button } from './components/primitives';
import { navigateRecords, type DataBlock, type RecordNavigation } from './form-blocks';

export interface FormBlockNavigationProps {
  block: DataBlock;
  language: 'ar' | 'en';
  onNavigate: (action: RecordNavigation, nextBlock: DataBlock) => void;
  className?: string;
}

/** Compact Oracle Forms-style record navigation for a bound Data Block. */
export function FormBlockNavigation({ block, language, onNavigate, className }: FormBlockNavigationProps) {
  const isAr = language === 'ar';
  const count = block.records.length;
  const index = block.currentIndex;
  const empty = count === 0;
  const labels: Array<{ action: RecordNavigation; label: string; disabled: boolean }> = [
    { action: 'first', label: isAr ? 'الأول' : 'First', disabled: empty || index <= 0 },
    { action: 'previous', label: isAr ? 'السابق' : 'Previous', disabled: empty || index <= 0 },
    { action: 'next', label: isAr ? 'التالي' : 'Next', disabled: empty || index >= count - 1 },
    { action: 'last', label: isAr ? 'الأخير' : 'Last', disabled: empty || index >= count - 1 },
  ];

  return (
    <nav aria-label={isAr ? 'التنقل بين سجلات النموذج' : 'Form record navigation'} className={className}>
      <div className="flex flex-wrap items-center gap-1.5">
        {labels.map(({ action, label, disabled }) => (
          <Button
            key={action}
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            aria-label={label}
            onClick={() => onNavigate(action, navigateRecords(block, action))}
          >
            {label}
          </Button>
        ))}
        <span className="ms-2 text-xs tabular-nums text-muted-foreground" aria-live="polite">
          {isAr
            ? empty ? 'لا توجد سجلات' : `السجل ${index + 1} من ${count}`
            : empty ? 'No records' : `Record ${index + 1} of ${count}`}
        </span>
      </div>
    </nav>
  );
}
