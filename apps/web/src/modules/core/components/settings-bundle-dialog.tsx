'use client';

import * as React from 'react';
import { AlertCircle, CheckCircle2, FileJson, Upload } from 'lucide-react';
import { validateSettingsBundle, type SettingsBundlePayload } from '@manara/core';
import {
  Button,
  Dialog,
  DialogContent,
  Label,
  Textarea,
} from '@/components/ui/primitives';

export function SettingsBundleImportDialog({
  open,
  onOpenChange,
  language,
  onConfirmImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  language: 'ar' | 'en';
  onConfirmImport: (bundle: SettingsBundlePayload) => void;
}) {
  const isAr = language === 'ar';
  const [rawJson, setRawJson] = React.useState('');
  const [parseError, setParseError] = React.useState<string | null>(null);
  const [validationErrors, setValidationErrors] = React.useState<string[]>([]);
  const [validatedBundle, setValidatedBundle] = React.useState<SettingsBundlePayload | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setRawJson('');
        setParseError(null);
        setValidationErrors([]);
        setValidatedBundle(null);
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange]
  );

  const validateText = React.useCallback(
    (text: string) => {
      setRawJson(text);
      if (!text.trim()) {
        setParseError(null);
        setValidationErrors([]);
        setValidatedBundle(null);
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        setParseError(isAr ? 'تنسيق JSON غير صالح.' : 'Invalid JSON syntax.');
        setValidationErrors([]);
        setValidatedBundle(null);
        return;
      }
      setParseError(null);
      const res = validateSettingsBundle(parsed);
      if (!res.valid || !res.bundle) {
        setValidationErrors(isAr ? res.errorsAr : res.errorsEn);
        setValidatedBundle(null);
        return;
      }
      setValidationErrors([]);
      setValidatedBundle(res.bundle);
    },
    [isAr]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        validateText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent title={isAr ? 'استيراد حزمة الإعدادات والمتغيرات (JSON)' : 'Import Settings & Variables Bundle (JSON)'}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed border-border bg-muted/20 p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileJson className="h-4 w-4 text-primary shrink-0" />
              <span>
                {isAr
                  ? 'ارفع ملف JSON مُصدَّر مسبقاً أو الصق محتواه أدناه للتحقق قبل الاستيراد.'
                  : 'Upload an exported JSON bundle or paste its contents below to validate before importing.'}
              </span>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="sr-only"
                aria-label={isAr ? 'رفع ملف إعدادات JSON' : 'Upload settings JSON file'}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                <span>{isAr ? 'اختيار ملف' : 'Choose File'}</span>
              </Button>
            </div>
          </div>

          <div>
            <Label>{isAr ? 'محتوى الحزمة (JSON)' : 'Bundle Payload (JSON)'}</Label>
            <Textarea
              dir="ltr"
              rows={7}
              value={rawJson}
              onChange={(e) => validateText(e.target.value)}
              placeholder='{"schemaVersion": 1, "configs": [], "variables": []}'
              className="font-mono text-xs"
            />
          </div>

          {parseError ? (
            <div role="alert" className="flex items-start gap-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/5 p-3 text-xs text-[var(--danger)]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          ) : null}

          {validationErrors.length > 0 ? (
            <div role="alert" className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/5 p-3 space-y-1 text-xs text-[var(--danger)]">
              {validationErrors.slice(0, 6).map((err, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{err}</span>
                </div>
              ))}
            </div>
          ) : null}

          {validatedBundle ? (
            <div className="rounded-md border border-[var(--success)]/40 bg-[var(--success)]/5 p-3 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--success)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{isAr ? 'الحزمة صالحة وجاهزة للاستيراد' : 'Bundle validated and ready to apply'}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-foreground pt-1 tabular-nums">
                <div>{isAr ? 'إعدادات:' : 'Configs:'} <strong>{validatedBundle.configs.length}</strong></div>
                <div>{isAr ? 'متغيرات:' : 'Variables:'} <strong>{validatedBundle.variables.length}</strong></div>
                <div>{isAr ? 'ترجمات:' : 'Overrides:'} <strong>{validatedBundle.localizationOverrides.length}</strong></div>
                <div>{isAr ? 'رسائل:' : 'Messages:'} <strong>{validatedBundle.systemMessages.length}</strong></div>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={() => handleOpenChange(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              disabled={!validatedBundle}
              onClick={() => {
                if (!validatedBundle) return;
                onConfirmImport(validatedBundle);
              }}
            >
              {isAr ? 'مراجعة وتطبيق الاستيراد' : 'Review & Apply Import'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
