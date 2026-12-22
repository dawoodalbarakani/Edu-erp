import type {
  AdmissionDocumentCategory,
  AdmissionDocumentStatus,
  Branch,
  GradeRecord,
  Guardian,
  Invoice,
  LibraryBook,
  LinkedGuardian,
  Student,
  SystemRole,
} from '@manara/domain';

export type BehaviorRecordKind = 'merit' | 'incident';
export type BehaviorSeverity = 'low' | 'medium' | 'high';
export type BehaviorStatus = 'open' | 'under_review' | 'resolved';

export interface StudentBehaviorRecord {
  id: string;
  studentId: string;
  branchId: string;
  kind: BehaviorRecordKind;
  category: 'academic_excellence' | 'leadership' | 'community' | 'tardiness' | 'disruption' | 'policy_violation';
  titleEn: string;
  titleAr: string;
  description: string;
  points: number; // positive for merit, negative for incident
  severity: BehaviorSeverity;
  actionTaken: string;
  parentNotified: boolean;
  recordedBy: string;
  recordedDate: string;
  status: BehaviorStatus;
}

export interface CounselorNote {
  id: string;
  studentId: string;
  branchId: string;
  category: 'academic_guidance' | 'behavioral_plan' | 'wellbeing' | 'family_meeting';
  titleEn: string;
  titleAr: string;
  summary: string;
  followUpDate?: string;
  confidential: boolean;
  authorName: string;
  authorRole: SystemRole;
  createdAt: string;
}

export interface StudentHealthProfile {
  id: string;
  studentId: string;
  branchId: string;
  bloodType: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
  allergiesEn: string;
  allergiesAr: string;
  chronicConditionsEn: string;
  chronicConditionsAr: string;
  medications: string;
  emergencyProtocol: string;
  insuranceProvider: string;
  lastCheckupDate: string;
}

export interface StudentVaccination {
  id: string;
  studentId: string;
  branchId: string;
  vaccineNameEn: string;
  vaccineNameAr: string;
  doseNumber: number;
  administeredDate: string;
  verified: boolean;
}

export interface ClinicVisit {
  id: string;
  studentId: string;
  branchId: string;
  visitDate: string;
  visitTime: string;
  symptomsEn: string;
  symptomsAr: string;
  temperatureC?: number;
  actionTakenEn: string;
  actionTakenAr: string;
  guardianNotified: boolean;
  sentHome: boolean;
  nurseName: string;
}

export interface StudentDocumentRecord {
  id: string;
  studentId: string;
  branchId: string;
  category: AdmissionDocumentCategory | 'clearance' | 'medical_report';
  titleEn: string;
  titleAr: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  status: AdmissionDocumentStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  restricted?: boolean;
  storageKey?: string;
  dataUrl?: string;
}

export interface StudentClearance {
  id: string;
  studentId: string;
  branchId: string;
  academicYear: string;
  purpose: 'annual_promotion' | 'branch_transfer' | 'graduation' | 'withdrawal';
  libraryCleared: boolean;
  financeCleared: boolean;
  facilitiesCleared: boolean;
  registrarCleared: boolean;
  notes: string;
  signedOffBy?: string;
  signedOffDate?: string;
  status: 'pending' | 'ready' | 'cleared';
}

export interface StudentTransferRecord {
  id: string;
  studentId: string;
  fromBranchId: string;
  toBranchId: string;
  fromSection: string;
  toSection: string;
  reason: string;
  transferDate: string;
  approvedBy: string;
}

export interface BehaviorSummary {
  totalRecords: number;
  meritsCount: number;
  incidentsCount: number;
  netPoints: number;
  unresolvedIncidents: number;
  hasHighSeverityOpen: boolean;
}

export interface VaccinationComplianceSummary {
  totalDoses: number;
  verifiedDoses: number;
  pendingDoses: number;
  compliancePercent: number;
}

export interface ClearanceReadinessResult {
  outstandingFinanceBalance: number;
  financeAutoCleared: boolean;
  pendingVerificationDocs: number;
  allDepartmentsCleared: boolean;
  readyForSignOff: boolean;
  blockingReasonsEn: string[];
  blockingReasonsAr: string[];
}

export interface GuardianHouseholdSummary {
  guardian: Guardian;
  linkedStudents: Array<{
    student: Student;
    link: LinkedGuardian;
  }>;
  activeChildrenCount: number;
  siblingDiscountEligible: boolean;
  totalBilled: number;
  totalPaid: number;
  totalBalance: number;
}

export interface OfficialTranscriptSummary {
  student: Student;
  branch?: Branch;
  academicYear: string;
  terms: Array<{
    term: string;
    records: Array<GradeRecord & { totalScore: number; letter: string; points: number }>;
    termCredits: number;
    termGpa: number;
  }>;
  totalCredits: number;
  cumulativeGpa: number;
  standingEn: string;
  standingAr: string;
  verificationCode: string;
}

export interface StudentIdCardPayload {
  studentId: string;
  studentNo: string;
  nameEn: string;
  nameAr: string;
  branchNameEn: string;
  branchNameAr: string;
  branchCode: string;
  gradeLevel: string;
  section: string;
  academicYear: string;
  bloodType: string;
  emergencyPhone: string;
  primaryGuardianEn: string;
  primaryGuardianAr: string;
  status: Student['status'];
  serialCode: string;
  photoUrl?: string;
}

export interface Student360Bundle {
  student: Student;
  guardians: Array<{ guardian: Guardian; link: LinkedGuardian }>;
  householdSiblings: Student[];
  behaviorSummary: BehaviorSummary;
  behaviorRecords: StudentBehaviorRecord[];
  counselorNotes: CounselorNote[];
  healthProfile: StudentHealthProfile | null;
  vaccinations: StudentVaccination[];
  vaccinationCompliance: VaccinationComplianceSummary;
  clinicVisits: ClinicVisit[];
  documents: StudentDocumentRecord[];
  clearance: StudentClearance | null;
  clearanceReadiness: ClearanceReadinessResult;
  transfers: StudentTransferRecord[];
  transcript: OfficialTranscriptSummary;
  invoices: Invoice[];
}

export type PromotionDecision = 'promote' | 'graduate' | 'hold_back' | 'blocked';

export interface TransferValidationResult {
  valid: boolean;
  errorEn?: string;
  errorAr?: string;
}

export interface PromotionEvaluationItem {
  student: Student;
  currentGrade: string;
  nextGrade: string;
  gpa: number;
  attendanceRate: number;
  unresolvedHighSeverity: number;
  outstandingBalance: number;
  clearanceStatus: StudentClearance['status'] | 'not_started';
  decision: PromotionDecision;
  reasonsEn: string[];
  reasonsAr: string[];
}

export interface PromotionCohortSummary {
  total: number;
  promoteCount: number;
  graduateCount: number;
  holdBackCount: number;
  blockedCount: number;
  items: PromotionEvaluationItem[];
}

export interface SisOverviewMetrics {
  totalStudents: number;
  activeStudents: number;
  graduatedStudents: number;
  transferredStudents: number;
  inactiveStudents: number;
  totalGuardians: number;
  siblingHouseholds: number;
  allergyFlaggedCount: number;
  vaccinationCompliancePercent: number;
  openHighSeverityIncidents: number;
  pendingDocuments: number;
  pendingClearances: number;
  totalTransfers: number;
  promotionEligibleCount: number;
}

export interface PickupVerificationResult {
  authorized: boolean;
  matchedGuardian?: Guardian;
  relationship?: LinkedGuardian['relationship'];
  reasonEn: string;
  reasonAr: string;
}

export interface LeavingCertificatePayload {
  serialCode: string;
  verificationCode: string;
  studentId: string;
  studentNo: string;
  nameEn: string;
  nameAr: string;
  branchNameEn: string;
  branchNameAr: string;
  lastGradeLevel: string;
  section: string;
  status: Student['status'];
  academicYear: string;
  enrolledDate: string;
  leavingDate: string;
  gpa: number;
  attendanceRate: number;
  conductStandingEn: string;
  conductStandingAr: string;
  clearanceStatus: StudentClearance['status'] | 'not_started';
  outstandingBalance: number;
  issuedBy: string;
}

