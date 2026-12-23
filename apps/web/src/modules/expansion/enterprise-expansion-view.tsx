'use client';

import * as React from 'react';
import {
  autoAssignDailyCovers,
  calculateBearingDeg,
  createInitialExpansionState,
  generateCoverSlotsFromAbsence,
  type AbsenceReason,
  type BoardingStatus,
  type CurriculumFrameworkCode,
  type DriverEventType,
  type EarlyWarningWeights,
  type ExpansionBatchJob,
  type ExpansionWorkspaceState,
  type InterventionActionType,
  type TripStatus,
} from '@manara/domain';
import { PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { useAuth } from '@/modules/auth/auth-provider';
import { toast } from 'sonner';
import { TransportTab } from './transport-tab';
import { ReadReceiptsTab } from './read-receipts-panel';
import { TeacherCoverBoard } from './teacher-cover-board';
import { CurriculumRiskTab } from './curriculum-risk-tab';
import { ConnectorsOneRosterTab } from './connectors-oneroster-tab';
import { expansionApiSync } from './expansion-api-sync';

const STORAGE_KEY = 'momken_erp_expansion_state_v1';

const VALID_TABS = new Set(['transport', 'cover', 'receipts', 'curriculum', 'connectors']);

function readInitialTab(): string {
  if (typeof window === 'undefined') return 'transport';
  const param = new URLSearchParams(window.location.search).get('tab');
  return param && VALID_TABS.has(param) ? param : 'transport';
}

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
    return {
      ...fallback,
      ...parsed,
      trips: hasTransportHistory ? parsed.trips : fallback.trips,
      tripPings: hasTransportHistory ? (parsed.tripPings as ExpansionWorkspaceState['tripPings']) : fallback.tripPings,
      driverEvents: hasTransportHistory ? (parsed.driverEvents as ExpansionWorkspaceState['driverEvents']) : fallback.driverEvents,
      teachers: hasBoardFields && Array.isArray(parsed.teachers) ? parsed.teachers : fallback.teachers,
      teacherSchedules: hasBoardFields ? (parsed.teacherSchedules as ExpansionWorkspaceState['teacherSchedules']) : fallback.teacherSchedules,
      dailyAbsences: hasBoardFields ? (parsed.dailyAbsences as ExpansionWorkspaceState['dailyAbsences']) : fallback.dailyAbsences,
      coverSlots: hasBoardFields ? parsed.coverSlots : fallback.coverSlots,
      announcements: hasEnrichedReceipts ? (parsed.announcements as ExpansionWorkspaceState['announcements']) : fallback.announcements,
      riskStudents: hasEnrichedRisk ? (parsed.riskStudents as ExpansionWorkspaceState['riskStudents']) : fallback.riskStudents,
    };
  } catch {
    return fallback;
  }
}

export function EnterpriseExpansionView() {
  const { language } = useErp();
  const { isAuthenticated } = useAuth();
  const isAr = language === 'ar';
  const [state, setState] = React.useState<ExpansionWorkspaceState>(() => loadInitialState());
  const [activeTab, setActiveTab] = React.useState<string>(() => readInitialTab());
  const [sseConnected, setSseConnected] = React.useState(false);
  const [apiOnline, setApiOnline] = React.useState(false);
  const liveApiActive = isAuthenticated && apiOnline;
  const streamMode: 'live' | 'sandbox' =
    isAuthenticated && ((typeof EventSource !== 'undefined' && sseConnected) || liveApiActive) ? 'live' : 'sandbox';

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
      };
    });
    toast.success(isAr ? 'تم تسجيل حالة الركوب وإرسال تنبيه ولي الأمر.' : 'Boarding recorded and guardian alert queued.');
  };

  const SERVICE_DATE = '2026-12-22';
  const DAY_OF_WEEK = 'Tue';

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
      };
    });
    toast.success(isAr ? 'تم تعيين المعلم البديل وإرسال إشعار المحاكاة.' : 'Substitute assigned and notified.');
  };

  const handleAutoAssignAll = (sameBranchOnly: boolean) => {
    const now = new Date().toISOString();
    const absentIds = new Set(
      state.dailyAbsences.filter((a) => a.serviceDate === SERVICE_DATE).map((a) => a.teacherId)
    );
    const result = autoAssignDailyCovers({
      coverSlots: state.coverSlots,
      teachers: state.teachers,
      absentTeacherIds: absentIds,
      serviceDate: SERVICE_DATE,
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
      };
    });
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
    toast.success(isAr ? 'تم إعادة فتح الحصة للتغطية.' : 'Cover slot reopened.');
  };

  const handleCompleteCover = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      coverSlots: prev.coverSlots.map((slot) =>
        slot.id === slotId ? { ...slot, status: 'completed' } : slot
      ),
    }));
    toast.success(isAr ? 'تم توثيق إتمام التغطية.' : 'Cover slot marked completed.');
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
            bodyPreview: `Reminder: Cover ${slot.subjectEn} (${slot.sectionLabel}) P${slot.period} at ${slot.startTime}.`,
            status: 'delivered_sandbox',
            createdAt: now,
          },
          ...prev.messageLogs,
        ],
      };
    });
    toast.success(isAr ? 'تم إرسال تذكير واتساب للمعلم البديل.' : 'WhatsApp reminder dispatched to substitute.');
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
      serviceDate: SERVICE_DATE,
      dayOfWeek: DAY_OF_WEEK,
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
        ...state.dailyAbsences.filter((a) => a.serviceDate === SERVICE_DATE).map((a) => a.teacherId),
        teacher.teacherId,
      ]);
      const auto = autoAssignDailyCovers({
        coverSlots: combinedSlots,
        teachers: state.teachers,
        absentTeacherIds: absentIds,
        serviceDate: SERVICE_DATE,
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

  const handleSendWhatsAppTest = (templateCode: string, recipientRef: string, bodyPreview: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      messageLogs: [
        {
          id: `msg-${Date.now()}`,
          channel: 'whatsapp_sandbox',
          templateCode,
          recipientLabel: recipientRef,
          bodyPreview,
          status: 'delivered_sandbox',
          createdAt: now,
        },
        ...prev.messageLogs,
      ],
    }));
    if (liveApiActive) {
      void expansionApiSync.sendWhatsAppTest({ templateCode, recipientRef, bodyPreview });
    }
    toast.success(isAr ? 'تم تسليم الرسالة في سجل المحاكاة.' : 'Message logged in sandbox adapter.');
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
      };
    });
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
    toast.success(isAr ? 'تم إنشاء عميل OAuth 2.0.' : 'OAuth 2.0 client created.');
    return { clientId, clientSecret };
  };

  const handleRevokeClient = (id: string) => {
    setState((prev) => ({
      ...prev,
      apiClients: prev.apiClients.map((c) => (c.id === id ? { ...c, status: 'revoked' } : c)),
    }));
    toast.success(isAr ? 'تم إلغاء صلاحية العميل.' : 'API client revoked.');
  };

  const handleTriggerBatch = (dataset: ExpansionBatchJob['dataset'], format: 'csv' | 'json') => {
    const rowMap: Record<ExpansionBatchJob['dataset'], number> = {
      oneroster_bundle: 1248,
      students: 412,
      attendance: 6840,
      grades: 3120,
    };
    setState((prev) => ({
      ...prev,
      batchJobs: [
        {
          id: `batch-${Date.now()}`,
          dataset,
          format,
          status: 'completed',
          rowCount: rowMap[dataset],
          createdAt: new Date().toISOString(),
        },
        ...prev.batchJobs,
      ],
    }));
    toast.success(isAr ? 'اكتملت مهمة التصدير الجماعي.' : 'Batch export job completed.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? 'الحلول المتقدمة والتكامل الدولي' : 'Enterprise Suite & Integrations'}
        subtitle={
          isAr
            ? 'النقل المباشر، تغطية الحصص، إيصالات القراءة، المناهج الدولية، الإنذار المبكر، وOneRoster v1.2.'
            : 'Live bus trips, teacher cover, read receipts, multi-curriculum grading, early warning analytics, and OneRoster v1.2.'
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          setActiveTab(next);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.set('tab', next);
            window.history.replaceState({}, '', url.toString());
          }
        }}
        className="space-y-5"
      >
        <TabsList className="flex flex-nowrap overflow-x-auto h-auto gap-1 pb-px">
          <TabsTrigger className="whitespace-nowrap shrink-0" value="transport">{isAr ? 'النقل المباشر' : 'Live Transport'}</TabsTrigger>
          <TabsTrigger className="whitespace-nowrap shrink-0" value="cover">{isAr ? 'لوحة تغطية الحصص' : 'Teacher Cover'}</TabsTrigger>
          <TabsTrigger className="whitespace-nowrap shrink-0" value="receipts">{isAr ? 'إيصالات القراءة' : 'Read Receipts'}</TabsTrigger>
          <TabsTrigger className="whitespace-nowrap shrink-0" value="curriculum">{isAr ? 'المناهج والإنذار المبكر' : 'Curriculum & Risk'}</TabsTrigger>
          <TabsTrigger className="whitespace-nowrap shrink-0" value="connectors">{isAr ? 'التكاملات و OneRoster' : 'Connectors & OneRoster'}</TabsTrigger>
        </TabsList>

        <TabsContent value="transport">
          <TransportTab
            language={language}
            trips={state.trips}
            tripPings={state.tripPings}
            driverEvents={state.driverEvents}
            streamMode={streamMode}
            onTransitionStatus={handleTransitionStatus}
            onSendPing={handleSendPing}
            onUpdateBoarding={handleUpdateBoarding}
          />
        </TabsContent>

        <TabsContent value="cover">
          <TeacherCoverBoard
            language={language}
            serviceDate={SERVICE_DATE}
            dayOfWeek={DAY_OF_WEEK}
            coverSlots={state.coverSlots}
            teachers={state.teachers}
            teacherSchedules={state.teacherSchedules}
            dailyAbsences={state.dailyAbsences}
            onAssignCover={handleAssignCover}
            onAutoAssignAll={handleAutoAssignAll}
            onUnassignCover={handleUnassignCover}
            onCompleteCover={handleCompleteCover}
            onNotifySubstitute={handleNotifySubstitute}
            onReportAbsence={handleReportAbsence}
          />
        </TabsContent>

        <TabsContent value="receipts">
          <ReadReceiptsTab
            language={language}
            announcements={state.announcements}
            onMarkRead={handleMarkRead}
            onRemindUnread={handleRemindUnread}
            onRemindSingle={handleRemindSingle}
            onScheduleReminder={handleScheduleReminder}
            onCreateAnnouncement={handleCreateAnnouncement}
          />
        </TabsContent>

        <TabsContent value="curriculum">
          <CurriculumRiskTab
            language={language}
            activeFramework={state.activeFramework}
            riskWeights={state.riskWeights}
            riskStudents={state.riskStudents}
            onSelectFramework={handleSelectFramework}
            onSaveWeights={handleSaveWeights}
            onLogIntervention={handleLogIntervention}
            onToggleInterventionStatus={handleToggleInterventionStatus}
          />
        </TabsContent>

        <TabsContent value="connectors">
          <ConnectorsOneRosterTab
            language={language}
            messageLogs={state.messageLogs}
            punchLogs={state.punchLogs}
            apiClients={state.apiClients}
            batchJobs={state.batchJobs}
            onSendWhatsAppTest={handleSendWhatsAppTest}
            onSimulatePunch={handleSimulatePunch}
            onCreateClient={handleCreateClient}
            onRevokeClient={handleRevokeClient}
            onTriggerBatch={handleTriggerBatch}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
