'use client';

import * as React from 'react';
import { PageHeader } from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { ConnectorsOneRosterTab } from '../connectors-oneroster-tab';
import { useExpansion } from '../use-expansion-store';

export function IntegrationsConnectorsPage() {
  const { language } = useErp();
  const isAr = language === 'ar';
  const {
    state,
    webhookSubscriptions,
    whatsappProviderMode,
    handleSendWhatsAppTest,
    handleTransitionWhatsAppStatus,
    handleSimulatePunch,
    handleCreateClient,
    handleRevokeClient,
    handleTriggerBatch,
    handleToggleWebhookSubscription,
    handleRetryWebhook,
    handleRetryAllFailedWebhooks,
    handleSimulateWebhookDispatch,
  } = useExpansion();

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? 'التكاملات و OneRoster' : 'Integrations & OneRoster'}
        subtitle={
          isAr
            ? 'سجلات إرسال Webhook ومحاكاة إعادة المحاولة، واتساب التجريبي، أجهزة البصمة، وعملاء OAuth 2.0.'
            : 'Webhook delivery logs and retry simulation, WhatsApp sandbox alerts, biometric devices, and OneRoster v1.2 APIs.'
        }
      />

      <ConnectorsOneRosterTab
        language={language}
        messageLogs={state.messageLogs}
        punchLogs={state.punchLogs}
        apiClients={state.apiClients}
        batchJobs={state.batchJobs}
        webhookDeliveries={state.webhookDeliveries ?? []}
        webhookSubscriptions={webhookSubscriptions}
        whatsappProviderMode={whatsappProviderMode}
        onSendWhatsAppTest={handleSendWhatsAppTest}
        onTransitionWhatsAppStatus={handleTransitionWhatsAppStatus}
        onSimulatePunch={handleSimulatePunch}
        onCreateClient={handleCreateClient}
        onRevokeClient={handleRevokeClient}
        onTriggerBatch={handleTriggerBatch}
        onToggleWebhookSubscription={handleToggleWebhookSubscription}
        onRetryWebhook={handleRetryWebhook}
        onRetryAllFailedWebhooks={handleRetryAllFailedWebhooks}
        onSimulateWebhookDispatch={handleSimulateWebhookDispatch}
      />
    </div>
  );
}
