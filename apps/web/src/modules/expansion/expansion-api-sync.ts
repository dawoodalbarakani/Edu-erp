import { getAccessToken } from '@manara/api-client';
import {
  buildWebhookPayloadEnvelope,
  createInitialExpansionState,
  resolveWebhookIntegrationForEvent,
  type AbsenceReason,
  type BoardingStatus,
  type EarlyWarningWeights,
  type ExpansionApiClient,
  type ExpansionBatchJob,
  type ExpansionCoverSlot,
  type ExpansionMessageLog,
  type ExpansionTrip,
  type ExpansionWebhookDelivery,
  type ExpansionWorkspaceState,
  type PortalExcuseRequest,
  type PortalExcuseType,
  type PortalHomeworkItem,
  type PortalWorkspaceState,
  type TripStatus,
  type WebhookEventType,
} from '@manara/domain';

export type ExpansionSyncMode = 'live' | 'sandbox';

function getApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
  return configured ? configured.replace(/\/$/, '') : '/api/v1';
}

async function tryApiRequest<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<{ ok: true; data: T } | { ok: false }> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return { ok: false };
  }
  const token = getAccessToken();
  if (!token) return { ok: false };

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 4500);
  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false };
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface ApiTransportTripRow {
  id: string;
  routeCode: string;
  routeNameEn: string;
  routeNameAr: string;
  vehiclePlate: string;
  driverNameEn: string;
  driverNameAr: string;
  branchId: string;
  direction: 'pickup' | 'dropoff';
  serviceDate: string;
  status: TripStatus;
  currentStopSeq: number;
  currentLat: number;
  currentLng: number;
  speedKph: number;
  startedAt: string | null;
  endedAt: string | null;
  stops: ExpansionTrip['stops'];
  boardings?: Array<{
    studentId: string;
    studentNameEn: string;
    studentNameAr: string;
    stopSeq: number;
    status: BoardingStatus;
    updatedAt?: string | null;
  }>;
  updatedAt?: string;
}

export interface ApiCoverSlotRow {
  id: string;
  branchId: string;
  serviceDate: string;
  dayOfWeek: string;
  period: number;
  startTime: string;
  sectionLabel: string;
  subjectEn: string;
  subjectAr: string;
  absentTeacherId: string;
  absentTeacherEn: string;
  absentTeacherAr: string;
  substituteTeacherId: string | null;
  substituteTeacherEn: string | null;
  substituteTeacherAr: string | null;
  status: ExpansionCoverSlot['status'];
  assignedAt?: string | null;
}

export interface ApiConnectorLogsResponse {
  providerMode: 'live' | 'sandbox';
  metaCloudConfigured?: boolean;
  automatedTriggers?: string[];
  messages: Array<{
    id: string;
    channel: string;
    templateCode: string;
    recipientRef: string;
    deliveryStatus: string;
    payloadSummary: string;
    createdAt: string;
    providerMode?: 'live' | 'sandbox';
    retryCount?: number;
    lastError?: string | null;
    triggerEvent?: string | null;
  }>;
  punches: Array<{
    id: string;
    deviceCode: string;
    externalUserCode: string;
    resolvedName: string | null;
    direction: 'check_in' | 'check_out';
    resolutionStatus: 'matched_student' | 'matched_employee' | 'unmatched' | 'duplicate';
    punchedAt: string;
  }>;
}

export interface ApiWhatsAppStatusResponse {
  providerMode: 'live' | 'sandbox';
  metaCloudConfigured: boolean;
  hasPhoneNumberId: boolean;
  hasApiToken: boolean;
  automatedTriggers: string[];
  health: import('@manara/domain').WhatsAppHealthSummary;
}

export const expansionApiSync = {
  async checkLiveAvailability(): Promise<boolean> {
    const res = await tryApiRequest<unknown[]>('/expansion/curriculum/templates', {
      method: 'GET',
      timeoutMs: 2500,
    });
    return res.ok;
  },

  // Transport endpoints
  async fetchTrips() {
    return tryApiRequest<ApiTransportTripRow[]>('/expansion/transport/trips');
  },

  async transitionTripStatus(tripId: string, status: TripStatus) {
    return tryApiRequest(`/expansion/transport/trips/${encodeURIComponent(tripId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
  },

  async recordTripPing(
    tripId: string,
    payload: { lat: number; lng: number; speedKph?: number; heading?: number; advanceStopSeq?: number }
  ) {
    return tryApiRequest(`/expansion/transport/trips/${encodeURIComponent(tripId)}/ping`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateTripBoarding(tripId: string, studentId: string, status: BoardingStatus) {
    return tryApiRequest(`/expansion/transport/trips/${encodeURIComponent(tripId)}/boarding`, {
      method: 'POST',
      body: JSON.stringify({ studentId, status }),
    });
  },

  // Teacher cover endpoints
  async fetchCoverSlots() {
    return tryApiRequest<ApiCoverSlotRow[]>('/expansion/cover');
  },

  async assignCover(
    slotId: string,
    payload: { substituteTeacherId: string; substituteTeacherEn: string; substituteTeacherAr: string }
  ) {
    return tryApiRequest(`/expansion/cover/${encodeURIComponent(slotId)}/assign`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async autoAssignCovers(payload: { serviceDate: string; sameBranchOnly: boolean; notifySubstitutes: boolean }) {
    return tryApiRequest('/expansion/cover/auto-assign', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async unassignCover(slotId: string) {
    return tryApiRequest(`/expansion/cover/${encodeURIComponent(slotId)}/unassign`, {
      method: 'POST',
    });
  },

  async completeCover(slotId: string) {
    return tryApiRequest(`/expansion/cover/${encodeURIComponent(slotId)}/complete`, {
      method: 'POST',
    });
  },

  async reportAbsence(payload: {
    teacherId: string;
    serviceDate: string;
    dayOfWeek: string;
    branchId: string;
    reason: AbsenceReason;
    autoAssign: boolean;
  }) {
    return tryApiRequest('/expansion/cover/absences', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Announcements
  async fetchAnnouncementReach() {
    return tryApiRequest<
      Array<{
        id: string;
        titleEn?: string;
        titleAr?: string;
        publishedAt?: string;
      }>
    >('/expansion/announcements/reach');
  },

  async markAnnouncementRead(announcementId: string) {
    return tryApiRequest(`/expansion/announcements/${encodeURIComponent(announcementId)}/read`, {
      method: 'POST',
    });
  },

  async remindUnread(announcementId: string) {
    return tryApiRequest(`/expansion/announcements/${encodeURIComponent(announcementId)}/remind`, {
      method: 'POST',
    });
  },

  // Early warning
  async fetchEarlyWarning() {
    return tryApiRequest<{
      weights: EarlyWarningWeights;
      snapshots: Array<{
        studentId: string;
        score: number;
        tier: string;
        interventionNote?: string | null;
      }>;
    }>('/expansion/early-warning');
  },

  async saveRiskWeights(weights: EarlyWarningWeights) {
    return tryApiRequest('/expansion/early-warning/rules', {
      method: 'PUT',
      body: JSON.stringify(weights),
    });
  },

  async logIntervention(studentId: string, note: string) {
    return tryApiRequest(`/expansion/early-warning/${encodeURIComponent(studentId)}/intervention`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    });
  },

  // Connectors & OneRoster
  async fetchConnectorLogs() {
    return tryApiRequest<ApiConnectorLogsResponse>('/expansion/connectors/logs');
  },

  async fetchWhatsAppStatus() {
    return tryApiRequest<ApiWhatsAppStatusResponse>('/expansion/connectors/whatsapp/status');
  },

  async sendWhatsAppTest(payload: {
    templateCode: string;
    recipientRef: string;
    bodyPreview: string;
    branchId?: string;
    triggerEvent?: string;
    simulateFailure?: boolean;
  }) {
    return tryApiRequest<ExpansionMessageLog & { externalMessageId?: string; errorMessage?: string | null }>('/expansion/connectors/whatsapp/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async transitionWhatsAppStatus(
    messageId: string,
    payload: { status: 'delivered_sandbox' | 'read' | 'failed'; errorMessage?: string }
  ) {
    return tryApiRequest<ExpansionMessageLog>(`/expansion/connectors/whatsapp/${encodeURIComponent(messageId)}/status`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async ingestBiometricPunch(payload: {
    deviceCode: string;
    externalUserCode: string;
    direction: 'check_in' | 'check_out';
    branchId: string;
  }) {
    return tryApiRequest('/expansion/connectors/biometric/punch', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async fetchApiClients() {
    return tryApiRequest<ExpansionApiClient[]>('/expansion/clients');
  },

  async createApiClient(payload: { name: string; scopes: string[]; branchCode?: string }) {
    return tryApiRequest<{
      id: string;
      name: string;
      clientId: string;
      clientSecret: string;
      scopes: string[];
      branchCode: string;
      status: 'active' | 'revoked';
      createdAt: string;
    }>('/expansion/clients', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async revokeApiClient(clientId: string) {
    return tryApiRequest(`/expansion/clients/${encodeURIComponent(clientId)}/revoke`, {
      method: 'POST',
    });
  },

  async fetchBatchExports() {
    return tryApiRequest<ExpansionBatchJob[]>('/expansion/batch-exports');
  },

  async triggerBatchExport(payload: { dataset: ExpansionBatchJob['dataset']; format: 'csv' | 'json' }) {
    return tryApiRequest<ExpansionBatchJob>('/expansion/batch-exports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Webhook delivery logs & retry simulation
  async fetchWebhooks() {
    return tryApiRequest<{
      deliveries: import('@manara/domain').ExpansionWebhookDelivery[];
      subscriptions: import('@manara/domain').WebhookEndpointConfig[];
      health: import('@manara/domain').WebhookHealthSummary;
    }>('/expansion/webhooks');
  },

  async toggleWebhookSubscription(subscriptionId: string) {
    return tryApiRequest<import('@manara/domain').WebhookEndpointConfig>(
      `/expansion/webhooks/subscriptions/${encodeURIComponent(subscriptionId)}/toggle`,
      { method: 'POST' }
    );
  },

  async simulateWebhookDispatch(payload: {
    eventType: import('@manara/domain').WebhookEventType;
    endpointUrl?: string;
    integrationName?: string;
    summary?: string;
    forceFail: boolean;
    simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504;
  }) {
    return tryApiRequest<import('@manara/domain').ExpansionWebhookDelivery>('/expansion/webhooks/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async retryWebhook(
    deliveryId: string,
    payload: { forceFail?: boolean; simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504 }
  ) {
    return tryApiRequest<import('@manara/domain').ExpansionWebhookDelivery>(
      `/expansion/webhooks/${encodeURIComponent(deliveryId)}/retry`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async retryAllFailedWebhooks() {
    return tryApiRequest<{
      retriedCount: number;
      deliveries: import('@manara/domain').ExpansionWebhookDelivery[];
    }>('/expansion/webhooks/retry-failed', {
      method: 'POST',
    });
  },

  // Parent & Student Portal endpoints
  async fetchPortalWorkspace() {
    return tryApiRequest<PortalWorkspaceState>('/expansion/portal');
  },

  async submitPortalExcuse(payload: {
    studentId: string;
    studentNameEn: string;
    studentNameAr: string;
    guardianId?: string | null;
    guardianNameEn?: string | null;
    guardianNameAr?: string | null;
    type: PortalExcuseType;
    targetDate: string;
    pickupTime?: string | null;
    reason: string;
  }) {
    return tryApiRequest<{
      excuse: PortalExcuseRequest;
      whatsappAlert?: unknown;
      webhookDelivery?: ExpansionWebhookDelivery;
    }>('/expansion/portal/excuses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async reviewPortalExcuse(id: string, payload: { decision: 'approved' | 'rejected'; reviewerNote?: string }) {
    return tryApiRequest<{
      excuse: PortalExcuseRequest;
      whatsappAlert?: unknown;
      webhookDelivery?: ExpansionWebhookDelivery;
    }>(`/expansion/portal/excuses/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async togglePortalHomework(id: string) {
    return tryApiRequest<PortalHomeworkItem>(`/expansion/portal/homework/${encodeURIComponent(id)}/toggle`, {
      method: 'POST',
    });
  },

  async acknowledgePortalAnnouncement(id: string) {
    return tryApiRequest<{
      announcementId: string;
      acknowledgedAt: string;
      webhookDelivery?: ExpansionWebhookDelivery;
    }>(`/expansion/portal/announcements/${encodeURIComponent(id)}/acknowledge`, {
      method: 'POST',
    });
  },

  async recordPortalPaymentEvent(payload: {
    invoiceNo: string;
    studentNameEn: string;
    amount: number;
    currency: string;
    method: string;
    guardianPhone?: string;
  }) {
    return tryApiRequest<{
      whatsappAlert?: unknown;
      webhookDelivery?: ExpansionWebhookDelivery;
    }>('/expansion/portal/payment-events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const EXPANSION_WORKSPACE_STORAGE_KEY = 'momken_erp_expansion_state_v1';
export const PORTAL_WORKSPACE_STORAGE_KEY = 'momken_erp_portal_state_v1';

export function readExpansionTripsFromSandbox(): ExpansionTrip[] {
  const fallback = createInitialExpansionState().trips;
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(EXPANSION_WORKSPACE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ExpansionWorkspaceState>;
    return Array.isArray(parsed.trips) && parsed.trips.length > 0 ? parsed.trips : fallback;
  } catch {
    return fallback;
  }
}

export function recordPortalSideEffectsInSandbox(effects: {
  whatsapp?: {
    templateCode: string;
    recipientLabel: string;
    bodyPreview: string;
  };
  webhook?: {
    eventType: WebhookEventType;
    summary: string;
    data?: Record<string, unknown>;
    existingDelivery?: ExpansionWebhookDelivery;
  };
}): void {
  if (typeof window === 'undefined') return;
  try {
    const fallback = createInitialExpansionState();
    const raw = window.localStorage.getItem(EXPANSION_WORKSPACE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<ExpansionWorkspaceState>) : {};
    const nowIso = new Date().toISOString();

    const currentMessages: ExpansionMessageLog[] = Array.isArray(parsed.messageLogs)
      ? parsed.messageLogs
      : fallback.messageLogs;
    const nextMessages = effects.whatsapp
      ? [
          {
            id: `msg-ptl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            channel: 'whatsapp_sandbox' as const,
            templateCode: effects.whatsapp.templateCode,
            recipientLabel: effects.whatsapp.recipientLabel,
            bodyPreview: effects.whatsapp.bodyPreview,
            status: 'delivered_sandbox' as const,
            createdAt: nowIso,
          },
          ...currentMessages,
        ].slice(0, 80)
      : currentMessages;

    const currentWebhooks: ExpansionWebhookDelivery[] = Array.isArray(parsed.webhookDeliveries)
      ? parsed.webhookDeliveries
      : fallback.webhookDeliveries ?? [];

    let nextWebhooks = currentWebhooks;
    if (effects.webhook) {
      let entry = effects.webhook.existingDelivery;
      if (!entry) {
        const deliveryId = `wh-ptl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const resolved = resolveWebhookIntegrationForEvent(effects.webhook.eventType);
        entry = {
          id: deliveryId,
          integrationName: resolved.integrationName,
          eventType: effects.webhook.eventType,
          endpointUrl: resolved.endpointUrl,
          payloadSummary: effects.webhook.summary,
          status: 'delivered',
          httpStatus: 200,
          attemptCount: 1,
          maxAttempts: 5,
          latencyMs: 118,
          lastAttemptAt: nowIso,
          nextRetryAt: null,
          errorMessage: null,
          signatureHeader: `sha256=${deliveryId.replace(/[^a-z0-9]/gi, '').padEnd(28, 'a')}`,
          payloadJson: buildWebhookPayloadEnvelope({
            deliveryId,
            eventType: effects.webhook.eventType,
            summary: effects.webhook.summary,
            timestampIso: nowIso,
            data: effects.webhook.data,
          }),
          attemptHistory: [
            {
              attempt: 1,
              httpStatus: 200,
              status: 'delivered',
              latencyMs: 118,
              timestamp: nowIso,
              note: 'HTTP 200 OK triggered from Parent/Student Portal',
            },
          ],
        };
      }
      const deduped = currentWebhooks.filter((item) => item.id !== entry!.id);
      nextWebhooks = [entry, ...deduped].slice(0, 80);
    }

    const updatedState: ExpansionWorkspaceState = {
      ...fallback,
      ...parsed,
      messageLogs: nextMessages,
      webhookDeliveries: nextWebhooks,
    };
    window.localStorage.setItem(EXPANSION_WORKSPACE_STORAGE_KEY, JSON.stringify(updatedState));
  } catch {
    // ignore storage quota errors in restricted contexts
  }
}
