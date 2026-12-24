'use client';

import * as React from 'react';
import { PageHeader } from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { TransportTab } from '../transport-tab';
import { useExpansion } from '../use-expansion-store';

export function LiveTransportPage() {
  const { language } = useErp();
  const isAr = language === 'ar';
  const {
    state,
    streamMode,
    handleTransitionStatus,
    handleSendPing,
    handleUpdateBoarding,
    handleBulkStopBoarding,
    handleSendDelayAlert,
  } = useExpansion();

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? 'النقل المباشر' : 'Live Transport'}
        subtitle={
          isAr
            ? 'تتبع الحافلات الفوري، محطات الركوب، تسجيل الصعود والنزول الجماعي، وتنبيهات التأخير.'
            : 'Real-time bus route tracking, live GPS telemetry, bulk stop boarding, and guardian delay alerts.'
        }
      />

      <TransportTab
        language={language}
        trips={state.trips}
        tripPings={state.tripPings}
        driverEvents={state.driverEvents}
        streamMode={streamMode}
        onTransitionStatus={handleTransitionStatus}
        onSendPing={handleSendPing}
        onUpdateBoarding={handleUpdateBoarding}
        onBulkStopBoarding={handleBulkStopBoarding}
        onSendDelayAlert={handleSendDelayAlert}
      />
    </div>
  );
}
