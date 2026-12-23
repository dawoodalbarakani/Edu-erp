import { getAccessToken } from '@manara/api-client';
import type { EarlyWarningWeights } from '@manara/domain';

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

export const expansionApiSync = {
  async checkLiveAvailability(): Promise<boolean> {
    const res = await tryApiRequest<unknown[]>('/expansion/curriculum/templates', {
      method: 'GET',
      timeoutMs: 2500,
    });
    return res.ok;
  },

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

  async sendWhatsAppTest(payload: { templateCode: string; recipientRef: string; bodyPreview: string }) {
    return tryApiRequest('/expansion/connectors/whatsapp/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
