import { interpolateTemplateVars } from '@momken/configuration';

export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'webhook';

export interface ThreadMessage {
  id: string;
  threadId: string;
  tenantId: string;
  modelCode: string;
  recordId: string;
  authorUserId: string;
  authorName: string;
  kind: 'comment' | 'internal_note' | 'system_event';
  body: string;
  mentions: string[];
  createdAt: string;
}

export interface ThreadFollower {
  tenantId: string;
  modelCode: string;
  recordId: string;
  userId: string;
  subscribedEvents: string[];
}

export interface NotificationRuleSpec {
  id: string;
  tenantId: string;
  code: string;
  eventKey: string;
  nameEn: string;
  nameAr: string;
  channels: NotificationChannel[];
  subjectEn: string;
  subjectAr: string;
  bodyEn: string;
  bodyAr: string;
  isActive: boolean;
}

export function renderNotificationPayload(
  rule: NotificationRuleSpec,
  variables: Record<string, string>,
  language: 'ar' | 'en'
): { subject: string; body: string; channels: NotificationChannel[] } {
  const subjectTpl = language === 'ar' ? rule.subjectAr : rule.subjectEn;
  const bodyTpl = language === 'ar' ? rule.bodyAr : rule.bodyEn;
  return {
    subject: interpolateTemplateVars(subjectTpl, variables),
    body: interpolateTemplateVars(bodyTpl, variables),
    channels: rule.channels,
  };
}
