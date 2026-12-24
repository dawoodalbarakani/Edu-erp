import { DEFAULT_EARLY_WARNING_WEIGHTS } from './early-warning-weights';
import type { EarlyWarningWeights } from './early-warning-weights';

export type CurriculumFrameworkCode =
  | 'national_sa'
  | 'ib_dp'
  | 'ib_myp'
  | 'cambridge_igcse'
  | 'cambridge_alevel'
  | 'us_gpa';

export interface CurriculumBand {
  minScore: number;
  maxScore: number;
  symbol: string;
  labelEn: string;
  labelAr: string;
  points: number;
  passing: boolean;
}

export interface CurriculumTemplate {
  code: CurriculumFrameworkCode;
  nameEn: string;
  nameAr: string;
  regionEn: string;
  regionAr: string;
  maxPoints: number;
  scaleSummaryEn: string;
  scaleSummaryAr: string;
  bands: CurriculumBand[];
}

export const CURRICULUM_TEMPLATES: CurriculumTemplate[] = [
  {
    code: 'national_sa',
    nameEn: 'National Curriculum (Saudi / Arabic)',
    nameAr: 'المنهج الوطني (السعودي / العربي)',
    regionEn: 'GCC / MENA',
    regionAr: 'الخليج والشرق الأوسط',
    maxPoints: 100,
    scaleSummaryEn: '0–100% with 6 honors bands',
    scaleSummaryAr: '0–100% عبر 6 تقديرات معتمدة',
    bands: [
      { minScore: 95, maxScore: 100, symbol: 'A+', labelEn: 'Exceptional', labelAr: 'ممتاز مرتفع', points: 100, passing: true },
      { minScore: 90, maxScore: 94.99, symbol: 'A', labelEn: 'Excellent', labelAr: 'ممتاز', points: 90, passing: true },
      { minScore: 80, maxScore: 89.99, symbol: 'B', labelEn: 'Very Good', labelAr: 'جيد جداً', points: 80, passing: true },
      { minScore: 70, maxScore: 79.99, symbol: 'C', labelEn: 'Good', labelAr: 'جيد', points: 70, passing: true },
      { minScore: 50, maxScore: 69.99, symbol: 'D', labelEn: 'Pass', labelAr: 'مقبول', points: 50, passing: true },
      { minScore: 0, maxScore: 49.99, symbol: 'F', labelEn: 'Fail', labelAr: 'راسب', points: 0, passing: false },
    ],
  },
  {
    code: 'ib_dp',
    nameEn: 'IB Diploma Programme (DP)',
    nameAr: 'برنامج الدبلوم الدولي (IB DP)',
    regionEn: 'International Baccalaureate',
    regionAr: 'البكالوريا الدولية',
    maxPoints: 7,
    scaleSummaryEn: 'Levels 1–7 (4+ passing)',
    scaleSummaryAr: 'مستويات 1–7 (4 فأعلى ناجح)',
    bands: [
      { minScore: 90, maxScore: 100, symbol: '7', labelEn: 'Excellent', labelAr: 'ممتاز جداً', points: 7, passing: true },
      { minScore: 80, maxScore: 89.99, symbol: '6', labelEn: 'Very Good', labelAr: 'جيد جداً', points: 6, passing: true },
      { minScore: 70, maxScore: 79.99, symbol: '5', labelEn: 'Good', labelAr: 'جيد', points: 5, passing: true },
      { minScore: 58, maxScore: 69.99, symbol: '4', labelEn: 'Satisfactory', labelAr: 'مقبول', points: 4, passing: true },
      { minScore: 45, maxScore: 57.99, symbol: '3', labelEn: 'Mediocre', labelAr: 'متوسط منخفض', points: 3, passing: false },
      { minScore: 30, maxScore: 44.99, symbol: '2', labelEn: 'Poor', labelAr: 'ضعيف', points: 2, passing: false },
      { minScore: 0, maxScore: 29.99, symbol: '1', labelEn: 'Very Poor', labelAr: 'ضعيف جداً', points: 1, passing: false },
    ],
  },
  {
    code: 'ib_myp',
    nameEn: 'IB Middle Years Programme (MYP)',
    nameAr: 'برنامج السنوات المتوسطة (IB MYP)',
    regionEn: 'International Baccalaureate',
    regionAr: 'البكالوريا الدولية',
    maxPoints: 7,
    scaleSummaryEn: 'Criterion-based levels 1–7',
    scaleSummaryAr: 'تقييم معياري بمستويات 1–7',
    bands: [
      { minScore: 88, maxScore: 100, symbol: '7', labelEn: 'Consistent Mastery', labelAr: 'إتقان متقدم', points: 7, passing: true },
      { minScore: 76, maxScore: 87.99, symbol: '6', labelEn: 'Substantial Achievement', labelAr: 'تحصيل عالٍ', points: 6, passing: true },
      { minScore: 65, maxScore: 75.99, symbol: '5', labelEn: 'Good Achievement', labelAr: 'تحصيل جيد', points: 5, passing: true },
      { minScore: 52, maxScore: 64.99, symbol: '4', labelEn: 'Satisfactory', labelAr: 'مستوفٍ للمعيار', points: 4, passing: true },
      { minScore: 38, maxScore: 51.99, symbol: '3', labelEn: 'Developing', labelAr: 'قيد التطور', points: 3, passing: false },
      { minScore: 22, maxScore: 37.99, symbol: '2', labelEn: 'Limited', labelAr: 'محدود', points: 2, passing: false },
      { minScore: 0, maxScore: 21.99, symbol: '1', labelEn: 'Minimal', labelAr: 'أدنى مستوى', points: 1, passing: false },
    ],
  },
  {
    code: 'cambridge_igcse',
    nameEn: 'Cambridge IGCSE',
    nameAr: 'كامبريدج الدولية (IGCSE)',
    regionEn: 'UK / British Curriculum',
    regionAr: 'المنهج البريطاني',
    maxPoints: 8,
    scaleSummaryEn: 'Grades A*–G and U (ungraded)',
    scaleSummaryAr: 'درجات A* حتى G وU (غير مصنّف)',
    bands: [
      { minScore: 90, maxScore: 100, symbol: 'A*', labelEn: 'Distinction Star', labelAr: 'امتياز مع مرتبة الشرف', points: 8, passing: true },
      { minScore: 80, maxScore: 89.99, symbol: 'A', labelEn: 'Distinction', labelAr: 'امتياز', points: 7, passing: true },
      { minScore: 70, maxScore: 79.99, symbol: 'B', labelEn: 'Merit', labelAr: 'جيد جداً', points: 6, passing: true },
      { minScore: 60, maxScore: 69.99, symbol: 'C', labelEn: 'Credit', labelAr: 'جيد', points: 5, passing: true },
      { minScore: 50, maxScore: 59.99, symbol: 'D', labelEn: 'Low Pass', labelAr: 'مقبول', points: 4, passing: true },
      { minScore: 40, maxScore: 49.99, symbol: 'E', labelEn: 'Marginal', labelAr: 'حد النجاح', points: 3, passing: true },
      { minScore: 30, maxScore: 39.99, symbol: 'F', labelEn: 'Below Target', labelAr: 'دون المطلوب', points: 2, passing: false },
      { minScore: 20, maxScore: 29.99, symbol: 'G', labelEn: 'Minimal Pass', labelAr: 'ضعيف', points: 1, passing: false },
      { minScore: 0, maxScore: 19.99, symbol: 'U', labelEn: 'Ungraded', labelAr: 'غير مصنف', points: 0, passing: false },
    ],
  },
  {
    code: 'cambridge_alevel',
    nameEn: 'Cambridge International A-Level',
    nameAr: 'كامبريدج المستوى المتقدم (A-Level)',
    regionEn: 'UK / British Curriculum',
    regionAr: 'المنهج البريطاني',
    maxPoints: 6,
    scaleSummaryEn: 'Grades A*–E and U',
    scaleSummaryAr: 'درجات A* حتى E وU',
    bands: [
      { minScore: 90, maxScore: 100, symbol: 'A*', labelEn: 'Outstanding', labelAr: 'متفوق', points: 6, passing: true },
      { minScore: 80, maxScore: 89.99, symbol: 'A', labelEn: 'Excellent', labelAr: 'ممتاز', points: 5, passing: true },
      { minScore: 70, maxScore: 79.99, symbol: 'B', labelEn: 'Very Good', labelAr: 'جيد جداً', points: 4, passing: true },
      { minScore: 60, maxScore: 69.99, symbol: 'C', labelEn: 'Good', labelAr: 'جيد', points: 3, passing: true },
      { minScore: 50, maxScore: 59.99, symbol: 'D', labelEn: 'Satisfactory', labelAr: 'مقبول', points: 2, passing: true },
      { minScore: 40, maxScore: 49.99, symbol: 'E', labelEn: 'Pass', labelAr: 'اجتياز أساسي', points: 1, passing: true },
      { minScore: 0, maxScore: 39.99, symbol: 'U', labelEn: 'Ungraded', labelAr: 'غير مصنف', points: 0, passing: false },
    ],
  },
  {
    code: 'us_gpa',
    nameEn: 'US High School GPA / AP',
    nameAr: 'النظام الأمريكي (GPA 4.0 / AP)',
    regionEn: 'US / American Curriculum',
    regionAr: 'المنهج الأمريكي',
    maxPoints: 4,
    scaleSummaryEn: '4.0 GPA scale (A+ to F)',
    scaleSummaryAr: 'معدل 4.0 (من A+ حتى F)',
    bands: [
      { minScore: 97, maxScore: 100, symbol: 'A+', labelEn: 'Superior', labelAr: 'ممتاز مرتفع', points: 4.0, passing: true },
      { minScore: 93, maxScore: 96.99, symbol: 'A', labelEn: 'Excellent', labelAr: 'ممتاز', points: 4.0, passing: true },
      { minScore: 90, maxScore: 92.99, symbol: 'A-', labelEn: 'Very Strong', labelAr: 'ممتاز منخفض', points: 3.7, passing: true },
      { minScore: 87, maxScore: 89.99, symbol: 'B+', labelEn: 'Above Average', labelAr: 'جيد جداً مرتفع', points: 3.3, passing: true },
      { minScore: 83, maxScore: 86.99, symbol: 'B', labelEn: 'Good', labelAr: 'جيد جداً', points: 3.0, passing: true },
      { minScore: 80, maxScore: 82.99, symbol: 'B-', labelEn: 'Solid', labelAr: 'جيد مرتفع', points: 2.7, passing: true },
      { minScore: 73, maxScore: 79.99, symbol: 'C', labelEn: 'Satisfactory', labelAr: 'جيد', points: 2.0, passing: true },
      { minScore: 60, maxScore: 72.99, symbol: 'D', labelEn: 'Passing', labelAr: 'مقبول', points: 1.0, passing: true },
      { minScore: 0, maxScore: 59.99, symbol: 'F', labelEn: 'Failing', labelAr: 'راسب', points: 0.0, passing: false },
    ],
  },
];

export function getCurriculumTemplate(code: CurriculumFrameworkCode): CurriculumTemplate {
  return CURRICULUM_TEMPLATES.find((item) => item.code === code) || CURRICULUM_TEMPLATES[0];
}

export function convertScoreToCurriculumGrade(score: number, code: CurriculumFrameworkCode): CurriculumBand {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const template = getCurriculumTemplate(code);
  const matched = template.bands.find((band) => clamped >= band.minScore && clamped <= band.maxScore);
  return matched || template.bands[template.bands.length - 1];
}

// =============================================================================
// 1. Live Transport ETA & Trip State Machine
// =============================================================================

export type TripStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';
export type TripDirection = 'pickup' | 'dropoff';
export type BoardingStatus = 'pending' | 'boarded' | 'dropped' | 'absent_no_show';

export interface RouteStopCoord {
  id: string;
  sequence: number;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  scheduledTime: string;
}

export interface StopEtaResult {
  stopId: string;
  sequence: number;
  status: 'passed' | 'next' | 'upcoming';
  distanceKm: number;
  etaMinutes: number;
}

const VALID_TRIP_TRANSITIONS: Record<TripStatus, TripStatus[]> = {
  scheduled: ['active', 'cancelled'],
  active: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function canTransitionTripStatus(from: TripStatus, to: TripStatus): boolean {
  return VALID_TRIP_TRANSITIONS[from].includes(to);
}

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function calculateStopEtas(params: {
  stops: readonly RouteStopCoord[];
  currentStopSeq: number;
  currentLat: number;
  currentLng: number;
  speedKph?: number;
}): StopEtaResult[] {
  const ordered = [...params.stops].sort((a, b) => a.sequence - b.sequence);
  const safeSpeed = Math.max(10, Math.min(90, Number.isFinite(params.speedKph) && (params.speedKph || 0) > 0 ? (params.speedKph as number) : 28));
  let cumulativeKm = 0;
  let anchorLat = params.currentLat;
  let anchorLng = params.currentLng;

  return ordered.map((stop) => {
    if (stop.sequence <= params.currentStopSeq) {
      return { stopId: stop.id, sequence: stop.sequence, status: 'passed' as const, distanceKm: 0, etaMinutes: 0 };
    }
    const legKm = haversineDistanceKm(anchorLat, anchorLng, stop.lat, stop.lng);
    cumulativeKm = Math.round((cumulativeKm + legKm) * 100) / 100;
    anchorLat = stop.lat;
    anchorLng = stop.lng;
    const isNext = stop.sequence === params.currentStopSeq + 1;
    const dwellBuffer = Math.max(0, stop.sequence - params.currentStopSeq - 1) * 2;
    const etaMinutes = Math.max(1, Math.round((cumulativeKm / safeSpeed) * 60 + dwellBuffer));
    return {
      stopId: stop.id,
      sequence: stop.sequence,
      status: isNext ? ('next' as const) : ('upcoming' as const),
      distanceKm: cumulativeKm,
      etaMinutes,
    };
  });
}

export function computeTripProgressPct(totalStops: number, currentStopSeq: number, status: TripStatus): number {
  if (status === 'completed') return 100;
  if (status === 'scheduled' || status === 'cancelled' || totalStops <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((currentStopSeq / totalStops) * 100)));
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface TripPingRecord {
  id: string;
  tripId: string;
  routeCode: string;
  lat: number;
  lng: number;
  speedKph: number;
  heading: number;
  stopSeq?: number | null;
  recordedAt: string;
}

export type DriverEventType =
  | 'trip_started'
  | 'trip_completed'
  | 'trip_cancelled'
  | 'stop_arrived'
  | 'gps_ping'
  | 'delay_alert'
  | 'student_boarded'
  | 'student_dropped'
  | 'student_no_show';

export interface DriverStatusEvent {
  id: string;
  tripId: string;
  routeCode: string;
  driverNameEn: string;
  driverNameAr: string;
  eventType: DriverEventType;
  messageEn: string;
  messageAr: string;
  lat?: number;
  lng?: number;
  speedKph?: number;
  createdAt: string;
}

export function calculateBearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  if (Math.abs(lat1 - lat2) < 1e-7 && Math.abs(lng1 - lng2) < 1e-7) return 0;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return Math.round(((toDeg(Math.atan2(y, x)) + 360) % 360) * 10) / 10;
}

export function lerpCoord(from: GeoPoint, to: GeoPoint, t: number): GeoPoint {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    lat: from.lat + (to.lat - from.lat) * clamped,
    lng: from.lng + (to.lng - from.lng) * clamped,
  };
}

export function lerpAngleDeg(fromDeg: number, toDeg: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const diff = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
  return (((fromDeg + diff * clamped) % 360) + 360) % 360;
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function advanceTowardPoint(params: {
  from: GeoPoint;
  to: GeoPoint;
  stepFraction: number;
}): { point: GeoPoint; heading: number; arrived: boolean; remainingKm: number } {
  const dist = haversineDistanceKm(params.from.lat, params.from.lng, params.to.lat, params.to.lng);
  const heading = calculateBearingDeg(params.from.lat, params.from.lng, params.to.lat, params.to.lng);
  const frac = Math.max(0.05, Math.min(1, params.stepFraction));
  if (dist < 0.08 || frac >= 0.99) {
    return { point: { lat: params.to.lat, lng: params.to.lng }, heading, arrived: true, remainingKm: 0 };
  }
  const point = lerpCoord(params.from, params.to, frac);
  const remainingKm = haversineDistanceKm(point.lat, point.lng, params.to.lat, params.to.lng);
  return { point, heading, arrived: remainingKm < 0.08, remainingKm };
}

export interface ProjectedGeoBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  project: (point: GeoPoint) => { x: number; y: number };
}

export function createGeoProjector(
  points: readonly GeoPoint[],
  width: number,
  height: number,
  padding = 48
): ProjectedGeoBounds {
  const fallback: GeoPoint[] = points.length > 0 ? [...points] : [{ lat: 24.7136, lng: 46.6753 }];
  let minLat = Math.min(...fallback.map((p) => p.lat));
  let maxLat = Math.max(...fallback.map((p) => p.lat));
  let minLng = Math.min(...fallback.map((p) => p.lng));
  let maxLng = Math.max(...fallback.map((p) => p.lng));

  // Ensure minimum geographic span so single-stop or tight routes stay centered cleanly
  if (maxLat - minLat < 0.015) {
    minLat -= 0.0075;
    maxLat += 0.0075;
  }
  if (maxLng - minLng < 0.015) {
    minLng -= 0.0075;
    maxLng += 0.0075;
  }

  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const lngScale = Math.cos(midLatRad);
  const spanX = Math.max(1e-6, (maxLng - minLng) * lngScale);
  const spanY = Math.max(1e-6, maxLat - minLat);

  const innerW = Math.max(1, width - padding * 2);
  const innerH = Math.max(1, height - padding * 2);
  const scale = Math.min(innerW / spanX, innerH / spanY);

  const offsetX = padding + (innerW - spanX * scale) / 2;
  const offsetY = padding + (innerH - spanY * scale) / 2;

  return {
    minLat,
    maxLat,
    minLng,
    maxLng,
    project: (pt: GeoPoint) => ({
      x: offsetX + (pt.lng - minLng) * lngScale * scale,
      y: offsetY + (maxLat - pt.lat) * scale,
    }),
  };
}

export function formatProjectedArrivalClock(baseClockHHMM: string, etaMinutes: number): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(baseClockHHMM.trim());
  const baseMinutes = match ? Number(match[1]) * 60 + Number(match[2]) : 6 * 60 + 27;
  const total = ((baseMinutes + Math.max(0, Math.round(etaMinutes))) % 1440 + 1440) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function computeScheduleVarianceMinutes(scheduledHHMM: string, projectedHHMM: string): number {
  const toMin = (hhmm: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  };
  return toMin(projectedHHMM) - toMin(scheduledHHMM);
}

export function bulkUpdateStopBoarding<
  T extends { studentId: string; stopSeq: number; status: BoardingStatus; updatedAt: string | null }
>(
  boarding: readonly T[],
  stopSeq: number,
  nextStatus: BoardingStatus,
  nowIso: string,
  options?: { onlyPending?: boolean }
): { updated: T[]; changedStudents: T[] } {
  const onlyPending = options?.onlyPending ?? false;
  const changedStudents: T[] = [];
  const updated = boarding.map((item) => {
    if (item.stopSeq !== stopSeq) return item;
    if (onlyPending && item.status !== 'pending') return item;
    if (item.status === nextStatus) return item;
    const nextItem = { ...item, status: nextStatus, updatedAt: nowIso };
    changedStudents.push(nextItem);
    return nextItem;
  });
  return { updated, changedStudents };
}


// =============================================================================
// 2. Teacher Substitution / Cover Ranking Engine
// =============================================================================

export type AbsenceReason = 'sick_leave' | 'emergency' | 'official_duty' | 'training';

export interface DailyAbsenceRecord {
  id: string;
  branchId: string;
  serviceDate: string;
  dayOfWeek: string;
  teacherId: string;
  teacherNameEn: string;
  teacherNameAr: string;
  reason: AbsenceReason;
  notes?: string | null;
  reportedAt: string;
}

export interface TeacherTimetableSlot {
  id: string;
  teacherId: string;
  branchId: string;
  dayOfWeek: string;
  period: number;
  startTime: string;
  endTime: string;
  sectionLabel: string;
  roomLabel: string;
  subjectEn: string;
  subjectAr: string;
}

export interface SubstituteCandidateInput {
  teacherId: string;
  nameEn: string;
  nameAr: string;
  branchId: string;
  subjects: string[];
  busyPeriods: Array<{ dayOfWeek: string; period: number }>;
  dailyPeriodLoad: number;
  weeklyCoverCount: number;
}

export interface RankedSubstituteCandidate {
  teacherId: string;
  nameEn: string;
  nameAr: string;
  score: number;
  subjectMatch: boolean;
  sameBranch: boolean;
  dailyPeriodLoad: number;
  weeklyCoverCount: number;
  reasonEn: string;
  reasonAr: string;
}

export interface ExcludedCandidateReason {
  teacherId: string;
  nameEn: string;
  nameAr: string;
  reason: 'absent_today' | 'teaching_conflict' | 'already_covering';
}

export function rankSubstituteCandidates(params: {
  candidates: readonly SubstituteCandidateInput[];
  absentTeacherId: string;
  branchId: string;
  subject: string;
  dayOfWeek: string;
  period: number;
  excludedTeacherIds?: ReadonlySet<string> | readonly string[];
}): RankedSubstituteCandidate[] {
  const targetSubject = params.subject.trim().toLowerCase();
  const excludedSet =
    params.excludedTeacherIds instanceof Set
      ? params.excludedTeacherIds
      : new Set(params.excludedTeacherIds ?? []);
  return params.candidates
    .filter((c) => {
      if (c.teacherId === params.absentTeacherId) return false;
      if (excludedSet.has(c.teacherId)) return false;
      const conflict = c.busyPeriods.some((b) => b.dayOfWeek === params.dayOfWeek && b.period === params.period);
      return !conflict;
    })
    .map((c) => {
      const subjectMatch = c.subjects.some((s) => s.trim().toLowerCase() === targetSubject);
      const sameBranch = c.branchId === params.branchId;
      const loadScore = Math.max(0, 6 - c.dailyPeriodLoad) * 5;
      const fairnessPenalty = c.weeklyCoverCount * 8;
      const score = (subjectMatch ? 40 : 0) + (sameBranch ? 20 : 0) + loadScore - fairnessPenalty;
      const reasonsEn = [
        subjectMatch ? 'Subject specialist' : 'General cover',
        sameBranch ? 'Same branch' : 'Cross-branch',
        `${c.dailyPeriodLoad} ${c.dailyPeriodLoad === 1 ? 'period' : 'periods'} today`,
        `${c.weeklyCoverCount} ${c.weeklyCoverCount === 1 ? 'cover' : 'covers'}/wk`,
      ];
      const reasonsAr = [
        subjectMatch ? 'متخصص في المادة' : 'تغطية عامة',
        sameBranch ? 'نفس الفرع' : 'فرع آخر',
        `${c.dailyPeriodLoad} حصص اليوم`,
        `${c.weeklyCoverCount} تغطيات/أسبوع`,
      ];
      return {
        teacherId: c.teacherId,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        score,
        subjectMatch,
        sameBranch,
        dailyPeriodLoad: c.dailyPeriodLoad,
        weeklyCoverCount: c.weeklyCoverCount,
        reasonEn: reasonsEn.join(' · '),
        reasonAr: reasonsAr.join(' · '),
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.weeklyCoverCount - b.weeklyCoverCount ||
        a.dailyPeriodLoad - b.dailyPeriodLoad
    );
}

export function getExcludedSubstituteCandidates(params: {
  candidates: readonly SubstituteCandidateInput[];
  slot: Pick<ExpansionCoverSlot, 'id' | 'absentTeacherId' | 'serviceDate' | 'dayOfWeek' | 'period'>;
  coverSlots: readonly ExpansionCoverSlot[];
  absentTeacherIds: ReadonlySet<string> | readonly string[];
}): ExcludedCandidateReason[] {
  const absentSet =
    params.absentTeacherIds instanceof Set
      ? params.absentTeacherIds
      : new Set(params.absentTeacherIds);
  const coveringIds = new Set(
    params.coverSlots
      .filter(
        (s) =>
          s.id !== params.slot.id &&
          s.serviceDate === params.slot.serviceDate &&
          s.period === params.slot.period &&
          s.status !== 'open' &&
          Boolean(s.substituteTeacherId)
      )
      .map((s) => s.substituteTeacherId as string)
  );
  const excluded: ExcludedCandidateReason[] = [];
  for (const c of params.candidates) {
    if (c.teacherId === params.slot.absentTeacherId || absentSet.has(c.teacherId)) {
      excluded.push({ teacherId: c.teacherId, nameEn: c.nameEn, nameAr: c.nameAr, reason: 'absent_today' });
    } else if (coveringIds.has(c.teacherId)) {
      excluded.push({ teacherId: c.teacherId, nameEn: c.nameEn, nameAr: c.nameAr, reason: 'already_covering' });
    } else if (c.busyPeriods.some((b) => b.dayOfWeek === params.slot.dayOfWeek && b.period === params.slot.period)) {
      excluded.push({ teacherId: c.teacherId, nameEn: c.nameEn, nameAr: c.nameAr, reason: 'teaching_conflict' });
    }
  }
  return excluded;
}

export function generateCoverSlotsFromAbsence(params: {
  absence: DailyAbsenceRecord;
  schedules: readonly TeacherTimetableSlot[];
  existingSlots: readonly ExpansionCoverSlot[];
}): ExpansionCoverSlot[] {
  const { absence, schedules, existingSlots } = params;
  const matching = schedules
    .filter((s) => s.teacherId === absence.teacherId && s.dayOfWeek === absence.dayOfWeek)
    .sort((a, b) => a.period - b.period);

  const created: ExpansionCoverSlot[] = [];
  for (const lesson of matching) {
    const exists = existingSlots.some(
      (s) =>
        s.branchId === absence.branchId &&
        s.serviceDate === absence.serviceDate &&
        s.period === lesson.period &&
        s.absentTeacherId === absence.teacherId
    );
    if (exists) continue;
    created.push({
      id: `cov-${absence.serviceDate}-${absence.teacherId}-p${lesson.period}`,
      absenceId: absence.id,
      branchId: absence.branchId,
      serviceDate: absence.serviceDate,
      dayOfWeek: absence.dayOfWeek,
      period: lesson.period,
      startTime: lesson.startTime,
      endTime: lesson.endTime,
      sectionLabel: lesson.sectionLabel,
      roomLabel: lesson.roomLabel,
      subjectEn: lesson.subjectEn,
      subjectAr: lesson.subjectAr,
      absentTeacherId: absence.teacherId,
      absentTeacherEn: absence.teacherNameEn,
      absentTeacherAr: absence.teacherNameAr,
      substituteTeacherId: null,
      substituteTeacherEn: null,
      substituteTeacherAr: null,
      status: 'open',
      assignmentMode: undefined,
      matchScore: null,
      subjectMatch: false,
      notifiedAt: null,
    });
  }
  return created;
}

export interface AutoAssignProposal {
  slotId: string;
  teacherId: string;
  teacherNameEn: string;
  teacherNameAr: string;
  score: number;
  subjectMatch: boolean;
  sameBranch: boolean;
}

export interface AutoAssignResult {
  assignments: AutoAssignProposal[];
  unassignedSlotIds: string[];
  summary: {
    totalEvaluated: number;
    assignedCount: number;
    unassignedCount: number;
    specialistMatches: number;
  };
}

export function autoAssignDailyCovers(params: {
  coverSlots: readonly ExpansionCoverSlot[];
  teachers: readonly SubstituteCandidateInput[];
  absentTeacherIds: ReadonlySet<string> | readonly string[];
  serviceDate: string;
  sameBranchOnly?: boolean;
}): AutoAssignResult {
  const absentSet =
    params.absentTeacherIds instanceof Set
      ? new Set(params.absentTeacherIds)
      : new Set(params.absentTeacherIds);

  // Also treat any teacher listed as absent on a slot for this serviceDate as unavailable.
  for (const slot of params.coverSlots) {
    if (slot.serviceDate === params.serviceDate) {
      absentSet.add(slot.absentTeacherId);
    }
  }

  // Track running cover counts for fair distribution across multiple open slots.
  const runningWeeklyCovers = new Map<string, number>();
  const runningDailyCovers = new Map<string, number>();
  const bookedByPeriod = new Map<number, Set<string>>();

  for (const t of params.teachers) {
    runningWeeklyCovers.set(t.teacherId, t.weeklyCoverCount);
    runningDailyCovers.set(t.teacherId, t.dailyPeriodLoad);
  }

  for (const slot of params.coverSlots) {
    if (slot.serviceDate === params.serviceDate && slot.status !== 'open' && slot.substituteTeacherId) {
      if (!bookedByPeriod.has(slot.period)) bookedByPeriod.set(slot.period, new Set());
      bookedByPeriod.get(slot.period)!.add(slot.substituteTeacherId);
    }
  }

  const openSlots = params.coverSlots
    .filter((s) => s.serviceDate === params.serviceDate && s.status === 'open')
    .sort((a, b) => a.period - b.period || a.sectionLabel.localeCompare(b.sectionLabel));

  const assignments: AutoAssignProposal[] = [];
  const unassignedSlotIds: string[] = [];
  let specialistMatches = 0;

  for (const slot of openSlots) {
    const busySubstitutes = bookedByPeriod.get(slot.period) ?? new Set<string>();
    const excluded = new Set<string>([...absentSet, ...busySubstitutes]);
    const dynamicCandidates: SubstituteCandidateInput[] = params.teachers
      .filter((t) => !params.sameBranchOnly || t.branchId === slot.branchId)
      .map((t) => ({
        ...t,
        dailyPeriodLoad: runningDailyCovers.get(t.teacherId) ?? t.dailyPeriodLoad,
        weeklyCoverCount: runningWeeklyCovers.get(t.teacherId) ?? t.weeklyCoverCount,
      }));

    const ranked = rankSubstituteCandidates({
      candidates: dynamicCandidates,
      absentTeacherId: slot.absentTeacherId,
      branchId: slot.branchId,
      subject: slot.subjectEn,
      dayOfWeek: slot.dayOfWeek,
      period: slot.period,
      excludedTeacherIds: excluded,
    });

    const best = ranked[0];
    if (!best) {
      unassignedSlotIds.push(slot.id);
      continue;
    }

    assignments.push({
      slotId: slot.id,
      teacherId: best.teacherId,
      teacherNameEn: best.nameEn,
      teacherNameAr: best.nameAr,
      score: best.score,
      subjectMatch: best.subjectMatch,
      sameBranch: best.sameBranch,
    });
    if (best.subjectMatch) specialistMatches += 1;

    if (!bookedByPeriod.has(slot.period)) bookedByPeriod.set(slot.period, new Set());
    bookedByPeriod.get(slot.period)!.add(best.teacherId);
    runningWeeklyCovers.set(best.teacherId, (runningWeeklyCovers.get(best.teacherId) ?? 0) + 1);
    runningDailyCovers.set(best.teacherId, (runningDailyCovers.get(best.teacherId) ?? 0) + 1);
  }

  return {
    assignments,
    unassignedSlotIds,
    summary: {
      totalEvaluated: openSlots.length,
      assignedCount: assignments.length,
      unassignedCount: unassignedSlotIds.length,
      specialistMatches,
    },
  };
}

export interface DailyCoverTeacherWorkload {
  teacherId: string;
  nameEn: string;
  nameAr: string;
  branchId: string;
  subjects: string[];
  dailyPeriodLoad: number;
  assignedCoversToday: number;
  weeklyCoverCount: number;
  isAbsent: boolean;
  periodStates: Array<{
    period: number;
    state: 'free' | 'teaching' | 'covering' | 'absent';
    label?: string;
  }>;
}

export interface DailyCoverBoardSummary {
  totalAbsences: number;
  totalSlots: number;
  openCount: number;
  assignedCount: number;
  completedCount: number;
  coveragePct: number;
  specialistMatchPct: number;
  doubleBookConflicts: number;
  workloads: DailyCoverTeacherWorkload[];
}

export function summarizeDailyCoverBoard(params: {
  coverSlots: readonly ExpansionCoverSlot[];
  teachers: readonly SubstituteCandidateInput[];
  dailyAbsences: readonly DailyAbsenceRecord[];
  serviceDate: string;
  dayOfWeek: string;
  periods?: readonly number[];
}): DailyCoverBoardSummary {
  const periods = params.periods ?? [1, 2, 3, 4, 5, 6];
  const daySlots = params.coverSlots.filter((s) => s.serviceDate === params.serviceDate);
  const dayAbsences = params.dailyAbsences.filter((a) => a.serviceDate === params.serviceDate);
  const absentTeacherIds = new Set<string>([
    ...dayAbsences.map((a) => a.teacherId),
    ...daySlots.map((s) => s.absentTeacherId),
  ]);

  const totalSlots = daySlots.length;
  const openCount = daySlots.filter((s) => s.status === 'open').length;
  const assignedCount = daySlots.filter((s) => s.status === 'assigned').length;
  const completedCount = daySlots.filter((s) => s.status === 'completed').length;
  const coveredSlots = daySlots.filter((s) => s.status === 'assigned' || s.status === 'completed');
  const coveragePct = totalSlots === 0 ? 100 : Math.round((coveredSlots.length / totalSlots) * 100);
  const specialistCount = coveredSlots.filter((s) => Boolean(s.subjectMatch)).length;
  const specialistMatchPct =
    coveredSlots.length === 0 ? 0 : Math.round((specialistCount / coveredSlots.length) * 100);

  // Detect any accidental double-booking across the same period on serviceDate.
  const periodTeacherCount = new Map<string, number>();
  for (const s of coveredSlots) {
    if (!s.substituteTeacherId) continue;
    const key = `${s.period}:${s.substituteTeacherId}`;
    periodTeacherCount.set(key, (periodTeacherCount.get(key) ?? 0) + 1);
  }
  const doubleBookConflicts = [...periodTeacherCount.values()].filter((count) => count > 1).length;

  const workloads: DailyCoverTeacherWorkload[] = params.teachers.map((t) => {
    const isAbsent = absentTeacherIds.has(t.teacherId);
    const assignedCoversToday = coveredSlots.filter((s) => s.substituteTeacherId === t.teacherId).length;
    const periodStates = periods.map((p) => {
      if (isAbsent) return { period: p, state: 'absent' as const };
      const cover = coveredSlots.find((s) => s.substituteTeacherId === t.teacherId && s.period === p);
      if (cover) return { period: p, state: 'covering' as const, label: cover.sectionLabel };
      const teaching = t.busyPeriods.some((b) => b.dayOfWeek === params.dayOfWeek && b.period === p);
      if (teaching) return { period: p, state: 'teaching' as const };
      return { period: p, state: 'free' as const };
    });
    return {
      teacherId: t.teacherId,
      nameEn: t.nameEn,
      nameAr: t.nameAr,
      branchId: t.branchId,
      subjects: t.subjects,
      dailyPeriodLoad: t.dailyPeriodLoad,
      assignedCoversToday,
      weeklyCoverCount: t.weeklyCoverCount,
      isAbsent,
      periodStates,
    };
  });

  return {
    totalAbsences: dayAbsences.length,
    totalSlots,
    openCount,
    assignedCount,
    completedCount,
    coveragePct,
    specialistMatchPct,
    doubleBookConflicts,
    workloads,
  };
}

export function escapeSafeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildCoverSheetCsv(slots: readonly ExpansionCoverSlot[], language: 'ar' | 'en'): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['التاريخ', 'اليوم', 'الحصة', 'الوقت', 'الشعبة', 'القاعة', 'المادة', 'المعلم الغائب', 'المعلم البديل', 'طريقة التعيين', 'الحالة']
    : ['Date', 'Day', 'Period', 'Time', 'Section', 'Room', 'Subject', 'Absent Teacher', 'Substitute Teacher', 'Mode', 'Status'];
  const rows = [...slots]
    .sort((a, b) => a.serviceDate.localeCompare(b.serviceDate) || a.period - b.period)
    .map((s) =>
      [
        s.serviceDate,
        s.dayOfWeek,
        `P${s.period}`,
        s.endTime ? `${s.startTime}-${s.endTime}` : s.startTime,
        s.sectionLabel,
        s.roomLabel ?? '',
        isAr ? s.subjectAr : s.subjectEn,
        isAr ? s.absentTeacherAr : s.absentTeacherEn,
        s.substituteTeacherId ? (isAr ? s.substituteTeacherAr : s.substituteTeacherEn) : '',
        s.assignmentMode ?? '',
        s.status,
      ]
        .map(escapeSafeCsvCell)
        .join(',')
    );
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

export function buildTripLogsCsv(
  trips: readonly ExpansionTrip[],
  events: readonly DriverStatusEvent[],
  language: 'ar' | 'en'
): string {
  const isAr = language === 'ar';
  const tripMap = new Map(trips.map((t) => [t.id, t]));
  const headers = isAr
    ? ['الوقت', 'الرمز', 'المسار', 'المركبة', 'السائق', 'نوع الحدث', 'التفاصيل', 'السرعة (كم/س)', 'خط العرض', 'خط الطول', 'حالة الرحلة']
    : ['Timestamp', 'Route Code', 'Route Name', 'Vehicle Plate', 'Driver', 'Event Type', 'Details', 'Speed (km/h)', 'Latitude', 'Longitude', 'Trip Status'];
  const rows = [...events]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((ev) => {
      const trip = tripMap.get(ev.tripId);
      return [
        ev.createdAt,
        ev.routeCode,
        trip ? (isAr ? trip.routeNameAr : trip.routeNameEn) : ev.routeCode,
        trip?.vehiclePlate ?? '',
        isAr ? ev.driverNameAr : ev.driverNameEn,
        ev.eventType,
        isAr ? ev.messageAr : ev.messageEn,
        ev.speedKph ?? '',
        ev.lat !== undefined ? ev.lat.toFixed(6) : '',
        ev.lng !== undefined ? ev.lng.toFixed(6) : '',
        trip?.status ?? '',
      ]
        .map(escapeSafeCsvCell)
        .join(',');
    });
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

export function buildGpsPingsCsv(
  pings: readonly TripPingRecord[],
  trips: readonly ExpansionTrip[],
  language: 'ar' | 'en'
): string {
  const isAr = language === 'ar';
  const tripMap = new Map(trips.map((t) => [t.id, t]));
  const headers = isAr
    ? ['الوقت', 'الرمز', 'المركبة', 'السائق', 'تاريخ الخدمة', 'خط العرض', 'خط الطول', 'السرعة (كم/س)', 'الاتجاه (درجة)', 'المحطة']
    : ['Recorded At', 'Route Code', 'Vehicle Plate', 'Driver', 'Service Date', 'Latitude', 'Longitude', 'Speed (km/h)', 'Heading (deg)', 'Stop Seq'];
  const rows = [...pings]
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .map((p) => {
      const trip = tripMap.get(p.tripId);
      return [
        p.recordedAt,
        p.routeCode,
        trip?.vehiclePlate ?? '',
        trip ? (isAr ? trip.driverNameAr : trip.driverNameEn) : '',
        trip?.serviceDate ?? '',
        p.lat.toFixed(6),
        p.lng.toFixed(6),
        p.speedKph,
        p.heading,
        p.stopSeq ?? '',
      ]
        .map(escapeSafeCsvCell)
        .join(',');
    });
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}


// =============================================================================
// 3. Announcement Read Receipts Aggregator
// =============================================================================

export interface AnnouncementReceiptRecord {
  announcementId: string;
  userId: string;
  readAt: string;
  acknowledgedAt?: string | null;
  channel: 'portal' | 'whatsapp_sandbox' | 'whatsapp_live';
}

export interface AnnouncementReachSummary {
  totalRecipients: number;
  readCount: number;
  unreadCount: number;
  acknowledgedCount: number;
  reachPct: number;
}

export function summarizeAnnouncementReceipts(
  targetUserIds: readonly string[],
  receipts: readonly AnnouncementReceiptRecord[],
  announcementId: string
): AnnouncementReachSummary {
  const uniqueTargets = new Set(targetUserIds);
  const totalRecipients = uniqueTargets.size;
  const readByUser = new Map<string, AnnouncementReceiptRecord>();
  for (const receipt of receipts) {
    if (receipt.announcementId !== announcementId) continue;
    if (totalRecipients > 0 && !uniqueTargets.has(receipt.userId)) continue;
    const prev = readByUser.get(receipt.userId);
    if (!prev || (!prev.acknowledgedAt && receipt.acknowledgedAt)) {
      readByUser.set(receipt.userId, receipt);
    }
  }
  const readCount = readByUser.size;
  const acknowledgedCount = [...readByUser.values()].filter((r) => Boolean(r.acknowledgedAt)).length;
  const unreadCount = Math.max(0, totalRecipients - readCount);
  const reachPct = totalRecipients === 0 ? 0 : Math.round((readCount / totalRecipients) * 100);
  return { totalRecipients, readCount, unreadCount, acknowledgedCount, reachPct };
}

export interface AnnouncementChannelBreakdown {
  portalCount: number;
  whatsappCount: number;
  unreadCount: number;
  byRole: Array<{
    role: 'parent' | 'student' | 'teacher';
    total: number;
    read: number;
    acknowledged: number;
    reachPct: number;
  }>;
  avgReadMinutes: number | null;
}

export function computeAnnouncementChannelBreakdown(
  announcement: ExpansionAnnouncementReach
): AnnouncementChannelBreakdown {
  const uniqueTargets = new Map<string, ExpansionAnnouncementReach['targetRecipients'][number]>();
  for (const recipient of announcement.targetRecipients) {
    uniqueTargets.set(recipient.userId, recipient);
  }
  const latestByUser = new Map<string, AnnouncementReceiptRecord>();
  for (const receipt of announcement.receipts) {
    if (receipt.announcementId !== announcement.id) continue;
    if (!uniqueTargets.has(receipt.userId)) continue;
    const prev = latestByUser.get(receipt.userId);
    if (!prev || (!prev.acknowledgedAt && receipt.acknowledgedAt)) {
      latestByUser.set(receipt.userId, receipt);
    }
  }

  let portalCount = 0;
  let whatsappCount = 0;
  const readDurationsMin: number[] = [];
  const publishedMs = Date.parse(announcement.publishedAt);

  for (const receipt of latestByUser.values()) {
    if (receipt.channel === 'portal') portalCount += 1;
    else whatsappCount += 1;
    const readMs = Date.parse(receipt.readAt);
    if (Number.isFinite(publishedMs) && Number.isFinite(readMs) && readMs >= publishedMs) {
      readDurationsMin.push((readMs - publishedMs) / 60000);
    }
  }

  const roles: Array<'parent' | 'student' | 'teacher'> = ['parent', 'student', 'teacher'];
  const byRole = roles
    .map((role) => {
      const members = [...uniqueTargets.values()].filter((r) => r.role === role);
      const read = members.filter((m) => latestByUser.has(m.userId)).length;
      const acknowledged = members.filter((m) => Boolean(latestByUser.get(m.userId)?.acknowledgedAt)).length;
      return {
        role,
        total: members.length,
        read,
        acknowledged,
        reachPct: members.length === 0 ? 0 : Math.round((read / members.length) * 100),
      };
    })
    .filter((entry) => entry.total > 0);

  const avgReadMinutes =
    readDurationsMin.length === 0
      ? null
      : Math.round(readDurationsMin.reduce((s, v) => s + v, 0) / readDurationsMin.length);

  return {
    portalCount,
    whatsappCount,
    unreadCount: Math.max(0, uniqueTargets.size - latestByUser.size),
    byRole,
    avgReadMinutes,
  };
}

export interface AggregateReceiptsSummary {
  announcementCount: number;
  totalTargets: number;
  totalRead: number;
  totalUnread: number;
  totalAcknowledged: number;
  overallReachPct: number;
  totalRemindersSent: number;
}

export function computeAggregateReceiptsSummary(
  announcements: readonly ExpansionAnnouncementReach[]
): AggregateReceiptsSummary {
  let totalTargets = 0;
  let totalRead = 0;
  let totalUnread = 0;
  let totalAcknowledged = 0;
  let totalRemindersSent = 0;

  for (const ann of announcements) {
    const s = summarizeAnnouncementReceipts(
      ann.targetRecipients.map((r) => r.userId),
      ann.receipts,
      ann.id
    );
    totalTargets += s.totalRecipients;
    totalRead += s.readCount;
    totalUnread += s.unreadCount;
    totalAcknowledged += s.acknowledgedCount;
    totalRemindersSent += ann.remindersSentCount ?? 0;
  }

  return {
    announcementCount: announcements.length,
    totalTargets,
    totalRead,
    totalUnread,
    totalAcknowledged,
    overallReachPct: totalTargets === 0 ? 0 : Math.round((totalRead / totalTargets) * 100),
    totalRemindersSent,
  };
}

export function buildReadReceiptsCsv(
  announcements: readonly ExpansionAnnouncementReach[],
  language: 'ar' | 'en'
): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['الإعلان', 'الجمهور', 'المستلم', 'الدور', 'الحالة', 'القناة', 'وقت القراءة', 'وقت الإقرار']
    : ['Announcement', 'Audience', 'Recipient', 'Role', 'Status', 'Channel', 'Read At', 'Acknowledged At'];

  const rows: string[] = [];
  for (const ann of announcements) {
    for (const recipient of ann.targetRecipients) {
      const receipt = ann.receipts.find(
        (r) => r.announcementId === ann.id && r.userId === recipient.userId
      );
      const status = receipt
        ? receipt.acknowledgedAt
          ? isAr ? 'قرأ وأقرّ' : 'Acknowledged'
          : isAr ? 'تمت القراءة' : 'Read'
        : isAr ? 'لم يقرأ' : 'Unread';
      rows.push(
        [
          isAr ? ann.titleAr : ann.titleEn,
          ann.audience,
          isAr ? recipient.nameAr : recipient.nameEn,
          recipient.role,
          status,
          receipt?.channel ?? '',
          receipt?.readAt ?? '',
          receipt?.acknowledgedAt ?? '',
        ]
          .map(escapeSafeCsvCell)
          .join(',')
      );
    }
  }
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

// =============================================================================
// 4. Explainable Early Warning Risk Engine
// =============================================================================

export type RiskTier = 'low' | 'moderate' | 'high' | 'critical';

export { DEFAULT_EARLY_WARNING_WEIGHTS, type EarlyWarningWeights } from './early-warning-weights';

export interface StudentRiskMetricsInput {
  studentId: string;
  absenceRatePct: number;
  consecutiveAbsences: number;
  gradeDropPct: number;
  behaviorIncidents: number;
  missingTasks: number;
}

export interface StudentRiskFactor {
  code: 'absence_rate' | 'consecutive_absences' | 'grade_drop' | 'behavior' | 'missing_tasks';
  labelEn: string;
  labelAr: string;
  contribution: number;
  valueLabel: string;
}

export interface StudentRiskEvaluation {
  studentId: string;
  score: number;
  tier: RiskTier;
  factors: StudentRiskFactor[];
}

export function evaluateStudentRisk(
  metrics: StudentRiskMetricsInput,
  weights: EarlyWarningWeights = DEFAULT_EARLY_WARNING_WEIGHTS
): StudentRiskEvaluation {
  const factors: StudentRiskFactor[] = [];

  if (metrics.absenceRatePct >= weights.absenceThresholdPct) {
    const ratio = Math.min(1.5, metrics.absenceRatePct / Math.max(1, weights.absenceThresholdPct * 2));
    factors.push({
      code: 'absence_rate',
      labelEn: 'High absence rate',
      labelAr: 'ارتفاع نسبة الغياب',
      contribution: Math.min(weights.absenceWeight, Math.round(ratio * weights.absenceWeight)),
      valueLabel: `${metrics.absenceRatePct.toFixed(1)}%`,
    });
  }
  if (metrics.consecutiveAbsences >= 2) {
    const ratio = Math.min(1, metrics.consecutiveAbsences / 5);
    factors.push({
      code: 'consecutive_absences',
      labelEn: 'Consecutive absences',
      labelAr: 'غياب متواصل',
      contribution: Math.round(ratio * weights.consecutiveAbsenceWeight),
      valueLabel: `${metrics.consecutiveAbsences}d`,
    });
  }
  if (metrics.gradeDropPct >= weights.gradeDropThresholdPct) {
    const ratio = Math.min(1, metrics.gradeDropPct / Math.max(1, weights.gradeDropThresholdPct * 2));
    factors.push({
      code: 'grade_drop',
      labelEn: 'Grade decline',
      labelAr: 'تراجع في الدرجات',
      contribution: Math.round(ratio * weights.gradeDropWeight),
      valueLabel: `-${metrics.gradeDropPct.toFixed(1)}%`,
    });
  }
  if (metrics.behaviorIncidents > 0) {
    const ratio = Math.min(1, metrics.behaviorIncidents / 4);
    factors.push({
      code: 'behavior',
      labelEn: 'Behavior incidents',
      labelAr: 'ملاحظات سلوكية',
      contribution: Math.round(ratio * weights.behaviorIncidentWeight),
      valueLabel: `${metrics.behaviorIncidents}`,
    });
  }
  if (metrics.missingTasks > 0) {
    const ratio = Math.min(1, metrics.missingTasks / 5);
    factors.push({
      code: 'missing_tasks',
      labelEn: 'Missing tasks',
      labelAr: 'واجبات متأخرة',
      contribution: Math.round(ratio * weights.missingTaskWeight),
      valueLabel: `${metrics.missingTasks}`,
    });
  }

  const score = Math.min(100, factors.reduce((sum, f) => sum + f.contribution, 0));
  const tier: RiskTier =
    score >= 70 ? 'critical' : score >= 45 ? 'high' : score >= 20 ? 'moderate' : 'low';

  return { studentId: metrics.studentId, score, tier, factors: factors.sort((a, b) => b.contribution - a.contribution) };
}

export interface EarlyWarningCohortSummary {
  total: number;
  critical: number;
  high: number;
  moderate: number;
  low: number;
  avgScore: number;
  intervenedCount: number;
  unaddressedAtRisk: number;
}

export function computeEarlyWarningSummary(
  students: readonly ExpansionRiskStudent[],
  weights: EarlyWarningWeights = DEFAULT_EARLY_WARNING_WEIGHTS
): EarlyWarningCohortSummary {
  let critical = 0;
  let high = 0;
  let moderate = 0;
  let low = 0;
  let scoreSum = 0;
  let intervenedCount = 0;
  let unaddressedAtRisk = 0;

  for (const student of students) {
    const ev = evaluateStudentRisk(student, weights);
    scoreSum += ev.score;
    if (ev.tier === 'critical') critical += 1;
    else if (ev.tier === 'high') high += 1;
    else if (ev.tier === 'moderate') moderate += 1;
    else low += 1;

    const hasIntervention = Boolean(
      (student.interventionNote && student.interventionNote.trim().length > 0) ||
      (student.interventionHistory && student.interventionHistory.length > 0)
    );
    if (hasIntervention) intervenedCount += 1;
    if ((ev.tier === 'critical' || ev.tier === 'high') && !hasIntervention) {
      unaddressedAtRisk += 1;
    }
  }

  return {
    total: students.length,
    critical,
    high,
    moderate,
    low,
    avgScore: students.length === 0 ? 0 : Math.round(scoreSum / students.length),
    intervenedCount,
    unaddressedAtRisk,
  };
}

export function buildEarlyWarningCsv(
  students: readonly ExpansionRiskStudent[],
  weights: EarlyWarningWeights,
  frameworkCode: CurriculumFrameworkCode,
  language: 'ar' | 'en'
): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['الرقم الأكاديمي', 'الطالب', 'الصف', 'نقاط الخطورة', 'المستوى', 'نسبة الغياب %', 'غياب متواصل', 'تراجع الدرجات %', 'المتوسط المتوقع', 'التقدير', 'العوامل المؤثرة', 'آخر تدخل']
    : ['Student No', 'Student', 'Grade', 'Risk Score', 'Tier', 'Absence %', 'Consecutive Days', 'Grade Drop %', 'Est. Score %', 'Curriculum Symbol', 'Factors', 'Latest Intervention'];

  const rows = [...students]
    .map((s) => ({ student: s, ev: evaluateStudentRisk(s, weights) }))
    .sort((a, b) => b.ev.score - a.ev.score)
    .map(({ student: s, ev }) => {
      const estScore = Math.max(0, Math.min(100, Math.round(s.currentAvgScore ?? (92 - s.gradeDropPct))));
      const band = convertScoreToCurriculumGrade(estScore, frameworkCode);
      const factorsText = ev.factors
        .map((f) => `${isAr ? f.labelAr : f.labelEn} (${f.valueLabel})`)
        .join(' | ');
      const latestNote =
        s.interventionHistory && s.interventionHistory.length > 0
          ? s.interventionHistory[0].note
          : s.interventionNote ?? '';
      return [
        s.studentNo,
        isAr ? s.nameAr : s.nameEn,
        s.gradeLabel,
        ev.score,
        ev.tier,
        s.absenceRatePct.toFixed(1),
        s.consecutiveAbsences,
        s.gradeDropPct.toFixed(1),
        estScore,
        band.symbol,
        factorsText,
        latestNote,
      ]
        .map(escapeSafeCsvCell)
        .join(',');
    });
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

export function buildMessageLogsCsv(logs: readonly ExpansionMessageLog[], language: 'ar' | 'en'): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['الوقت', 'القناة', 'القالب', 'المستلم', 'النص', 'الحالة']
    : ['Timestamp', 'Channel', 'Template', 'Recipient', 'Preview', 'Status'];
  const rows = logs.map((m) =>
    [m.createdAt, m.channel, m.templateCode, m.recipientLabel, m.bodyPreview, m.status]
      .map(escapeSafeCsvCell)
      .join(',')
  );
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

export function buildPunchLogsCsv(logs: readonly ExpansionPunchLog[], language: 'ar' | 'en'): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['الوقت', 'الجهاز', 'رمز البطاقة', 'الاسم المطابق', 'الاتجاه', 'الحالة']
    : ['Punched At', 'Device', 'Badge Code', 'Resolved Name', 'Direction', 'Status'];
  const rows = logs.map((p) =>
    [p.punchedAt, p.deviceCode, p.externalUserCode, p.resolvedName ?? '', p.direction, p.resolutionStatus]
      .map(escapeSafeCsvCell)
      .join(',')
  );
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

export type WebhookDeliveryStatus = 'delivered' | 'failed' | 'retrying';

export type WebhookEventType =
  | 'transport.boarding'
  | 'transport.delay'
  | 'cover.assigned'
  | 'attendance.punch'
  | 'announcement.reminder'
  | 'early_warning.triggered'
  | 'finance.invoice_posted'
  | 'oneroster.batch_completed'
  | 'student.enrolled'
  | 'portal.excuse_submitted'
  | 'portal.excuse_reviewed';

export interface WebhookAttemptEntry {
  attempt: number;
  httpStatus: number;
  status: WebhookDeliveryStatus;
  latencyMs: number;
  timestamp: string;
  note: string;
}

export interface WebhookEndpointConfig {
  id: string;
  integrationName: string;
  endpointUrl: string;
  subscribedEvents: WebhookEventType[];
  active: boolean;
  secretHint: string;
}

export interface ExpansionWebhookDelivery {
  id: string;
  integrationName?: string;
  eventType: WebhookEventType;
  endpointUrl: string;
  payloadSummary: string;
  status: WebhookDeliveryStatus;
  httpStatus: number;
  attemptCount: number;
  maxAttempts: number;
  latencyMs: number;
  lastAttemptAt: string;
  nextRetryAt: string | null;
  errorMessage?: string | null;
  signatureHeader?: string;
  payloadJson?: Record<string, unknown>;
  attemptHistory?: WebhookAttemptEntry[];
}

export interface WebhookHealthSummary {
  total: number;
  delivered: number;
  failed: number;
  retrying: number;
  successRatePct: number;
  avgLatencyMs: number;
}

export function createDefaultWebhookSubscriptions(): WebhookEndpointConfig[] {
  return [
    {
      id: 'sub-erp-finance',
      integrationName: 'Cloud Accounting ERP Ledger',
      endpointUrl: 'https://erp-ledger.partner-finance.sa/webhooks/v1/manara',
      subscribedEvents: ['finance.invoice_posted'],
      active: true,
      secretHint: 'whsec_fin_•••8a4c',
    },
    {
      id: 'sub-lms-rostering',
      integrationName: 'Partner LMS & OneRoster Hub',
      endpointUrl: 'https://hooks.partner-lms.edu.sa/v1/transport',
      subscribedEvents: ['transport.boarding', 'transport.delay', 'oneroster.batch_completed', 'student.enrolled'],
      active: true,
      secretHint: 'whsec_lms_•••3f19',
    },
    {
      id: 'sub-biometric-cloud',
      integrationName: 'Biometric & Access Gateway',
      endpointUrl: 'https://biometric.manara-cloud.internal/sync',
      subscribedEvents: ['attendance.punch'],
      active: true,
      secretHint: 'whsec_bio_•••7e20',
    },
    {
      id: 'sub-staff-comms',
      integrationName: 'Staff & Parent Notification Relay',
      endpointUrl: 'https://notify.manara-erp.sa/webhooks/cover',
      subscribedEvents: [
        'cover.assigned',
        'announcement.reminder',
        'early_warning.triggered',
        'portal.excuse_submitted',
        'portal.excuse_reviewed',
      ],
      active: true,
      secretHint: 'whsec_ntf_•••9b51',
    },
  ];
}

export function resolveWebhookIntegrationForEvent(eventType: WebhookEventType): {
  integrationName: string;
  endpointUrl: string;
} {
  const subs = createDefaultWebhookSubscriptions();
  const match = subs.find((s) => s.subscribedEvents.includes(eventType));
  if (match) {
    return { integrationName: match.integrationName, endpointUrl: match.endpointUrl };
  }
  return {
    integrationName: 'External ERP Gateway',
    endpointUrl: 'https://hooks.manara-erp.sa/v1/events',
  };
}

export function buildWebhookPayloadEnvelope(params: {
  deliveryId: string;
  eventType: WebhookEventType;
  summary: string;
  timestampIso: string;
  data?: Record<string, unknown>;
}): Record<string, unknown> {
  return {
    id: params.deliveryId,
    event: params.eventType,
    specVersion: '2026-12',
    source: 'manara-school-erp',
    timestamp: params.timestampIso,
    summary: params.summary,
    data: params.data ?? {
      eventType: params.eventType,
      reference: params.deliveryId,
      summary: params.summary,
    },
  };
}

export function computeWebhookHealthSummary(deliveries: readonly ExpansionWebhookDelivery[]): WebhookHealthSummary {
  const total = deliveries.length;
  const delivered = deliveries.filter((d) => d.status === 'delivered').length;
  const failed = deliveries.filter((d) => d.status === 'failed').length;
  const retrying = deliveries.filter((d) => d.status === 'retrying').length;
  const successRatePct = total === 0 ? 100 : Math.round((delivered / total) * 100);
  const avgLatencyMs =
    total === 0 ? 0 : Math.round(deliveries.reduce((sum, item) => sum + item.latencyMs, 0) / total);
  return { total, delivered, failed, retrying, successRatePct, avgLatencyMs };
}

const BACKOFF_MINUTES_BY_ATTEMPT = [1, 5, 15, 60];

export function simulateWebhookRetry(
  delivery: ExpansionWebhookDelivery,
  options?: {
    forceFail?: boolean;
    simulatedHttpStatus?: 429 | 500 | 502 | 503 | 504;
    nowIso?: string;
    latencyMs?: number;
  }
): ExpansionWebhookDelivery {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const nextAttempt = delivery.attemptCount + 1;
  const forceFail = options?.forceFail ?? false;
  const existingHistory = delivery.attemptHistory ?? [
    {
      attempt: delivery.attemptCount,
      httpStatus: delivery.httpStatus,
      status: delivery.status,
      latencyMs: delivery.latencyMs,
      timestamp: delivery.lastAttemptAt,
      note: delivery.errorMessage ?? `HTTP ${delivery.httpStatus} OK`,
    },
  ];

  if (!forceFail) {
    const latencyMs = options?.latencyMs ?? 138;
    return {
      ...delivery,
      status: 'delivered',
      httpStatus: 200,
      attemptCount: nextAttempt,
      latencyMs,
      lastAttemptAt: nowIso,
      nextRetryAt: null,
      errorMessage: null,
      attemptHistory: [
        ...existingHistory,
        {
          attempt: nextAttempt,
          httpStatus: 200,
          status: 'delivered',
          latencyMs,
          timestamp: nowIso,
          note: `HTTP 200 OK delivered in ${latencyMs}ms`,
        },
      ],
    };
  }

  const exhausted = nextAttempt >= delivery.maxAttempts;
  const backoffMin =
    BACKOFF_MINUTES_BY_ATTEMPT[Math.min(Math.max(0, nextAttempt - 1), BACKOFF_MINUTES_BY_ATTEMPT.length - 1)];
  const nextRetry = exhausted
    ? null
    : new Date(new Date(nowIso).getTime() + backoffMin * 60_000).toISOString();
  const failStatus = exhausted ? 504 : options?.simulatedHttpStatus ?? 502;
  const latencyMs = options?.latencyMs ?? 1850;
  const note = exhausted
    ? 'Max retry attempts exhausted — moved to dead-letter log'
    : `HTTP ${failStatus} — backoff retry scheduled (+${backoffMin}m)`;

  return {
    ...delivery,
    status: exhausted ? 'failed' : 'retrying',
    httpStatus: failStatus,
    attemptCount: nextAttempt,
    latencyMs,
    lastAttemptAt: nowIso,
    nextRetryAt: nextRetry,
    errorMessage: note,
    attemptHistory: [
      ...existingHistory,
      {
        attempt: nextAttempt,
        httpStatus: failStatus,
        status: exhausted ? 'failed' : 'retrying',
        latencyMs,
        timestamp: nowIso,
        note,
      },
    ],
  };
}

export function buildWebhookDeliveriesCsv(deliveries: readonly ExpansionWebhookDelivery[], language: 'ar' | 'en'): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['آخر محاولة', 'الحدث', 'نقطة النهاية', 'الملخص', 'الحالة', 'HTTP', 'المحاولات', 'زمن الاستجابة (مللي ثانية)', 'الخطأ']
    : ['Last Attempt', 'Event', 'Endpoint', 'Summary', 'Status', 'HTTP', 'Attempts', 'Latency (ms)', 'Error'];
  const rows = deliveries.map((d) =>
    [
      d.lastAttemptAt,
      d.eventType,
      d.endpointUrl,
      d.payloadSummary,
      d.status,
      d.httpStatus,
      `${d.attemptCount}/${d.maxAttempts}`,
      d.latencyMs,
      d.errorMessage ?? '',
    ]
      .map(escapeSafeCsvCell)
      .join(',')
  );
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

// =============================================================================
// 5. OneRoster v1.2 Safe Allowlisted Filter Parser
// =============================================================================

export type OneRosterFilterOp = '=' | '!=' | '>' | '>=' | '<' | '<=';

export interface OneRosterFilterClause {
  field: string;
  op: OneRosterFilterOp;
  value: string;
}

export interface ParsedOneRosterFilter {
  clauses: OneRosterFilterClause[];
  combinator: 'AND' | 'OR';
}

const ONEROSTER_ALLOWED_FIELDS = new Set([
  'status',
  'role',
  'sourcedId',
  'dateLastModified',
  'enabledUser',
  'grade',
  'classType',
  'email',
]);

export function parseOneRosterFilter(raw?: string | null): ParsedOneRosterFilter {
  const input = (raw || '').trim();
  if (!input) return { clauses: [], combinator: 'AND' };

  const combinator: 'AND' | 'OR' = /\s+OR\s+/i.test(input) ? 'OR' : 'AND';
  const parts = input.split(combinator === 'OR' ? /\s+OR\s+/i : /\s+AND\s+/i);
  const clauses: OneRosterFilterClause[] = [];

  for (const part of parts) {
    const match = part.trim().match(/^([a-zA-Z][a-zA-Z0-9_]*)\s*(=|!=|>=|<=|>|<)\s*'((?:''|[^'])*)'$/);
    if (!match) {
      throw new Error(`Invalid OneRoster filter clause: "${part.trim()}"`);
    }
    const [, field, op, rawValue] = match;
    if (!ONEROSTER_ALLOWED_FIELDS.has(field)) {
      throw new Error(`Unsupported OneRoster filter field: "${field}"`);
    }
    clauses.push({
      field,
      op: op as OneRosterFilterOp,
      value: rawValue.replace(/''/g, "'"),
    });
  }
  return { clauses, combinator };
}

export function matchesOneRosterFilter(record: Record<string, unknown>, parsed: ParsedOneRosterFilter): boolean {
  if (parsed.clauses.length === 0) return true;
  const check = (clause: OneRosterFilterClause): boolean => {
    const raw = record[clause.field];
    const actual = raw === undefined || raw === null ? '' : String(raw);
    switch (clause.op) {
      case '=': return actual === clause.value;
      case '!=': return actual !== clause.value;
      case '>': return actual > clause.value;
      case '>=': return actual >= clause.value;
      case '<': return actual < clause.value;
      case '<=': return actual <= clause.value;
    }
  };
  return parsed.combinator === 'OR' ? parsed.clauses.some(check) : parsed.clauses.every(check);
}

// =============================================================================
// 6. Client & Sandbox Initial State Factory (Zero Secrets)
// =============================================================================

export interface ExpansionTrip {
  id: string;
  routeCode: string;
  routeNameEn: string;
  routeNameAr: string;
  vehiclePlate: string;
  driverNameEn: string;
  driverNameAr: string;
  branchId: string;
  direction: TripDirection;
  serviceDate: string;
  status: TripStatus;
  currentStopSeq: number;
  currentLat: number;
  currentLng: number;
  speedKph: number;
  startedAt: string | null;
  endedAt: string | null;
  stops: RouteStopCoord[];
  boarding: Array<{
    studentId: string;
    studentNameEn: string;
    studentNameAr: string;
    stopSeq: number;
    status: BoardingStatus;
    updatedAt: string | null;
  }>;
  lastUpdatedAt: string;
}

export interface ExpansionCoverSlot {
  id: string;
  absenceId?: string | null;
  branchId: string;
  serviceDate: string;
  dayOfWeek: string;
  period: number;
  startTime: string;
  endTime?: string;
  sectionLabel: string;
  roomLabel?: string;
  subjectEn: string;
  subjectAr: string;
  absentTeacherId: string;
  absentTeacherEn: string;
  absentTeacherAr: string;
  substituteTeacherId: string | null;
  substituteTeacherEn: string | null;
  substituteTeacherAr: string | null;
  status: 'open' | 'assigned' | 'completed';
  assignmentMode?: 'auto' | 'manual';
  matchScore?: number | null;
  subjectMatch?: boolean;
  notifiedAt?: string | null;
  handoverNotes?: string | null;
}

export interface ExpansionAnnouncementReach {
  id: string;
  titleEn: string;
  titleAr: string;
  audience: 'parents' | 'students' | 'teachers' | 'all' | string;
  publishedAt: string;
  remindersSentCount?: number;
  lastReminderAt?: string | null;
  scheduledReminderAt?: string | null;
  targetRecipients: Array<{
    userId: string;
    nameEn: string;
    nameAr: string;
    role: 'parent' | 'student' | 'teacher';
  }>;
  receipts: AnnouncementReceiptRecord[];
}

export type WhatsAppMessageStatus = 'delivered_sandbox' | 'queued' | 'read' | 'failed';

export interface ExpansionMessageLog {
  id: string;
  channel: 'whatsapp_sandbox' | 'portal' | 'sms_sandbox';
  templateCode: string;
  recipientLabel: string;
  bodyPreview: string;
  status: WhatsAppMessageStatus;
  createdAt: string;
  providerMode?: 'sandbox' | 'live';
  externalMessageId?: string;
  retryCount?: number;
  lastError?: string | null;
  triggerEvent?: string;
  updatedAt?: string;
}

export interface ExpansionPunchLog {
  id: string;
  deviceCode: string;
  externalUserCode: string;
  resolvedName: string | null;
  direction: 'check_in' | 'check_out';
  resolutionStatus: 'matched_student' | 'matched_employee' | 'unmatched' | 'duplicate';
  punchedAt: string;
}

export interface ExpansionApiClient {
  id: string;
  name: string;
  clientId: string;
  scopes: string[];
  branchCode: string;
  status: 'active' | 'revoked';
  lastUsedAt: string | null;
  createdAt: string;
}

export interface ExpansionBatchJob {
  id: string;
  dataset: 'oneroster_bundle' | 'students' | 'attendance' | 'grades';
  format: 'csv' | 'json';
  status: 'queued' | 'running' | 'completed' | 'failed';
  rowCount: number;
  createdAt: string;
}

export type InterventionActionType =
  | 'guardian_call'
  | 'counseling'
  | 'tutoring'
  | 'attendance_plan'
  | 'note';

export interface StudentInterventionRecord {
  id: string;
  actionType: InterventionActionType;
  note: string;
  owner: string;
  status: 'open' | 'completed';
  followUpDate?: string | null;
  createdAt: string;
}

export interface StudentTrendPoint {
  label: string;
  attendancePct: number;
  avgScore: number;
}

export interface ExpansionRiskStudent {
  studentId: string;
  studentNo: string;
  nameEn: string;
  nameAr: string;
  gradeLabel: string;
  branchId: string;
  currentAvgScore?: number;
  absenceRatePct: number;
  consecutiveAbsences: number;
  gradeDropPct: number;
  behaviorIncidents: number;
  missingTasks: number;
  interventionNote: string | null;
  trendHistory?: StudentTrendPoint[];
  interventionHistory?: StudentInterventionRecord[];
}

export interface ExpansionWorkspaceState {
  activeFramework: CurriculumFrameworkCode;
  trips: ExpansionTrip[];
  tripPings: TripPingRecord[];
  driverEvents: DriverStatusEvent[];
  teachers: SubstituteCandidateInput[];
  teacherSchedules: TeacherTimetableSlot[];
  dailyAbsences: DailyAbsenceRecord[];
  coverSlots: ExpansionCoverSlot[];
  announcements: ExpansionAnnouncementReach[];
  messageLogs: ExpansionMessageLog[];
  punchLogs: ExpansionPunchLog[];
  riskWeights: EarlyWarningWeights;
  riskStudents: ExpansionRiskStudent[];
  apiClients: ExpansionApiClient[];
  batchJobs: ExpansionBatchJob[];
  webhookDeliveries?: ExpansionWebhookDelivery[];
}

export { createInitialExpansionState } from './expansion-state';

// =============================================================================
// 7. Parent & Student Portal Workflows, Excuses, Homework & CSV Exports
// =============================================================================

export type PortalExcuseType = 'medical' | 'family_emergency' | 'official_event' | 'early_pickup';
export type PortalExcuseStatus = 'pending' | 'approved' | 'rejected';

export interface PortalExcuseRequest {
  id: string;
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
  status: PortalExcuseStatus;
  reviewerNote?: string | null;
  submittedAt: string;
  reviewedAt?: string | null;
}

export type PortalHomeworkStatus = 'pending' | 'submitted' | 'graded';

export interface PortalHomeworkItem {
  id: string;
  studentId: string;
  subjectEn: string;
  subjectAr: string;
  titleEn: string;
  titleAr: string;
  dueDate: string;
  status: PortalHomeworkStatus;
  scoreLabel?: string | null;
  completedAt?: string | null;
}

export interface PortalWorkspaceState {
  excuses: PortalExcuseRequest[];
  homework: PortalHomeworkItem[];
  acknowledgedAnnouncementIds: Record<string, string>;
}

export interface PortalStudentSummary {
  pendingHomework: number;
  submittedHomework: number;
  pendingExcuses: number;
  approvedExcuses: number;
}

export function createInitialPortalState(): PortalWorkspaceState {
  return {
    excuses: [
      {
        id: 'exc-1',
        studentId: 'stu-001',
        studentNameEn: 'Layla Al-Rashid',
        studentNameAr: 'ليلى الراشد',
        guardianId: 'grd-001',
        guardianNameEn: 'Faisal Al-Rashid',
        guardianNameAr: 'فيصل الراشد',
        type: 'early_pickup',
        targetDate: '2026-12-23',
        pickupTime: '12:15',
        reason: 'Dental clinic follow-up appointment in North Riyadh.',
        status: 'pending',
        reviewerNote: null,
        submittedAt: '2026-12-22T07:40:00Z',
        reviewedAt: null,
      },
      {
        id: 'exc-2',
        studentId: 'stu-010',
        studentNameEn: 'Tariq Al-Rashid',
        studentNameAr: 'طارق الراشد',
        guardianId: 'grd-001',
        guardianNameEn: 'Faisal Al-Rashid',
        guardianNameAr: 'فيصل الراشد',
        type: 'medical',
        targetDate: '2026-12-16',
        pickupTime: null,
        reason: 'Seasonal flu medical clinic certificate attached.',
        status: 'approved',
        reviewerNote: 'Excused absence recorded by Student Affairs.',
        submittedAt: '2026-12-15T18:20:00Z',
        reviewedAt: '2026-12-16T07:10:00Z',
      },
      {
        id: 'exc-3',
        studentId: 'stu-002',
        studentNameEn: 'Omar Al-Qahtani',
        studentNameAr: 'عمر القحطاني',
        guardianId: 'grd-002',
        guardianNameEn: 'Saad Al-Qahtani',
        guardianNameAr: 'سعد القحطاني',
        type: 'official_event',
        targetDate: '2026-12-24',
        pickupTime: null,
        reason: 'Regional Mathematics Olympiad qualifier at King Saud University.',
        status: 'approved',
        reviewerNote: 'Approved by Academic Director.',
        submittedAt: '2026-12-19T10:15:00Z',
        reviewedAt: '2026-12-20T08:05:00Z',
      },
    ],
    homework: [
      {
        id: 'hw-1',
        studentId: 'stu-001',
        subjectEn: 'Advanced Mathematics',
        subjectAr: 'الرياضيات المتقدمة',
        titleEn: 'Vector Calculus Problem Set #4',
        titleAr: 'ورقة عمل حساب المتجهات رقم ٤',
        dueDate: '2026-12-24',
        status: 'pending',
        scoreLabel: null,
        completedAt: null,
      },
      {
        id: 'hw-2',
        studentId: 'stu-001',
        subjectEn: 'Applied Physics',
        subjectAr: 'الفيزياء التطبيقية',
        titleEn: 'Electromagnetic Induction Lab Report',
        titleAr: 'تقرير معمل الحث الكهرومغناطيسي',
        dueDate: '2026-12-25',
        status: 'pending',
        scoreLabel: null,
        completedAt: null,
      },
      {
        id: 'hw-3',
        studentId: 'stu-001',
        subjectEn: 'Computer Science',
        subjectAr: 'علوم الحاسب',
        titleEn: 'SQL Query Optimization & Indexing Exercise',
        titleAr: 'تمرين تحسين استعلامات قواعد البيانات',
        dueDate: '2026-12-20',
        status: 'graded',
        scoreLabel: '20/20',
        completedAt: '2026-12-19T17:30:00Z',
      },
      {
        id: 'hw-4',
        studentId: 'stu-010',
        subjectEn: 'Science & Discovery',
        subjectAr: 'العلوم والاكتشاف',
        titleEn: 'Solar Cell Circuit Observation Log',
        titleAr: 'سجل تجربة الخلايا الشمسية',
        dueDate: '2026-12-24',
        status: 'pending',
        scoreLabel: null,
        completedAt: null,
      },
      {
        id: 'hw-5',
        studentId: 'stu-002',
        subjectEn: 'Arabic Rhetoric',
        subjectAr: 'البلاغة العربية',
        titleEn: 'Metaphor & Imagery Analysis Essay',
        titleAr: 'تحليل الصور البيانية في النص الأدبي',
        dueDate: '2026-12-23',
        status: 'submitted',
        scoreLabel: null,
        completedAt: '2026-12-22T09:10:00Z',
      },
    ],
    acknowledgedAnnouncementIds: {
      'ann-2': '2026-12-21T14:20:00Z',
    },
  };
}

export function computeStudentPortalSummary(
  studentId: string,
  portalState: PortalWorkspaceState
): PortalStudentSummary {
  const hw = portalState.homework.filter((item) => item.studentId === studentId);
  const exc = portalState.excuses.filter((item) => item.studentId === studentId);
  return {
    pendingHomework: hw.filter((item) => item.status === 'pending').length,
    submittedHomework: hw.filter((item) => item.status === 'submitted' || item.status === 'graded').length,
    pendingExcuses: exc.filter((item) => item.status === 'pending').length,
    approvedExcuses: exc.filter((item) => item.status === 'approved').length,
  };
}

export function buildPortalTranscriptCsv(
  rows: ReadonlyArray<{
    studentNo: string;
    studentName: string;
    subjectCode: string;
    subjectName: string;
    term: string;
    midterm: number;
    coursework: number;
    finalExam: number;
    total: number;
    letter: string;
  }>,
  language: 'ar' | 'en'
): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['رقم الطالب', 'اسم الطالب', 'رمز المقرر', 'المقرر', 'الفصل', 'منتصف الفصل', 'أعمال السنة', 'النهائي', 'المجموع', 'التقدير']
    : ['Student No', 'Student Name', 'Subject Code', 'Subject', 'Term', 'Midterm', 'Coursework', 'Final Exam', 'Total', 'Grade'];
  const csvRows = rows.map((r) =>
    [
      r.studentNo,
      r.studentName,
      r.subjectCode,
      r.subjectName,
      r.term,
      r.midterm,
      r.coursework,
      r.finalExam,
      r.total,
      r.letter,
    ]
      .map(escapeSafeCsvCell)
      .join(',')
  );
  return [headers.map(escapeSafeCsvCell).join(','), ...csvRows].join('\n');
}

export function buildPortalExcusesCsv(
  excuses: readonly PortalExcuseRequest[],
  language: 'ar' | 'en'
): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['رقم الطلب', 'الطالب', 'النوع', 'التاريخ المستهدف', 'وقت الخروج', 'السبب', 'الحالة', 'ملاحظة الإدارة']
    : ['Request ID', 'Student', 'Type', 'Target Date', 'Pickup Time', 'Reason', 'Status', 'Review Note'];
  const rows = excuses.map((e) =>
    [
      e.id,
      isAr ? e.studentNameAr : e.studentNameEn,
      e.type,
      e.targetDate,
      e.pickupTime ?? '',
      e.reason,
      e.status,
      e.reviewerNote ?? '',
    ]
      .map(escapeSafeCsvCell)
      .join(',')
  );
  return [headers.map(escapeSafeCsvCell).join(','), ...rows].join('\n');
}

export function buildPortalInvoicesCsv(
  rows: ReadonlyArray<{
    invoiceNo: string;
    studentName: string;
    category: string;
    dueDate: string;
    total: number;
    paid: number;
    balance: number;
    status: string;
  }>,
  language: 'ar' | 'en'
): string {
  const isAr = language === 'ar';
  const headers = isAr
    ? ['رقم الفاتورة', 'الطالب', 'الفئة', 'تاريخ الاستحقاق', 'الإجمالي', 'المدفوع', 'المتبقي', 'الحالة']
    : ['Invoice No', 'Student', 'Category', 'Due Date', 'Total', 'Paid', 'Balance', 'Status'];
  const csvRows = rows.map((inv) =>
    [
      inv.invoiceNo,
      inv.studentName,
      inv.category,
      inv.dueDate,
      inv.total,
      inv.paid,
      inv.balance,
      inv.status,
    ]
      .map(escapeSafeCsvCell)
      .join(',')
  );
  return [headers.map(escapeSafeCsvCell).join(','), ...csvRows].join('\n');
}

export interface WhatsAppTemplateMeta {
  code: string;
  category: 'attendance' | 'transport' | 'admissions' | 'finance' | 'academics' | 'communication';
  labelEn: string;
  labelAr: string;
  triggerEvent: string;
  sampleBodyEn: string;
  sampleBodyAr: string;
}

export const WHATSAPP_TEMPLATE_CATALOG: readonly WhatsAppTemplateMeta[] = [
  {
    code: 'attendance_absent_daily',
    category: 'attendance',
    labelEn: 'Daily Absence Alert',
    labelAr: 'تنبيه غياب يومي',
    triggerEvent: 'attendance.marked_absent',
    sampleBodyEn: 'Alert: Student marked absent for Period 1 today.',
    sampleBodyAr: 'تنبيه: تم تسجيل غياب الطالب في الحصة الأولى اليوم.',
  },
  {
    code: 'bus_boarding_alert',
    category: 'transport',
    labelEn: 'Bus Boarding Confirmation',
    labelAr: 'تأكيد صعود الحافلة',
    triggerEvent: 'transport.boarding',
    sampleBodyEn: 'Update: Student boarded the school bus safely.',
    sampleBodyAr: 'تحديث: صعد الطالب إلى الحافلة المدرسية بأمان.',
  },
  {
    code: 'bus_dropoff_alert',
    category: 'transport',
    labelEn: 'Bus Drop-off Confirmation',
    labelAr: 'تأكيد نزول الطالب من الحافلة',
    triggerEvent: 'transport.dropoff',
    sampleBodyEn: 'Update: Student was dropped off at the assigned stop.',
    sampleBodyAr: 'تحديث: تم إنزال الطالب في المحطة المحددة بنجاح.',
  },
  {
    code: 'transport_status_alert',
    category: 'transport',
    labelEn: 'Trip Status / Delay Update',
    labelAr: 'تحديث حالة أو تأخر الرحلة',
    triggerEvent: 'transport.status_changed',
    sampleBodyEn: 'Transport notice: Bus route status updated by dispatch.',
    sampleBodyAr: 'إشعار النقل: تم تحديث حالة مسار الحافلة من مركز التشغيل.',
  },
  {
    code: 'teacher_cover_assigned',
    category: 'academics',
    labelEn: 'Substitute Cover Assignment',
    labelAr: 'إسناد حصة تغطية لمعلم بديل',
    triggerEvent: 'cover.assigned',
    sampleBodyEn: 'Cover assigned: Please check your schedule for period coverage.',
    sampleBodyAr: 'تم إسناد حصة تغطية: يرجى مراجعة جدولك للحصة البديلة.',
  },
  {
    code: 'admission_status_update',
    category: 'admissions',
    labelEn: 'Admission Status Update',
    labelAr: 'تحديث حالة طلب القبول',
    triggerEvent: 'admission.status_changed',
    sampleBodyEn: 'Admissions update: Your application status has progressed.',
    sampleBodyAr: 'تحديث القبول: تم تحديث حالة طلب القبول والتسجيل.',
  },
  {
    code: 'attendance_excuse_submitted',
    category: 'attendance',
    labelEn: 'Portal Excuse Received',
    labelAr: 'تأكيد استلام عذر غياب',
    triggerEvent: 'portal.excuse_submitted',
    sampleBodyEn: 'We received your excuse request via the Parent Portal.',
    sampleBodyAr: 'تم استلام طلب العذر/الاستئذان عبر بوابة ولي الأمر.',
  },
  {
    code: 'attendance_excuse_reviewed',
    category: 'attendance',
    labelEn: 'Portal Excuse Decision',
    labelAr: 'قرار مراجعة عذر الغياب',
    triggerEvent: 'portal.excuse_reviewed',
    sampleBodyEn: 'Your attendance excuse request has been reviewed.',
    sampleBodyAr: 'تمت مراجعة طلب عذر الغياب وتحديث حالته في البوابة.',
  },
  {
    code: 'tuition_payment_receipt',
    category: 'finance',
    labelEn: 'Tuition Payment Receipt',
    labelAr: 'إيصال سداد الرسوم الدراسية',
    triggerEvent: 'finance.payment_received',
    sampleBodyEn: 'Payment confirmed. Your official tuition receipt is ready.',
    sampleBodyAr: 'تم تأكيد السداد. إيصال الرسوم الدراسية الرسمي جاهز الآن.',
  },
  {
    code: 'fee_due_reminder',
    category: 'finance',
    labelEn: 'Tuition Due Reminder',
    labelAr: 'تذكير استحقاق الرسوم',
    triggerEvent: 'finance.invoice_overdue',
    sampleBodyEn: 'Reminder: Tuition installment is due this week.',
    sampleBodyAr: 'تذكير: يستحق قسط الرسوم الدراسية خلال هذا الأسبوع.',
  },
  {
    code: 'announcement_reminder',
    category: 'communication',
    labelEn: 'Announcement Unread Reminder',
    labelAr: 'تذكير بقراءة تعميم',
    triggerEvent: 'announcement.reminder',
    sampleBodyEn: 'Please review and acknowledge the latest school circular.',
    sampleBodyAr: 'يرجى الاطلاع على التعميم المدرسي الأخير وتأكيد القراءة.',
  },
];

export function getWhatsAppTemplateMeta(code: string): WhatsAppTemplateMeta | undefined {
  return WHATSAPP_TEMPLATE_CATALOG.find((item) => item.code === code);
}

export interface WhatsAppHealthSummary {
  total: number;
  delivered: number;
  read: number;
  queued: number;
  failed: number;
  deliveryRatePct: number;
}

export function computeWhatsAppHealthSummary(
  messages: readonly ExpansionMessageLog[]
): WhatsAppHealthSummary {
  const total = messages.length;
  let delivered = 0;
  let read = 0;
  let queued = 0;
  let failed = 0;
  for (const m of messages) {
    if (m.status === 'read') {
      read += 1;
      delivered += 1;
    } else if (m.status === 'delivered_sandbox') {
      delivered += 1;
    } else if (m.status === 'queued') {
      queued += 1;
    } else if (m.status === 'failed') {
      failed += 1;
    }
  }
  return {
    total,
    delivered,
    read,
    queued,
    failed,
    deliveryRatePct: total > 0 ? Math.round((delivered / total) * 100) : 100,
  };
}

export function simulateWhatsAppStatusTransition(
  message: ExpansionMessageLog,
  targetStatus: 'delivered_sandbox' | 'read' | 'failed',
  options?: { errorMessage?: string; nowIso?: string }
): ExpansionMessageLog {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const nextRetry = targetStatus === 'delivered_sandbox' && message.status === 'failed'
    ? (message.retryCount ?? 0) + 1
    : (message.retryCount ?? 0);
  return {
    ...message,
    status: targetStatus,
    retryCount: nextRetry,
    lastError:
      targetStatus === 'failed'
        ? options?.errorMessage || 'Simulated Meta Cloud API 131026 delivery failure'
        : null,
    updatedAt: nowIso,
  };
}
