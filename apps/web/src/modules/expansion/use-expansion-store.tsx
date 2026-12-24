'use client';

import * as React from 'react';
import {
  autoAssignDailyCovers,
  buildWebhookPayloadEnvelope,
  bulkUpdateStopBoarding,
  calculateBearingDeg,
  createDefaultWebhookSubscriptions,
  createInitialExpansionState,
  generateCoverSlotsFromAbsence,
  getWhatsAppTemplateMeta,
  resolveWebhookIntegrationForEvent,
  simulateWebhookRetry,
  simulateWhatsAppStatusTransition,
  type AbsenceReason,
  type BoardingStatus,
  type CurriculumFrameworkCode,
  type DriverEventType,
  type EarlyWarningWeights,
  type ExpansionBatchJob,
  type ExpansionCoverSlot,
  type ExpansionTrip,
  type ExpansionWebhookDelivery,
  type ExpansionWorkspaceState,
  type InterventionActionType,
  type TripStatus,
  type WebhookEndpointConfig,
  type WebhookEventType,
} from '@manara/domain';
import { useErp } from '@/components/erp/store';
import { useAuth } from '@/modules/auth/auth-provider';
import { toast } from 'sonner';
import { expansionApiSync } from './expansion-api-sync';


export type ExpansionTabKey = 'transport' | 'cover' | 'receipts' | 'curriculum' | 'connectors';
export type ExpansionSectionId =
  | 'exp_transport'
  | 'exp_cover'
  | 'exp_receipts'
  | 'exp_curriculum'
  | 'exp_connectors';

export const EXPANSION_TAB_TO_SECTION: Record<ExpansionTabKey, ExpansionSectionId> = {
  transport: 'exp_transport',
  cover: 'exp_cover',
  receipts: 'exp_receipts',
  curriculum: 'exp_curriculum',
  connectors: 'exp_connectors',
};

export function resolveExpansionSectionFromTab(tab: string | null | undefined): ExpansionSectionId {
  if (tab && tab in EXPANSION_TAB_TO_SECTION) {
    return EXPANSION_TAB_TO_SECTION[tab as ExpansionTabKey];
  }
  return 'exp_transport';
}

export interface AvailableCoverDate {
  date: string;
  day: string;
  labelAr: string;
  labelEn: string;
}

export const AVAILABLE_COVER_DATES: AvailableCoverDate[] = [
  { date: '2026-12-22', day: 'Tue', labelAr: 'الثلاثاء · 2026-12-22', labelEn: 'Tue · 2026-12-22' },
  { date: '2026-12-23', day: 'Wed', labelAr: 'الأربعاء · 2026-12-23', labelEn: 'Wed · 2026-12-23' },
];

export interface ExpansionContextValue {
  state: ExpansionWorkspaceState;
  webhookSubscriptions: WebhookEndpointConfig[];
  coverServiceDate: string;
  setCoverServiceDate: React.Dispatch<React.SetStateAction<string>>;
  dayOfWeek: string;
  availableCoverDates: AvailableCoverDate[];
  streamMode: 'live' | 'sandbox';
  whatsappProviderMode: 'sandbox' | 'live';
  handleTransitionStatus: (tripId: string, nextStatus: TripStatus) => void;
  handleSendPing: (
    tripId: string,
    lat: number,
    lng: number,
    speedKph: number,
    advanceStopSeq?: number,
    options?: { silent?: boolean; heading?: number }
  ) => void;
  handleUpdateBoarding: (tripId: string, studentId: string, status: BoardingStatus) => void;
  handleBulkStopBoarding: (tripId: string, stopSeq: number, status: BoardingStatus) => void;
  handleSendDelayAlert: (tripId: string, delayMinutes: number, reason: string) => void;
  handleAssignCover: (
    slotId: string,
    teacher: {
      id: string;
      nameEn: string;
      nameAr: string;
      mode?: 'auto' | 'manual';
      score?: number;
      subjectMatch?: boolean;
    }
  ) => void;
  handleAutoAssignAll: (sameBranchOnly: boolean) => void;
  handleUnassignCover: (slotId: string) => void;
  handleCompleteCover: (slotId: string) => void;
  handleUpdateCoverNotes: (slotId: string, notes: string) => void;
  handleNotifySubstitute: (slotId: string) => void;
  handleNotifyAllAssigned: (serviceDate: string) => void;
  handleReportAbsence: (payload: {
    teacherId: string;
    reason: AbsenceReason;
    notes: string;
    autoAssign: boolean;
  }) => void;
  handleMarkRead: (announcementId: string, userId: string, acknowledge?: boolean) => void;
  handleRemindUnread: (announcementId: string, unreadCount: number) => void;
  handleRemindSingle: (announcementId: string, userId: string, nameLabel: string) => void;
  handleScheduleReminder: (announcementId: string, scheduledAt: string) => void;
  handleCreateAnnouncement: (payload: {
    titleEn: string;
    titleAr: string;
    audience: 'all' | 'parents' | 'students' | 'teachers';
  }) => void;
  handleSelectFramework: (code: CurriculumFrameworkCode) => void;
  handleSaveWeights: (weights: EarlyWarningWeights) => void;
  handleLogIntervention: (
    studentId: string,
    note: string,
    meta?: { actionType: InterventionActionType; owner: string; followUpDate?: string | null }
  ) => void;
  handleToggleInterventionStatus: (studentId: string, interventionId: string) => void;
  handleSendWhatsAppTest: (
    templateCode: string,
    recipientRef: string,
    bodyPreview: string,
    options?: { simulateFailure?: boolean }
  ) => void;
  handleTransitionWhatsAppStatus: (
    messageId: string,
    targetStatus: 'delivered_sandbox' | 'read' | 'failed'
  ) => void;
  handleSimulatePunch: (deviceCode: string, externalUserCode: string, direction: 'check_in' | 'check_out') => void;
  handleCreateClient: (name: string, scopes: string[]) => { clientId: string; clientSecret: string };
  handleRevokeClient: (id: string) => void;
  handleTriggerBatch: (dataset: ExpansionBatchJob['dataset'], format: 'csv' | 'json') => void;
  handleToggleWebhookSubscription: (subscriptionId: string) => void;
  handleRetryWebhook: (
    deliveryId: string,
    options?: { forceFail?: boolean; simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504 }
  ) => void;
  handleRetryAllFailedWebhooks: () => void;
  handleSimulateWebhookDispatch: (params: {
    eventType: WebhookEventType;
    forceFail: boolean;
    simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504;
  }) => void;
}

const ExpansionContext = React.createContext<ExpansionContextValue | null>(null);

const STORAGE_KEY = 'momken_erp_expansion_state_v1';


const DATE_TO_DAY: Record<string, string> = {
  '2026-12-22': 'Tue',
  '2026-12-23': 'Wed',
};

function loadInitialState(): ExpansionWorkspaceState {
  const fallback = createInitialExpansionState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ExpansionWorkspaceState>;
    if (!parsed || !Array.isArray(parsed.trips) || !Array.isArray(parsed.coverSlots)) {
      return fallback;
    }
    const hasBoardFields = Array.isArray(parsed.dailyAbsences) && Array.isArray(parsed.teacherSchedules);
    const hasTransportHistory =
      Array.isArray(parsed.tripPings) &&
      Array.isArray(parsed.driverEvents) &&
      parsed.trips.length >= fallback.trips.length;
    const hasEnrichedReceipts =
      Array.isArray(parsed.announcements) &&
      parsed.announcements.length >= fallback.announcements.length &&
      typeof parsed.announcements[0]?.remindersSentCount === 'number';
    const hasEnrichedRisk =
      Array.isArray(parsed.riskStudents) &&
      parsed.riskStudents.length >= fallback.riskStudents.length &&
      Array.isArray(parsed.riskStudents[0]?.trendHistory);

    // Non-destructive upgrade for Wed 2026-12-23 schedules/absences/cover slots
    const existingSlots = hasBoardFields ? parsed.coverSlots : fallback.coverSlots;
    const missingWedSlots = fallback.coverSlots.filter(
      (s) => s.serviceDate === '2026-12-23' && !existingSlots.some((ex) => ex.id === s.id)
    );
    const existingAbsences = hasBoardFields ? parsed.dailyAbsences! : fallback.dailyAbsences;
    const missingWedAbsences = fallback.dailyAbsences.filter(
      (a) => a.serviceDate === '2026-12-23' && !existingAbsences.some((ex) => ex.id === a.id)
    );
    const existingSchedules = hasBoardFields ? parsed.teacherSchedules! : fallback.teacherSchedules;
    const missingWedSchedules = fallback.teacherSchedules.filter(
      (ts) => ts.dayOfWeek === 'Wed' && !existingSchedules.some((ex) => ex.id === ts.id)
    );

    const hasWebhooks = Array.isArray(parsed.webhookDeliveries) && parsed.webhookDeliveries.length > 0;

    return {
      ...fallback,
      ...parsed,
      trips: hasTransportHistory ? parsed.trips : fallback.trips,
      tripPings: hasTransportHistory ? (parsed.tripPings as ExpansionWorkspaceState['tripPings']) : fallback.tripPings,
      driverEvents: hasTransportHistory ? (parsed.driverEvents as ExpansionWorkspaceState['driverEvents']) : fallback.driverEvents,
      teachers: hasBoardFields && Array.isArray(parsed.teachers) ? parsed.teachers : fallback.teachers,
      teacherSchedules: [...existingSchedules, ...missingWedSchedules],
      dailyAbsences: [...existingAbsences, ...missingWedAbsences],
      coverSlots: [...existingSlots, ...missingWedSlots],
      announcements: hasEnrichedReceipts ? (parsed.announcements as ExpansionWorkspaceState['announcements']) : fallback.announcements,
      riskStudents: hasEnrichedRisk ? (parsed.riskStudents as ExpansionWorkspaceState['riskStudents']) : fallback.riskStudents,
      webhookDeliveries: hasWebhooks ? parsed.webhookDeliveries : fallback.webhookDeliveries,
    };
  } catch {
    return fallback;
  }
}

export function ExpansionProvider({ children }: { children: React.ReactNode }) {
  const { language } = useErp();
  const { isAuthenticated } = useAuth();
  const isAr = language === 'ar';
  const [state, setState] = React.useState<ExpansionWorkspaceState>(() => loadInitialState());
  const [webhookSubscriptions, setWebhookSubscriptions] = React.useState<WebhookEndpointConfig[]>(() =>
    createDefaultWebhookSubscriptions()
  );
  const [coverServiceDate, setCoverServiceDate] = React.useState<string>('2026-12-22');
  const [sseConnected, setSseConnected] = React.useState(false);
  const [apiOnline, setApiOnline] = React.useState(false);
  const [whatsappProviderMode, setWhatsappProviderMode] = React.useState<'sandbox' | 'live'>('sandbox');
  const liveApiActive = isAuthenticated && apiOnline;
  const streamMode: 'live' | 'sandbox' =
    isAuthenticated && ((typeof EventSource !== 'undefined' && sseConnected) || liveApiActive) ? 'live' : 'sandbox';

  const dayOfWeek = DATE_TO_DAY[coverServiceDate] ?? 'Tue';

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    void expansionApiSync.checkLiveAvailability().then((online) => {
      if (!cancelled) setApiOnline(online);
      if (!online || cancelled) return;

      void expansionApiSync.fetchEarlyWarning().then((res) => {
        if (cancelled || !res.ok) return;
        setState((prev) => ({
          ...prev,
          riskWeights: res.data.weights || prev.riskWeights,
          riskStudents: prev.riskStudents.map((student) => {
            const match = res.data.snapshots.find((snap) => snap.studentId === student.studentId);
            return match && match.interventionNote
              ? { ...student, interventionNote: match.interventionNote }
              : student;
          }),
        }));
      });

      void expansionApiSync.fetchTrips().then((res) => {
        if (cancelled || !res.ok || !Array.isArray(res.data) || res.data.length === 0) return;
        setState((prev) => {
          const mappedTrips: ExpansionTrip[] = res.data.map((row) => ({
            id: row.id,
            routeCode: row.routeCode,
            routeNameEn: row.routeNameEn,
            routeNameAr: row.routeNameAr,
            vehiclePlate: row.vehiclePlate,
            driverNameEn: row.driverNameEn,
            driverNameAr: row.driverNameAr,
            branchId: row.branchId,
            direction: row.direction,
            serviceDate: row.serviceDate,
            status: row.status,
            currentStopSeq: row.currentStopSeq,
            currentLat: row.currentLat,
            currentLng: row.currentLng,
            speedKph: row.speedKph,
            startedAt: row.startedAt,
            endedAt: row.endedAt,
            stops: Array.isArray(row.stops) ? row.stops : [],
            boarding: Array.isArray(row.boardings)
              ? row.boardings.map((b) => ({
                  studentId: b.studentId,
                  studentNameEn: b.studentNameEn,
                  studentNameAr: b.studentNameAr,
                  stopSeq: b.stopSeq,
                  status: b.status,
                  updatedAt: b.updatedAt ?? null,
                }))
              : [],
            lastUpdatedAt: row.updatedAt ?? new Date().toISOString(),
          }));
          return { ...prev, trips: mappedTrips };
        });
      });

      void expansionApiSync.fetchCoverSlots().then((res) => {
        if (cancelled || !res.ok || !Array.isArray(res.data) || res.data.length === 0) return;
        setState((prev) => {
          const mapped: ExpansionCoverSlot[] = res.data.map((row) => ({
            id: row.id,
            branchId: row.branchId,
            serviceDate: row.serviceDate,
            dayOfWeek: row.dayOfWeek,
            period: row.period,
            startTime: row.startTime,
            sectionLabel: row.sectionLabel,
            subjectEn: row.subjectEn,
            subjectAr: row.subjectAr,
            absentTeacherId: row.absentTeacherId,
            absentTeacherEn: row.absentTeacherEn,
            absentTeacherAr: row.absentTeacherAr,
            substituteTeacherId: row.substituteTeacherId,
            substituteTeacherEn: row.substituteTeacherEn,
            substituteTeacherAr: row.substituteTeacherAr,
            status: row.status,
            notifiedAt: row.assignedAt ?? null,
          }));
          return { ...prev, coverSlots: mapped };
        });
      });

      void expansionApiSync.fetchConnectorLogs().then((res) => {
        if (cancelled || !res.ok) return;
        setWhatsappProviderMode(res.data.providerMode === 'live' ? 'live' : 'sandbox');
        setState((prev) => ({
          ...prev,
          messageLogs:
            res.data.messages.length > 0
              ? res.data.messages.map((m) => ({
                  id: m.id,
                  channel: 'whatsapp_sandbox',
                  templateCode: m.templateCode,
                  recipientLabel: m.recipientRef,
                  bodyPreview: m.payloadSummary,
                  status:
                    m.deliveryStatus === 'failed'
                      ? 'failed'
                      : m.deliveryStatus === 'read'
                        ? 'read'
                        : m.deliveryStatus === 'queued'
                          ? 'queued'
                          : 'delivered_sandbox',
                  createdAt: m.createdAt,
                  providerMode: m.providerMode,
                  retryCount: m.retryCount,
                  lastError: m.lastError ?? null,
                  triggerEvent: m.triggerEvent ?? undefined,
                }))
              : prev.messageLogs,
          punchLogs:
            res.data.punches.length > 0
              ? res.data.punches.map((p) => ({
                  id: p.id,
                  deviceCode: p.deviceCode,
                  externalUserCode: p.externalUserCode,
                  resolvedName: p.resolvedName,
                  direction: p.direction,
                  resolutionStatus: p.resolutionStatus,
                  punchedAt: p.punchedAt,
                }))
              : prev.punchLogs,
        }));
      });

      void expansionApiSync.fetchApiClients().then((res) => {
        if (cancelled || !res.ok || res.data.length === 0) return;
        setState((prev) => ({ ...prev, apiClients: res.data }));
      });

      void expansionApiSync.fetchBatchExports().then((res) => {
        if (cancelled || !res.ok || res.data.length === 0) return;
        setState((prev) => ({ ...prev, batchJobs: res.data }));
      });

      void expansionApiSync.fetchWebhooks().then((res) => {
        if (cancelled || !res.ok) return;
        if (Array.isArray(res.data.deliveries) && res.data.deliveries.length > 0) {
          setState((prev) => ({ ...prev, webhookDeliveries: res.data.deliveries }));
        }
        if (Array.isArray(res.data.subscriptions) && res.data.subscriptions.length > 0) {
          setWebhookSubscriptions(res.data.subscriptions);
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues in restricted browsing contexts.
    }
  }, [state]);

  React.useEffect(() => {
    if (!isAuthenticated || typeof EventSource === 'undefined') {
      return;
    }
    const source = new EventSource('/api/v1/expansion/transport/trips/stream');
    source.onopen = () => setSseConnected(true);
    source.onerror = () => setSseConnected(false);
    source.onmessage = (evt) => {
      try {
        const event = JSON.parse(evt.data) as {
          type: string;
          tripId: string;
          payload: Record<string, unknown>;
        };
        if (event.type === 'trip:status' && typeof event.payload.status === 'string') {
          setState((prev) => ({
            ...prev,
            trips: prev.trips.map((t) =>
              t.id === event.tripId ? { ...t, status: event.payload.status as TripStatus } : t
            ),
          }));
        } else if (
          event.type === 'trip:ping' &&
          typeof event.payload.lat === 'number' &&
          typeof event.payload.lng === 'number'
        ) {
          const lat = event.payload.lat;
          const lng = event.payload.lng;
          const seq =
            typeof event.payload.currentStopSeq === 'number' ? event.payload.currentStopSeq : undefined;
          const now = new Date().toISOString();
          setState((prev) => {
            const target = prev.trips.find((t) => t.id === event.tripId);
            if (!target) return prev;
            const heading = calculateBearingDeg(target.currentLat, target.currentLng, lat, lng);
            return {
              ...prev,
              trips: prev.trips.map((t) =>
                t.id === event.tripId
                  ? {
                      ...t,
                      currentLat: lat,
                      currentLng: lng,
                      currentStopSeq: seq !== undefined ? Math.max(t.currentStopSeq, seq) : t.currentStopSeq,
                      lastUpdatedAt: now,
                    }
                  : t
              ),
              tripPings: [
                {
                  id: `sse-${Date.now()}`,
                  tripId: target.id,
                  routeCode: target.routeCode,
                  lat,
                  lng,
                  speedKph: target.speedKph,
                  heading,
                  stopSeq: seq ?? target.currentStopSeq,
                  recordedAt: now,
                },
                ...prev.tripPings,
              ].slice(0, 500),
            };
          });
        }
      } catch {
        // Ignore malformed SSE payload.
      }
    };
    return () => {
      source.close();
      setSseConnected(false);
    };
  }, [isAuthenticated]);

  const handleTransitionStatus = (tripId: string, nextStatus: TripStatus) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.trips.find((t) => t.id === tripId);
      const eventType: DriverEventType =
        nextStatus === 'active'
          ? 'trip_started'
          : nextStatus === 'completed'
            ? 'trip_completed'
            : 'trip_cancelled';
      return {
        ...prev,
        trips: prev.trips.map((trip) =>
          trip.id === tripId
            ? {
                ...trip,
                status: nextStatus,
                speedKph: nextStatus === 'completed' || nextStatus === 'cancelled' ? 0 : trip.speedKph || 32,
                startedAt: nextStatus === 'active' && !trip.startedAt ? now : trip.startedAt,
                endedAt: nextStatus === 'completed' ? now : trip.endedAt,
                lastUpdatedAt: now,
              }
            : trip
        ),
        driverEvents: target
          ? [
              {
                id: `dev-${Date.now()}`,
                tripId: target.id,
                routeCode: target.routeCode,
                driverNameEn: target.driverNameEn,
                driverNameAr: target.driverNameAr,
                eventType,
                messageEn:
                  nextStatus === 'active'
                    ? `${target.routeNameEn} started live route tracking`
                    : nextStatus === 'completed'
                      ? `${target.routeNameEn} completed safely`
                      : `${target.routeNameEn} cancelled`,
                messageAr:
                  nextStatus === 'active'
                    ? `بدأت رحلة ${target.routeNameAr}`
                    : nextStatus === 'completed'
                      ? `اكتملت رحلة ${target.routeNameAr} بنجاح`
                      : `تم إلغاء رحلة ${target.routeNameAr}`,
                lat: target.currentLat,
                lng: target.currentLng,
                speedKph: nextStatus === 'active' ? target.speedKph || 32 : 0,
                createdAt: now,
              },
              ...prev.driverEvents,
            ]
          : prev.driverEvents,
      };
    });
    if (liveApiActive) {
      void expansionApiSync.transitionTripStatus(tripId, nextStatus);
    }
    toast.success(isAr ? 'تم تحديث حالة الرحلة.' : 'Trip status updated.');
  };

  const handleSendPing = (
    tripId: string,
    lat: number,
    lng: number,
    speedKph: number,
    advanceStopSeq?: number,
    options?: { silent?: boolean; heading?: number }
  ) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.trips.find((t) => t.id === tripId);
      if (!target) return prev;
      const heading =
        options?.heading !== undefined
          ? options.heading
          : calculateBearingDeg(target.currentLat, target.currentLng, lat, lng);
      const nextStopSeq =
        advanceStopSeq !== undefined ? Math.max(target.currentStopSeq, advanceStopSeq) : target.currentStopSeq;
      const arrivedStop =
        advanceStopSeq !== undefined
          ? target.stops.find((s) => s.sequence === advanceStopSeq) ?? null
          : null;

      return {
        ...prev,
        trips: prev.trips.map((trip) =>
          trip.id === tripId
            ? {
                ...trip,
                currentLat: lat,
                currentLng: lng,
                speedKph,
                currentStopSeq: nextStopSeq,
                lastUpdatedAt: now,
              }
            : trip
        ),
        tripPings: [
          {
            id: `ping-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            tripId: target.id,
            routeCode: target.routeCode,
            lat,
            lng,
            speedKph,
            heading: Math.round(heading * 10) / 10,
            stopSeq: nextStopSeq,
            recordedAt: now,
          },
          ...prev.tripPings,
        ].slice(0, 500),
        driverEvents: [
          {
            id: `dev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            tripId: target.id,
            routeCode: target.routeCode,
            driverNameEn: target.driverNameEn,
            driverNameAr: target.driverNameAr,
            eventType: (arrivedStop ? 'stop_arrived' : 'gps_ping') as DriverEventType,
            messageEn: arrivedStop
              ? `Checked in at Stop ${arrivedStop.sequence}: ${arrivedStop.nameEn}`
              : `GPS ping updated at ${speedKph} km/h`,
            messageAr: arrivedStop
              ? `تأكيد الوصول إلى المحطة ${arrivedStop.sequence}: ${arrivedStop.nameAr}`
              : `تحديث موقع الحافلة بسرعة ${speedKph} كم/س`,
            lat,
            lng,
            speedKph,
            createdAt: now,
          },
          ...prev.driverEvents,
        ].slice(0, 200),
      };
    });
    if (liveApiActive && !options?.silent) {
      void expansionApiSync.recordTripPing(tripId, {
        lat,
        lng,
        speedKph,
        heading: options?.heading,
        advanceStopSeq,
      });
    }
    if (!options?.silent) {
      toast.success(isAr ? 'تم تحديث موقع الحافلة وحساب ETA.' : 'Bus location checked in and ETA recalculated.');
    }
  };

  const handleUpdateBoarding = (tripId: string, studentId: string, status: BoardingStatus) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const trip = prev.trips.find((t) => t.id === tripId);
      const student = trip?.boarding.find((b) => b.studentId === studentId);
      const shouldNotify = (status === 'boarded' || status === 'dropped') && student && trip;
      return {
        ...prev,
        trips: prev.trips.map((t) =>
          t.id === tripId
            ? {
                ...t,
                boarding: t.boarding.map((b) =>
                  b.studentId === studentId ? { ...b, status, updatedAt: now } : b
                ),
                lastUpdatedAt: now,
              }
            : t
        ),
        driverEvents:
          trip && student
            ? [
                {
                  id: `dev-${Date.now()}`,
                  tripId: trip.id,
                  routeCode: trip.routeCode,
                  driverNameEn: trip.driverNameEn,
                  driverNameAr: trip.driverNameAr,
                  eventType:
                    status === 'boarded'
                      ? 'student_boarded'
                      : status === 'dropped'
                        ? 'student_dropped'
                        : 'student_no_show',
                  messageEn: `${student.studentNameEn} marked ${status.replace('_', ' ')} at Stop ${student.stopSeq}`,
                  messageAr: `تسجيل ${student.studentNameAr} (${status === 'boarded' ? 'صعود' : status === 'dropped' ? 'نزول' : 'غياب'}) في المحطة ${student.stopSeq}`,
                  createdAt: now,
                },
                ...prev.driverEvents,
              ]
            : prev.driverEvents,
        messageLogs: shouldNotify
          ? [
              {
                id: `msg-${Date.now()}`,
                channel: 'whatsapp_sandbox',
                templateCode: status === 'boarded' ? 'bus_boarding_alert' : 'bus_dropoff_alert',
                recipientLabel: `Guardian · ${isAr ? student.studentNameAr : student.studentNameEn}`,
                bodyPreview: `${student.studentNameEn} marked ${status} on route ${trip.routeCode}.`,
                status: 'delivered_sandbox',
                createdAt: now,
              },
              ...prev.messageLogs,
            ]
          : prev.messageLogs,
        webhookDeliveries: shouldNotify
          ? [
              {
                id: `wh-${Date.now()}`,
                eventType: 'transport.boarding',
                endpointUrl: 'https://hooks.partner-lms.edu.sa/v1/transport',
                payloadSummary: `Route ${trip.routeCode} · ${student.studentNameEn} ${status} (Stop #${student.stopSeq})`,
                status: 'delivered',
                httpStatus: 200,
                attemptCount: 1,
                maxAttempts: 5,
                latencyMs: 94,
                lastAttemptAt: now,
                nextRetryAt: null,
                errorMessage: null,
              },
              ...(prev.webhookDeliveries ?? []),
            ]
          : prev.webhookDeliveries,
      };
    });
    if (liveApiActive) {
      void expansionApiSync.updateTripBoarding(tripId, studentId, status);
    }
    toast.success(isAr ? 'تم تسجيل حالة الركوب وإرسال تنبيه ولي الأمر.' : 'Boarding recorded and guardian alert queued.');
  };

  const handleBulkStopBoarding = (tripId: string, stopSeq: number, status: BoardingStatus) => {
    const now = new Date().toISOString();
    const targetTrip = state.trips.find((t) => t.id === tripId);
    if (!targetTrip) return;

    const pendingRes = bulkUpdateStopBoarding(targetTrip.boarding, stopSeq, status, now, { onlyPending: true });
    const result =
      pendingRes.changedStudents.length > 0
        ? pendingRes
        : bulkUpdateStopBoarding(targetTrip.boarding, stopSeq, status, now, { onlyPending: false });

    if (result.changedStudents.length === 0) {
      toast.info(
        isAr
          ? 'جميع طلاب هذه المحطة مسجلون بالفعل بهذه الحالة.'
          : 'All students at this stop already match that status.'
      );
      return;
    }

    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((t) =>
        t.id === tripId ? { ...t, boarding: result.updated, lastUpdatedAt: now } : t
      ),
      driverEvents: [
        {
          id: `dev-bulk-${Date.now()}`,
          tripId: targetTrip.id,
          routeCode: targetTrip.routeCode,
          driverNameEn: targetTrip.driverNameEn,
          driverNameAr: targetTrip.driverNameAr,
          eventType:
            status === 'boarded'
              ? 'student_boarded'
              : status === 'dropped'
                ? 'student_dropped'
                : 'student_no_show',
          messageEn: `Bulk marked ${result.changedStudents.length} student(s) ${status.replace('_', ' ')} at Stop #${stopSeq}`,
          messageAr: `تسجيل جماعي لـ ${result.changedStudents.length} طلاب (${status === 'boarded' ? 'صعود' : status === 'dropped' ? 'نزول' : 'غياب'}) في المحطة ${stopSeq}`,
          createdAt: now,
        },
        ...prev.driverEvents,
      ],
      messageLogs: [
        ...result.changedStudents.map((s, idx) => ({
          id: `msg-bulk-${Date.now()}-${idx}`,
          channel: 'whatsapp_sandbox' as const,
          templateCode: status === 'boarded' ? 'bus_boarding_alert' : 'bus_dropoff_alert',
          recipientLabel: `Guardian · ${isAr ? s.studentNameAr : s.studentNameEn}`,
          bodyPreview: `${s.studentNameEn} marked ${status} at Stop #${stopSeq} (${targetTrip.routeCode}).`,
          status: 'delivered_sandbox' as const,
          createdAt: now,
        })),
        ...prev.messageLogs,
      ],
      webhookDeliveries: [
        {
          id: `wh-bulk-${Date.now()}`,
          eventType: 'transport.boarding',
          endpointUrl: 'https://hooks.partner-lms.edu.sa/v1/transport',
          payloadSummary: `Bulk Stop #${stopSeq} (${targetTrip.routeCode}) · ${result.changedStudents.length} ${status}`,
          status: 'delivered',
          httpStatus: 200,
          attemptCount: 1,
          maxAttempts: 5,
          latencyMs: 118,
          lastAttemptAt: now,
          nextRetryAt: null,
          errorMessage: null,
        },
        ...(prev.webhookDeliveries ?? []),
      ],
    }));

    if (liveApiActive) {
      for (const s of result.changedStudents) {
        void expansionApiSync.updateTripBoarding(tripId, s.studentId, status);
      }
    }

    toast.success(
      isAr
        ? `تم تسجيل ${result.changedStudents.length} طلاب في المحطة #${stopSeq}.`
        : `Updated ${result.changedStudents.length} student(s) at Stop #${stopSeq}.`
    );
  };

  const handleSendDelayAlert = (tripId: string, delayMinutes: number, reason: string) => {
    const now = new Date().toISOString();
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return;
    const cleanReason = reason.trim() || (isAr ? 'ازدحام مروري في المسار' : 'Traffic congestion along route corridor');

    setState((prev) => ({
      ...prev,
      driverEvents: [
        {
          id: `dev-delay-${Date.now()}`,
          tripId: trip.id,
          routeCode: trip.routeCode,
          driverNameEn: trip.driverNameEn,
          driverNameAr: trip.driverNameAr,
          eventType: 'delay_alert',
          messageEn: `Delay alert (+${delayMinutes} min) sent to ${trip.boarding.length} guardians — ${cleanReason}`,
          messageAr: `تنبيه تأخير (+${delayMinutes} دقيقة) مرسل لـ ${trip.boarding.length} أولياء أمور — ${cleanReason}`,
          lat: trip.currentLat,
          lng: trip.currentLng,
          speedKph: trip.speedKph,
          createdAt: now,
        },
        ...prev.driverEvents,
      ],
      messageLogs: [
        {
          id: `msg-delay-${Date.now()}`,
          channel: 'whatsapp_sandbox',
          templateCode: 'bus_delay_broadcast',
          recipientLabel: `${trip.routeCode} (${trip.boarding.length} Guardians)`,
          bodyPreview: `Route ${trip.routeCode} delayed ~${delayMinutes} min: ${cleanReason}`,
          status: 'delivered_sandbox',
          createdAt: now,
        },
        ...prev.messageLogs,
      ],
      webhookDeliveries: [
        {
          id: `wh-delay-${Date.now()}`,
          eventType: 'transport.delay',
          endpointUrl: 'https://hooks.partner-lms.edu.sa/v1/transport',
          payloadSummary: `${trip.routeCode} delay +${delayMinutes}m: ${cleanReason}`,
          status: 'delivered',
          httpStatus: 200,
          attemptCount: 1,
          maxAttempts: 5,
          latencyMs: 105,
          lastAttemptAt: now,
          nextRetryAt: null,
          errorMessage: null,
        },
        ...(prev.webhookDeliveries ?? []),
      ],
    }));
    toast.success(
      isAr
        ? `تم إرسال تنبيه التأخير (+${delayMinutes} د) لأولياء أمور المسار ${trip.routeCode}.`
        : `Delay alert (+${delayMinutes}m) dispatched to ${trip.routeCode} guardians.`
    );
  };

  const handleAssignCover = (
    slotId: string,
    teacher: {
      id: string;
      nameEn: string;
      nameAr: string;
      mode?: 'auto' | 'manual';
      score?: number;
      subjectMatch?: boolean;
    }
  ) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const targetSlot = prev.coverSlots.find((s) => s.id === slotId);
      const prevSubId = targetSlot?.substituteTeacherId ?? null;
      return {
        ...prev,
        coverSlots: prev.coverSlots.map((slot) =>
          slot.id === slotId
            ? {
                ...slot,
                substituteTeacherId: teacher.id,
                substituteTeacherEn: teacher.nameEn,
                substituteTeacherAr: teacher.nameAr,
                status: 'assigned',
                assignmentMode: teacher.mode ?? 'manual',
                matchScore: teacher.score ?? slot.matchScore ?? null,
                subjectMatch: teacher.subjectMatch ?? slot.subjectMatch ?? false,
                notifiedAt: now,
              }
            : slot
        ),
        teachers: prev.teachers.map((t) => {
          if (t.teacherId === prevSubId && prevSubId !== teacher.id) {
            return { ...t, weeklyCoverCount: Math.max(0, t.weeklyCoverCount - 1) };
          }
          if (t.teacherId === teacher.id && prevSubId !== teacher.id) {
            return { ...t, weeklyCoverCount: t.weeklyCoverCount + 1 };
          }
          return t;
        }),
        messageLogs: targetSlot
          ? [
              {
                id: `msg-${Date.now()}`,
                channel: 'whatsapp_sandbox',
                templateCode: 'teacher_cover_assigned',
                recipientLabel: isAr ? teacher.nameAr : teacher.nameEn,
                bodyPreview: `Cover assigned: ${targetSlot.subjectEn} (${targetSlot.sectionLabel}) P${targetSlot.period} at ${targetSlot.startTime}.`,
                status: 'delivered_sandbox',
                createdAt: now,
              },
              ...prev.messageLogs,
            ]
          : prev.messageLogs,
        webhookDeliveries: targetSlot
          ? [
              {
                id: `wh-cov-${Date.now()}`,
                eventType: 'cover.assigned',
                endpointUrl: 'https://notify.manara-erp.sa/webhooks/cover',
                payloadSummary: `${targetSlot.subjectEn} (${targetSlot.sectionLabel} P${targetSlot.period}) → ${teacher.nameEn}`,
                status: 'delivered',
                httpStatus: 200,
                attemptCount: 1,
                maxAttempts: 5,
                latencyMs: 98,
                lastAttemptAt: now,
                nextRetryAt: null,
                errorMessage: null,
              },
              ...(prev.webhookDeliveries ?? []),
            ]
          : prev.webhookDeliveries,
      };
    });
    if (liveApiActive) {
      void expansionApiSync.assignCover(slotId, {
        substituteTeacherId: teacher.id,
        substituteTeacherEn: teacher.nameEn,
        substituteTeacherAr: teacher.nameAr,
      });
    }
    toast.success(isAr ? 'تم تعيين المعلم البديل وإرسال إشعار المحاكاة.' : 'Substitute assigned and notified.');
  };

  const handleAutoAssignAll = (sameBranchOnly: boolean) => {
    const now = new Date().toISOString();
    const absentIds = new Set(
      state.dailyAbsences.filter((a) => a.serviceDate === coverServiceDate).map((a) => a.teacherId)
    );
    const result = autoAssignDailyCovers({
      coverSlots: state.coverSlots,
      teachers: state.teachers,
      absentTeacherIds: absentIds,
      serviceDate: coverServiceDate,
      sameBranchOnly,
    });
    if (result.assignments.length === 0) {
      toast.error(
        isAr
          ? 'لا يوجد معلمون متاحون دون تعارض لتغطية الحصص المفتوحة.'
          : 'No conflict-free substitutes available for remaining open periods.'
      );
      return;
    }
    setState((prev) => {
      const assignedBySlot = new Map(result.assignments.map((a) => [a.slotId, a]));
      const addedCoversByTeacher = new Map<string, number>();
      const newLogs = result.assignments.map((proposal, idx) => {
        addedCoversByTeacher.set(
          proposal.teacherId,
          (addedCoversByTeacher.get(proposal.teacherId) ?? 0) + 1
        );
        const slot = prev.coverSlots.find((s) => s.id === proposal.slotId);
        return {
          id: `msg-auto-${Date.now()}-${idx}`,
          channel: 'whatsapp_sandbox' as const,
          templateCode: 'teacher_cover_assigned',
          recipientLabel: isAr ? proposal.teacherNameAr : proposal.teacherNameEn,
          bodyPreview: slot
            ? `Auto-cover: ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.`
            : 'Auto-cover assigned.',
          status: 'delivered_sandbox' as const,
          createdAt: now,
        };
      });
      return {
        ...prev,
        coverSlots: prev.coverSlots.map((slot) => {
          const proposal = assignedBySlot.get(slot.id);
          if (!proposal) return slot;
          return {
            ...slot,
            substituteTeacherId: proposal.teacherId,
            substituteTeacherEn: proposal.teacherNameEn,
            substituteTeacherAr: proposal.teacherNameAr,
            status: 'assigned',
            assignmentMode: 'auto',
            matchScore: proposal.score,
            subjectMatch: proposal.subjectMatch,
            notifiedAt: now,
          };
        }),
        teachers: prev.teachers.map((t) => {
          const add = addedCoversByTeacher.get(t.teacherId) ?? 0;
          return add > 0 ? { ...t, weeklyCoverCount: t.weeklyCoverCount + add } : t;
        }),
        messageLogs: [...newLogs, ...prev.messageLogs],
        webhookDeliveries: [
          {
            id: `wh-auto-${Date.now()}`,
            eventType: 'cover.assigned',
            endpointUrl: 'https://notify.manara-erp.sa/webhooks/cover',
            payloadSummary: `Auto-assigned ${result.summary.assignedCount} period(s) on ${coverServiceDate}`,
            status: 'delivered',
            httpStatus: 200,
            attemptCount: 1,
            maxAttempts: 5,
            latencyMs: 132,
            lastAttemptAt: now,
            nextRetryAt: null,
            errorMessage: null,
          },
          ...(prev.webhookDeliveries ?? []),
        ],
      };
    });
    if (liveApiActive) {
      void expansionApiSync.autoAssignCovers({
        serviceDate: coverServiceDate,
        sameBranchOnly,
        notifySubstitutes: true,
      });
    }
    toast.success(
      isAr
        ? `تم توزيع ${result.summary.assignedCount} حصص تلقائياً (${result.summary.specialistMatches} بتطابق تخصص).`
        : `Auto-assigned ${result.summary.assignedCount} covers (${result.summary.specialistMatches} specialist matches).`
    );
  };

  const handleUnassignCover = (slotId: string) => {
    setState((prev) => {
      const target = prev.coverSlots.find((s) => s.id === slotId);
      const prevSubId = target?.substituteTeacherId ?? null;
      return {
        ...prev,
        coverSlots: prev.coverSlots.map((slot) =>
          slot.id === slotId
            ? {
                ...slot,
                substituteTeacherId: null,
                substituteTeacherEn: null,
                substituteTeacherAr: null,
                status: 'open',
                assignmentMode: undefined,
                matchScore: null,
                subjectMatch: false,
                notifiedAt: null,
              }
            : slot
        ),
        teachers: prevSubId
          ? prev.teachers.map((t) =>
              t.teacherId === prevSubId ? { ...t, weeklyCoverCount: Math.max(0, t.weeklyCoverCount - 1) } : t
            )
          : prev.teachers,
      };
    });
    if (liveApiActive) {
      void expansionApiSync.unassignCover(slotId);
    }
    toast.success(isAr ? 'تم إعادة فتح الحصة للتغطية.' : 'Cover slot reopened.');
  };

  const handleCompleteCover = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      coverSlots: prev.coverSlots.map((slot) =>
        slot.id === slotId ? { ...slot, status: 'completed' } : slot
      ),
    }));
    if (liveApiActive) {
      void expansionApiSync.completeCover(slotId);
    }
    toast.success(isAr ? 'تم توثيق إتمام التغطية.' : 'Cover slot marked completed.');
  };

  const handleUpdateCoverNotes = (slotId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      coverSlots: prev.coverSlots.map((slot) =>
        slot.id === slotId ? { ...slot, handoverNotes: notes.trim() || null } : slot
      ),
    }));
    toast.success(isAr ? 'تم حفظ ملاحظات تسليم الدرس للبديل.' : 'Substitute lesson handover notes saved.');
  };

  const handleNotifySubstitute = (slotId: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const slot = prev.coverSlots.find((s) => s.id === slotId);
      if (!slot || !slot.substituteTeacherId) return prev;
      return {
        ...prev,
        coverSlots: prev.coverSlots.map((s) => (s.id === slotId ? { ...s, notifiedAt: now } : s)),
        messageLogs: [
          {
            id: `msg-cov-${Date.now()}`,
            channel: 'whatsapp_sandbox',
            templateCode: 'teacher_cover_reminder',
            recipientLabel: isAr ? (slot.substituteTeacherAr ?? '') : (slot.substituteTeacherEn ?? ''),
            bodyPreview: `Reminder: Cover ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.${slot.handoverNotes ? ` Notes: ${slot.handoverNotes}` : ''}`,
            status: 'delivered_sandbox',
            createdAt: now,
          },
          ...prev.messageLogs,
        ],
      };
    });
    toast.success(isAr ? 'تم إرسال تذكير واتساب للمعلم البديل.' : 'WhatsApp reminder dispatched to substitute.');
  };

  const handleNotifyAllAssigned = (serviceDate: string) => {
    const now = new Date().toISOString();
    const assignedSlots = state.coverSlots.filter(
      (s) => s.serviceDate === serviceDate && s.status === 'assigned' && Boolean(s.substituteTeacherId)
    );
    const pendingNotify = assignedSlots.filter((s) => !s.notifiedAt);
    const targets = pendingNotify.length > 0 ? pendingNotify : assignedSlots;
    if (targets.length === 0) {
      toast.info(isAr ? 'لا توجد تغطيات معيّنة لإرسال إشعارها حالياً.' : 'No assigned cover slots to notify.');
      return;
    }
    const targetIds = new Set(targets.map((t) => t.id));
    setState((prev) => ({
      ...prev,
      coverSlots: prev.coverSlots.map((s) => (targetIds.has(s.id) ? { ...s, notifiedAt: now } : s)),
      messageLogs: [
        ...targets.map((slot, idx) => ({
          id: `msg-bulk-cov-${Date.now()}-${idx}`,
          channel: 'whatsapp_sandbox' as const,
          templateCode: 'teacher_cover_reminder',
          recipientLabel: isAr ? (slot.substituteTeacherAr ?? '') : (slot.substituteTeacherEn ?? ''),
          bodyPreview: `Cover Alert: ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.`,
          status: 'delivered_sandbox' as const,
          createdAt: now,
        })),
        ...prev.messageLogs,
      ],
    }));
    toast.success(
      isAr
        ? `تم إرسال إشعارات واتساب لـ ${targets.length} تغطية معيّنة.`
        : `Dispatched WhatsApp notifications for ${targets.length} assigned cover(s).`
    );
  };

  const handleReportAbsence = (payload: {
    teacherId: string;
    reason: AbsenceReason;
    notes: string;
    autoAssign: boolean;
  }) => {
    const now = new Date().toISOString();
    const teacher = state.teachers.find((t) => t.teacherId === payload.teacherId);
    if (!teacher) return;

    const absence = {
      id: `abs-${Date.now()}`,
      branchId: teacher.branchId,
      serviceDate: coverServiceDate,
      dayOfWeek,
      teacherId: teacher.teacherId,
      teacherNameEn: teacher.nameEn,
      teacherNameAr: teacher.nameAr,
      reason: payload.reason,
      notes: payload.notes || null,
      reportedAt: now,
    };
    const generated = generateCoverSlotsFromAbsence({
      absence,
      schedules: state.teacherSchedules,
      existingSlots: state.coverSlots,
    });
    let combinedSlots = [...state.coverSlots, ...generated];
    let autoAssignedCount = 0;
    const addedCoversByTeacher = new Map<string, number>();
    const newLogs: ExpansionWorkspaceState['messageLogs'] = [];

    if (payload.autoAssign && generated.length > 0) {
      const absentIds = new Set([
        ...state.dailyAbsences.filter((a) => a.serviceDate === coverServiceDate).map((a) => a.teacherId),
        teacher.teacherId,
      ]);
      const auto = autoAssignDailyCovers({
        coverSlots: combinedSlots,
        teachers: state.teachers,
        absentTeacherIds: absentIds,
        serviceDate: coverServiceDate,
      });
      const proposals = new Map(auto.assignments.map((a) => [a.slotId, a]));
      autoAssignedCount = auto.summary.assignedCount;
      combinedSlots = combinedSlots.map((slot) => {
        const p = proposals.get(slot.id);
        if (!p) return slot;
        addedCoversByTeacher.set(p.teacherId, (addedCoversByTeacher.get(p.teacherId) ?? 0) + 1);
        newLogs.push({
          id: `msg-abs-${Date.now()}-${slot.id}`,
          channel: 'whatsapp_sandbox',
          templateCode: 'teacher_cover_assigned',
          recipientLabel: isAr ? p.teacherNameAr : p.teacherNameEn,
          bodyPreview: `Auto-cover: ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.`,
          status: 'delivered_sandbox',
          createdAt: now,
        });
        return {
          ...slot,
          substituteTeacherId: p.teacherId,
          substituteTeacherEn: p.teacherNameEn,
          substituteTeacherAr: p.teacherNameAr,
          status: 'assigned',
          assignmentMode: 'auto',
          matchScore: p.score,
          subjectMatch: p.subjectMatch,
          notifiedAt: now,
        };
      });
    }

    setState((prev) => ({
      ...prev,
      dailyAbsences: [absence, ...prev.dailyAbsences],
      coverSlots: combinedSlots,
      teachers: prev.teachers.map((t) => {
        const add = addedCoversByTeacher.get(t.teacherId) ?? 0;
        return add > 0 ? { ...t, weeklyCoverCount: t.weeklyCoverCount + add } : t;
      }),
      messageLogs: [...newLogs, ...prev.messageLogs],
    }));

    if (liveApiActive) {
      void expansionApiSync.reportAbsence({
        teacherId: teacher.teacherId,
        serviceDate: coverServiceDate,
        dayOfWeek,
        branchId: teacher.branchId,
        reason: payload.reason,
        autoAssign: payload.autoAssign,
      });
    }

    toast.success(
      isAr
        ? `تم تسجيل غياب ${teacher.nameAr} وتوليد ${generated.length} حصص${autoAssignedCount > 0 ? ` (تعيين ${autoAssignedCount} تلقائياً)` : ''}.`
        : `Logged absence for ${teacher.nameEn}: ${generated.length} period(s) generated${autoAssignedCount > 0 ? `, ${autoAssignedCount} auto-assigned` : ''}.`
    );
  };

  const handleMarkRead = (announcementId: string, userId: string, acknowledge = false) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((ann) => {
        if (ann.id !== announcementId) return ann;
        const existing = ann.receipts.find((r) => r.userId === userId);
        if (existing) {
          if (!acknowledge || existing.acknowledgedAt) return ann;
          return {
            ...ann,
            receipts: ann.receipts.map((r) =>
              r.userId === userId ? { ...r, acknowledgedAt: now } : r
            ),
          };
        }
        return {
          ...ann,
          receipts: [
            ...ann.receipts,
            {
              announcementId,
              userId,
              readAt: now,
              acknowledgedAt: acknowledge ? now : null,
              channel: 'portal',
            },
          ],
        };
      }),
    }));
    if (liveApiActive) void expansionApiSync.markAnnouncementRead(announcementId);
    toast.success(
      acknowledge
        ? isAr ? 'تم تأكيد إقرار الاستلام.' : 'Acknowledgement recorded.'
        : isAr ? 'تم تسجيل إيصال القراءة.' : 'Read receipt recorded.'
    );
  };

  const handleRemindUnread = (announcementId: string, unreadCount: number) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((ann) =>
        ann.id === announcementId
          ? {
              ...ann,
              remindersSentCount: (ann.remindersSentCount ?? 0) + 1,
              lastReminderAt: now,
            }
          : ann
      ),
      messageLogs: [
        {
          id: `msg-${Date.now()}`,
          channel: 'whatsapp_sandbox',
          templateCode: 'announcement_reminder',
          recipientLabel: `${unreadCount} unread recipients`,
          bodyPreview: `Reminder dispatched for announcement ${announcementId}.`,
          status: 'delivered_sandbox',
          createdAt: now,
        },
        ...prev.messageLogs,
      ],
      webhookDeliveries: [
        {
          id: `wh-ann-${Date.now()}`,
          ...resolveWebhookIntegrationForEvent('announcement.reminder'),
          eventType: 'announcement.reminder',
          payloadSummary: `Reminder dispatched for ${announcementId} (${unreadCount} unread)`,
          status: 'delivered',
          httpStatus: 200,
          attemptCount: 1,
          maxAttempts: 5,
          latencyMs: 109,
          lastAttemptAt: now,
          nextRetryAt: null,
          errorMessage: null,
          signatureHeader: `sha256=${Date.now().toString(16)}a7f0e1c9d34b`,
          payloadJson: buildWebhookPayloadEnvelope({
            deliveryId: `wh-ann-${Date.now()}`,
            eventType: 'announcement.reminder',
            summary: `Reminder dispatched for ${announcementId} (${unreadCount} unread)`,
            timestampIso: now,
            data: { announcementId, unreadCount },
          }),
        },
        ...(prev.webhookDeliveries ?? []),
      ],
    }));
    if (liveApiActive) void expansionApiSync.remindUnread(announcementId);
    toast.success(
      isAr
        ? `تم إرسال التذكير لـ ${unreadCount} مستلم غير قارئ.`
        : `Reminder dispatched to ${unreadCount} unread recipient(s).`
    );
  };

  const handleRemindSingle = (announcementId: string, userId: string, nameLabel: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((ann) =>
        ann.id === announcementId
          ? {
              ...ann,
              remindersSentCount: (ann.remindersSentCount ?? 0) + 1,
              lastReminderAt: now,
            }
          : ann
      ),
      messageLogs: [
        {
          id: `msg-${Date.now()}-${userId}`,
          channel: 'whatsapp_sandbox',
          templateCode: 'announcement_reminder_direct',
          recipientLabel: nameLabel,
          bodyPreview: `Direct reminder dispatched for announcement ${announcementId}.`,
          status: 'delivered_sandbox',
          createdAt: now,
        },
        ...prev.messageLogs,
      ],
    }));
    if (liveApiActive) void expansionApiSync.remindUnread(announcementId);
    toast.success(
      isAr ? `تم إرسال تذكير فردي إلى ${nameLabel}.` : `Direct reminder sent to ${nameLabel}.`
    );
  };

  const handleScheduleReminder = (announcementId: string, scheduledAt: string) => {
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((ann) =>
        ann.id === announcementId ? { ...ann, scheduledReminderAt: scheduledAt } : ann
      ),
    }));
    toast.success(isAr ? 'تم حفظ موعد التذكير المجدول.' : 'Reminder schedule saved.');
  };

  const handleCreateAnnouncement = (payload: {
    titleEn: string;
    titleAr: string;
    audience: 'all' | 'parents' | 'students' | 'teachers';
  }) => {
    const now = new Date().toISOString();
    const roster = [
      { userId: 'u-p1', nameEn: 'Abdullah Al-Harbi', nameAr: 'عبدالله الحربي', role: 'parent' as const },
      { userId: 'u-p2', nameEn: 'Mona Al-Mansoor', nameAr: 'منى المنصور', role: 'parent' as const },
      { userId: 'u-s1', nameEn: 'Omar Al-Harbi', nameAr: 'عمر الحربي', role: 'student' as const },
      { userId: 'u-s2', nameEn: 'Lina Al-Mansoor', nameAr: 'لينا المنصور', role: 'student' as const },
      { userId: 'u-t1', nameEn: 'Noura Al-Shehri', nameAr: 'نورة الشهري', role: 'teacher' as const },
      { userId: 'u-t2', nameEn: 'Reem Al-Rashed', nameAr: 'ريم الراشد', role: 'teacher' as const },
    ];
    const targetRecipients =
      payload.audience === 'all'
        ? roster
        : roster.filter((r) =>
            payload.audience === 'parents'
              ? r.role === 'parent'
              : payload.audience === 'students'
                ? r.role === 'student'
                : r.role === 'teacher'
          );
    setState((prev) => ({
      ...prev,
      announcements: [
        {
          id: `ann-${Date.now()}`,
          titleEn: payload.titleEn,
          titleAr: payload.titleAr,
          audience: payload.audience,
          publishedAt: now,
          remindersSentCount: 0,
          lastReminderAt: null,
          scheduledReminderAt: null,
          targetRecipients,
          receipts: [],
        },
        ...prev.announcements,
      ],
    }));
    toast.success(isAr ? 'تم نشر الإعلان وتفعيل تتبع القراءة.' : 'Announcement published with read tracking.');
  };

  const handleSelectFramework = (code: CurriculumFrameworkCode) => {
    setState((prev) => ({ ...prev, activeFramework: code }));
  };

  const handleSaveWeights = (weights: EarlyWarningWeights) => {
    setState((prev) => ({ ...prev, riskWeights: weights }));
    if (liveApiActive) void expansionApiSync.saveRiskWeights(weights);
    toast.success(isAr ? 'تم تحديث أوزان الإنذار المبكر وإعادة التقييم.' : 'Risk weights updated and recalculated.');
  };

  const handleLogIntervention = (
    studentId: string,
    note: string,
    meta?: { actionType: InterventionActionType; owner: string; followUpDate?: string | null }
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      riskStudents: prev.riskStudents.map((s) =>
        s.studentId === studentId
          ? {
              ...s,
              interventionNote: note,
              interventionHistory: [
                {
                  id: `int-${Date.now()}`,
                  actionType: meta?.actionType ?? 'note',
                  note,
                  owner: meta?.owner ?? (isAr ? 'المرشد الطلابي' : 'Student Counselor'),
                  status: 'open',
                  followUpDate: meta?.followUpDate ?? null,
                  createdAt: now,
                },
                ...(s.interventionHistory ?? []),
              ],
            }
          : s
      ),
    }));
    if (liveApiActive) void expansionApiSync.logIntervention(studentId, note);
    toast.success(isAr ? 'تم توثيق خطة التدخل.' : 'Intervention action saved.');
  };

  const handleToggleInterventionStatus = (studentId: string, interventionId: string) => {
    setState((prev) => ({
      ...prev,
      riskStudents: prev.riskStudents.map((s) =>
        s.studentId === studentId
          ? {
              ...s,
              interventionHistory: (s.interventionHistory ?? []).map((item) =>
                item.id === interventionId
                  ? { ...item, status: item.status === 'completed' ? 'open' : 'completed' }
                  : item
              ),
            }
          : s
      ),
    }));
    toast.success(isAr ? 'تم تحديث حالة خطة التدخل.' : 'Intervention status updated.');
  };

  const handleSendWhatsAppTest = (
    templateCode: string,
    recipientRef: string,
    bodyPreview: string,
    options?: { simulateFailure?: boolean }
  ) => {
    const now = new Date().toISOString();
    const meta = getWhatsAppTemplateMeta(templateCode);
    const shouldFail = Boolean(options?.simulateFailure);
    const localId = `msg-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      messageLogs: [
        {
          id: localId,
          channel: 'whatsapp_sandbox',
          templateCode,
          recipientLabel: recipientRef,
          bodyPreview,
          status: shouldFail ? 'failed' : 'delivered_sandbox',
          createdAt: now,
          updatedAt: now,
          providerMode: whatsappProviderMode,
          retryCount: 0,
          lastError: shouldFail ? 'Simulated Meta Cloud API 131026: recipient unreachable' : null,
          triggerEvent: meta?.triggerEvent,
        },
        ...prev.messageLogs,
      ],
    }));
    if (liveApiActive) {
      void expansionApiSync
        .sendWhatsAppTest({
          templateCode,
          recipientRef,
          bodyPreview,
          triggerEvent: meta?.triggerEvent,
          simulateFailure: shouldFail,
        })
        .then((res) => {
          if (!res.ok) return;
          setState((prev) => ({
            ...prev,
            messageLogs: prev.messageLogs.map((item) =>
              item.id === localId
                ? {
                    ...item,
                    id: res.data.id || item.id,
                    externalMessageId: res.data.externalMessageId,
                    lastError: res.data.errorMessage ?? item.lastError,
                  }
                : item
            ),
          }));
        });
    }
    if (shouldFail) {
      toast.error(isAr ? 'تمت محاكاة فشل إرسال رسالة واتساب (131026).' : 'Simulated WhatsApp delivery failure (131026).');
    } else {
      toast.success(isAr ? 'تم تسليم الرسالة في سجل المحاكاة.' : 'Message logged in sandbox adapter.');
    }
  };

  const handleTransitionWhatsAppStatus = (
    messageId: string,
    targetStatus: 'delivered_sandbox' | 'read' | 'failed'
  ) => {
    setState((prev) => ({
      ...prev,
      messageLogs: prev.messageLogs.map((item) =>
        item.id === messageId
          ? simulateWhatsAppStatusTransition(item, targetStatus)
          : item
      ),
    }));
    if (liveApiActive) {
      void expansionApiSync.transitionWhatsAppStatus(messageId, { status: targetStatus });
    }
    if (targetStatus === 'delivered_sandbox') {
      toast.success(isAr ? 'تمت إعادة إرسال رسالة واتساب بنجاح.' : 'WhatsApp dispatch retried successfully.');
    } else if (targetStatus === 'read') {
      toast.success(isAr ? 'تم تحديث الحالة إلى مقروء.' : 'Message marked as read.');
    } else {
      toast.error(isAr ? 'تم تسجيل تعثر التسليم.' : 'Message marked as failed.');
    }
  };

  const handleSimulatePunch = (deviceCode: string, externalUserCode: string, direction: 'check_in' | 'check_out') => {
    const now = new Date().toISOString();
    const matchedStudent = state.riskStudents.find((s) => s.studentNo.endsWith(externalUserCode.slice(-4)));
    const isEmployee = externalUserCode.startsWith('EMP-');
    setState((prev) => {
      const duplicate = prev.punchLogs.some(
        (p) =>
          p.deviceCode === deviceCode &&
          p.externalUserCode === externalUserCode &&
          p.direction === direction &&
          Date.now() - new Date(p.punchedAt).getTime() < 30000
      );
      return {
        ...prev,
        punchLogs: [
          {
            id: `punch-${Date.now()}`,
            deviceCode,
            externalUserCode,
            resolvedName: matchedStudent
              ? isAr ? matchedStudent.nameAr : matchedStudent.nameEn
              : isEmployee
                ? 'Staff Record'
                : null,
            direction,
            resolutionStatus: duplicate
              ? 'duplicate'
              : matchedStudent
                ? 'matched_student'
                : isEmployee
                  ? 'matched_employee'
                  : 'unmatched',
            punchedAt: now,
          },
          ...prev.punchLogs,
        ],
        webhookDeliveries: [
          {
            id: `wh-bio-${Date.now()}`,
            ...resolveWebhookIntegrationForEvent('attendance.punch'),
            eventType: 'attendance.punch',
            payloadSummary: `${deviceCode} · ${externalUserCode} (${direction})`,
            status: 'delivered',
            httpStatus: 200,
            attemptCount: 1,
            maxAttempts: 5,
            latencyMs: 114,
            lastAttemptAt: now,
            nextRetryAt: null,
            errorMessage: null,
            signatureHeader: `sha256=${Date.now().toString(16)}e41c80b2`,
            payloadJson: buildWebhookPayloadEnvelope({
              deliveryId: `wh-bio-${Date.now()}`,
              eventType: 'attendance.punch',
              summary: `${deviceCode} · ${externalUserCode} (${direction})`,
              timestampIso: now,
              data: { deviceCode, externalUserCode, direction },
            }),
          },
          ...(prev.webhookDeliveries ?? []),
        ],
      };
    });
    if (liveApiActive) {
      void expansionApiSync.ingestBiometricPunch({
        deviceCode,
        externalUserCode,
        direction,
        branchId: 'branch-riyadh',
      });
    }
    toast.success(isAr ? 'تمت معالجة البصمة.' : 'Biometric punch processed.');
  };

  const handleCreateClient = (name: string, scopes: string[]) => {
    const rand = Math.random().toString(36).slice(2, 10);
    const clientId = `mmk_${rand}`;
    const clientSecret = `sec_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      apiClients: [
        {
          id: `cli-${Date.now()}`,
          name,
          clientId,
          scopes,
          branchCode: 'ALL',
          status: 'active',
          lastUsedAt: null,
          createdAt: now,
        },
        ...prev.apiClients,
      ],
    }));
    if (liveApiActive) {
      void expansionApiSync.createApiClient({ name, scopes, branchCode: 'ALL' });
    }
    toast.success(isAr ? 'تم إنشاء عميل OAuth 2.0.' : 'OAuth 2.0 client created.');
    return { clientId, clientSecret };
  };

  const handleRevokeClient = (id: string) => {
    setState((prev) => ({
      ...prev,
      apiClients: prev.apiClients.map((c) => (c.id === id ? { ...c, status: 'revoked' } : c)),
    }));
    if (liveApiActive) {
      void expansionApiSync.revokeApiClient(id);
    }
    toast.success(isAr ? 'تم إلغاء صلاحية العميل.' : 'API client revoked.');
  };

  const handleTriggerBatch = (dataset: ExpansionBatchJob['dataset'], format: 'csv' | 'json') => {
    const now = new Date().toISOString();
    const rowMap: Record<ExpansionBatchJob['dataset'], number> = {
      oneroster_bundle: 1248,
      students: 412,
      attendance: 6840,
      grades: 3120,
    };
    const jobId = `batch-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      batchJobs: [
        {
          id: jobId,
          dataset,
          format,
          status: 'completed',
          rowCount: rowMap[dataset],
          createdAt: now,
        },
        ...prev.batchJobs,
      ],
      webhookDeliveries: [
        {
          id: `wh-bat-${Date.now()}`,
          ...resolveWebhookIntegrationForEvent('oneroster.batch_completed'),
          eventType: 'oneroster.batch_completed',
          payloadSummary: `Batch export ${dataset} (${format.toUpperCase()}) · ${rowMap[dataset]} rows`,
          status: 'delivered',
          httpStatus: 200,
          attemptCount: 1,
          maxAttempts: 5,
          latencyMs: 134,
          lastAttemptAt: now,
          nextRetryAt: null,
          errorMessage: null,
          signatureHeader: `sha256=${Date.now().toString(16)}c92a44f1`,
          payloadJson: buildWebhookPayloadEnvelope({
            deliveryId: `wh-bat-${Date.now()}`,
            eventType: 'oneroster.batch_completed',
            summary: `Batch export ${dataset} (${format.toUpperCase()}) · ${rowMap[dataset]} rows`,
            timestampIso: now,
            data: { jobId, dataset, format, rowCount: rowMap[dataset] },
          }),
        },
        ...(prev.webhookDeliveries ?? []),
      ],
    }));
    if (liveApiActive) {
      void expansionApiSync.triggerBatchExport({ dataset, format });
    }
    toast.success(isAr ? 'اكتملت مهمة التصدير الجماعي.' : 'Batch export job completed.');
  };

  const handleToggleWebhookSubscription = (subscriptionId: string) => {
    const target = webhookSubscriptions.find((s) => s.id === subscriptionId);
    setWebhookSubscriptions((prev) =>
      prev.map((sub) => (sub.id === subscriptionId ? { ...sub, active: !sub.active } : sub))
    );
    if (liveApiActive) {
      void expansionApiSync.toggleWebhookSubscription(subscriptionId);
    }
    if (target) {
      toast.info(
        target.active
          ? isAr
            ? `تم إيقاف نقطة ${target.integrationName} مؤقتاً.`
            : `Paused webhook endpoint: ${target.integrationName}.`
          : isAr
            ? `تم تفعيل نقطة ${target.integrationName}.`
            : `Activated webhook endpoint: ${target.integrationName}.`
      );
    }
  };

  const handleRetryWebhook = (
    deliveryId: string,
    options?: { forceFail?: boolean; simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504 }
  ) => {
    const now = new Date().toISOString();
    let updatedStatus: string | null = null;
    setState((prev) => ({
      ...prev,
      webhookDeliveries: (prev.webhookDeliveries ?? []).map((item) => {
        if (item.id !== deliveryId) return item;
        const next = simulateWebhookRetry(item, {
          forceFail: options?.forceFail,
          simulatedHttpStatus: options?.simulatedHttpStatus,
          nowIso: now,
        });
        updatedStatus = next.status;
        return next;
      }),
    }));
    if (liveApiActive) {
      void expansionApiSync.retryWebhook(deliveryId, {
        forceFail: options?.forceFail,
        simulatedHttpStatus: options?.simulatedHttpStatus,
      });
    }
    if (updatedStatus === 'delivered') {
      toast.success(isAr ? 'تم تسليم الـ Webhook بنجاح (HTTP 200).' : 'Webhook retried and delivered (HTTP 200).');
    } else if (updatedStatus) {
      toast.error(isAr ? 'فشل التسليم وتمت جدولة إعادة المحاولة.' : 'Webhook attempt failed; backoff retry scheduled.');
    }
  };

  const handleRetryAllFailedWebhooks = () => {
    const now = new Date().toISOString();
    const list = state.webhookDeliveries ?? [];
    const pendingCount = list.filter((d) => d.status !== 'delivered').length;
    if (pendingCount === 0) {
      toast.info(isAr ? 'جميع الـ Webhooks مسلّمة بنجاح بالفعل.' : 'All webhooks are already delivered.');
      return;
    }
    setState((prev) => ({
      ...prev,
      webhookDeliveries: (prev.webhookDeliveries ?? []).map((d) =>
        d.status === 'delivered' ? d : simulateWebhookRetry(d, { forceFail: false, nowIso: now })
      ),
    }));
    if (liveApiActive) {
      void expansionApiSync.retryAllFailedWebhooks();
    }
    toast.success(
      isAr
        ? `تمت إعادة إرسال وتسليم ${pendingCount} طلبات متعثرة.`
        : `Retried and delivered ${pendingCount} failed/pending webhook(s).`
    );
  };

  const handleSimulateWebhookDispatch = (params: {
    eventType: WebhookEventType;
    forceFail: boolean;
    simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504;
  }) => {
    const now = new Date().toISOString();
    const resolved = resolveWebhookIntegrationForEvent(params.eventType);
    const matchingSub = webhookSubscriptions.find((s) => s.subscribedEvents.includes(params.eventType));
    const deliveryId = `wh-sim-${Date.now()}`;
    const summary = params.forceFail
      ? `Simulated outage for ${params.eventType} (${matchingSub?.integrationName ?? resolved.integrationName})`
      : `Live integration test event: ${params.eventType}`;
    const payloadJson = buildWebhookPayloadEnvelope({
      deliveryId,
      eventType: params.eventType,
      summary,
      timestampIso: now,
    });
    const failStatus = params.simulatedHttpStatus ?? 503;
    const isPaused = matchingSub && !matchingSub.active;
    const nextRetry = new Date(Date.now() + 60_000).toISOString();

    const newItem: ExpansionWebhookDelivery =
      params.forceFail || isPaused
        ? {
            id: deliveryId,
            integrationName: matchingSub?.integrationName ?? resolved.integrationName,
            eventType: params.eventType,
            endpointUrl: matchingSub?.endpointUrl ?? resolved.endpointUrl,
            payloadSummary: summary,
            status: 'failed',
            httpStatus: isPaused ? 503 : failStatus,
            attemptCount: 1,
            maxAttempts: 5,
            latencyMs: isPaused ? 0 : failStatus === 504 ? 4950 : 2180,
            lastAttemptAt: now,
            nextRetryAt: nextRetry,
            errorMessage: isPaused
              ? 'Endpoint paused by admin — queued in dead-letter buffer'
              : `HTTP ${failStatus} — simulated downstream outage`,
            signatureHeader: `sha256=${Date.now().toString(16)}f9128d0e44`,
            payloadJson,
            attemptHistory: [
              {
                attempt: 1,
                httpStatus: isPaused ? 503 : failStatus,
                status: 'failed',
                latencyMs: isPaused ? 0 : failStatus === 504 ? 4950 : 2180,
                timestamp: now,
                note: isPaused
                  ? 'Endpoint paused by admin'
                  : `HTTP ${failStatus} — simulated downstream outage`,
              },
            ],
          }
        : {
            id: deliveryId,
            integrationName: matchingSub?.integrationName ?? resolved.integrationName,
            eventType: params.eventType,
            endpointUrl: matchingSub?.endpointUrl ?? resolved.endpointUrl,
            payloadSummary: summary,
            status: 'delivered',
            httpStatus: 200,
            attemptCount: 1,
            maxAttempts: 5,
            latencyMs: 112,
            lastAttemptAt: now,
            nextRetryAt: null,
            errorMessage: null,
            signatureHeader: `sha256=${Date.now().toString(16)}a8329c71`,
            payloadJson,
            attemptHistory: [
              {
                attempt: 1,
                httpStatus: 200,
                status: 'delivered',
                latencyMs: 112,
                timestamp: now,
                note: 'HTTP 200 OK acknowledged',
              },
            ],
          };

    setState((prev) => ({
      ...prev,
      webhookDeliveries: [newItem, ...(prev.webhookDeliveries ?? [])],
    }));
    if (liveApiActive) {
      void expansionApiSync.simulateWebhookDispatch({
        eventType: params.eventType,
        endpointUrl: newItem.endpointUrl,
        integrationName: newItem.integrationName,
        summary,
        forceFail: params.forceFail || Boolean(isPaused),
        simulatedHttpStatus: params.simulatedHttpStatus,
      });
    }
    if (newItem.status === 'delivered') {
      toast.success(isAr ? `تم إرسال اختبار ${params.eventType} بنجاح (HTTP 200).` : `Test webhook ${params.eventType} delivered (HTTP 200).`);
    } else {
      toast.error(
        isAr
          ? `تمت محاكاة فشل إرسال Webhook (HTTP ${newItem.httpStatus}).`
          : `Simulated failed webhook dispatch (HTTP ${newItem.httpStatus}).`
      );
    }
  };

  const value: ExpansionContextValue = {
    state,
    webhookSubscriptions,
    coverServiceDate,
    setCoverServiceDate,
    dayOfWeek,
    availableCoverDates: AVAILABLE_COVER_DATES,
    streamMode,
    whatsappProviderMode,
    handleTransitionStatus,
    handleSendPing,
    handleUpdateBoarding,
    handleBulkStopBoarding,
    handleSendDelayAlert,
    handleAssignCover,
    handleAutoAssignAll,
    handleUnassignCover,
    handleCompleteCover,
    handleUpdateCoverNotes,
    handleNotifySubstitute,
    handleNotifyAllAssigned,
    handleReportAbsence,
    handleMarkRead,
    handleRemindUnread,
    handleRemindSingle,
    handleScheduleReminder,
    handleCreateAnnouncement,
    handleSelectFramework,
    handleSaveWeights,
    handleLogIntervention,
    handleToggleInterventionStatus,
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
  };

  return <ExpansionContext.Provider value={value}>{children}</ExpansionContext.Provider>;
}

export function useExpansion(): ExpansionContextValue {
  const ctx = React.useContext(ExpansionContext);
  if (!ctx) {
    throw new Error('useExpansion must be used within an ExpansionProvider');
  }
  return ctx;
}
