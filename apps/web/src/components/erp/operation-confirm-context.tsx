'use client';

import * as React from 'react';
import { ConfirmDialog } from '@/components/ui/primitives';
import { useErp } from './store';

export interface ConfirmOperationOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface OperationConfirmContextValue {
  confirmOperation: (options: ConfirmOperationOptions) => void;
}

const OperationConfirmContext = React.createContext<OperationConfirmContextValue | null>(null);

export function OperationConfirmProvider({ children }: { children: React.ReactNode }) {
  const { language } = useErp();
  const [currentPrompt, setCurrentPrompt] = React.useState<ConfirmOperationOptions | null>(null);

  const confirmOperation = React.useCallback((options: ConfirmOperationOptions) => {
    setCurrentPrompt(options);
  }, []);

  const handleClose = React.useCallback((open: boolean) => {
    if (!open) {
      setCurrentPrompt(null);
    }
  }, []);

  const handleExecute = React.useCallback(async () => {
    if (!currentPrompt) return;
    const fn = currentPrompt.onConfirm;
    setCurrentPrompt(null);
    await fn();
  }, [currentPrompt]);

  const defaultConfirm = language === 'ar' ? 'تأكيد العملية' : 'Confirm Action';
  const defaultCancel = language === 'ar' ? 'إلغاء' : 'Cancel';

  return (
    <OperationConfirmContext.Provider value={{ confirmOperation }}>
      {children}
      {currentPrompt ? (
        <ConfirmDialog
          open={Boolean(currentPrompt)}
          onOpenChange={handleClose}
          title={currentPrompt.title}
          description={currentPrompt.description}
          confirmLabel={currentPrompt.confirmLabel || defaultConfirm}
          cancelLabel={currentPrompt.cancelLabel || defaultCancel}
          destructive={currentPrompt.destructive !== false}
          onConfirm={handleExecute}
        />
      ) : null}
    </OperationConfirmContext.Provider>
  );
}

export function useOperationConfirm() {
  const ctx = React.useContext(OperationConfirmContext);
  if (!ctx) {
    throw new Error('useOperationConfirm must be used within OperationConfirmProvider');
  }
  return ctx;
}
