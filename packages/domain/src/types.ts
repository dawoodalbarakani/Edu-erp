export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';
export type ColorPreset = 'fiori-horizon' | 'corporate-slate' | 'royal-emerald' | 'deep-sapphire' | 'warm-amber';
export type RadiusPreset = 'sharp' | 'balanced' | 'soft';
export type TableDensity = 'compact' | 'comfortable';

export type NavSectionId =
  | 'dashboard'
  | 'organization'
  | 'admissions'
  | 'students'
  | 'sis_guardians'
  | 'sis_behavior'
  | 'sis_health'
  | 'sis_documents'
  | 'sis_transfers'
  | 'academics'
  | 'attendance'
  | 'exams'
  | 'finance'
  | 'hr'
  | 'operations'
  | 'communication'
  | 'expansion'
  | 'exp_transport'
  | 'exp_cover'
  | 'exp_receipts'
  | 'exp_curriculum'
  | 'exp_connectors'
  | 'core_identity'
  | 'core_platform'
  | 'core_config'
  | 'core_workflows'
  | 'core_studio'
  | 'core_observability'
  | 'portals'
  | 'reports'
  | 'object_page'
  | 'analytics_grades'
  | 'settings';

export type PortalRole = 'teacher' | 'parent' | 'student';

export type StudentStatus = 'active' | 'inactive' | 'graduated' | 'transferred';
export type AdmissionStage = 'inquiry' | 'assessment' | 'interview' | 'approved' | 'enrolled' | 'rejected';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'overdue';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';
export type PoStatus = 'draft' | 'pending' | 'approved' | 'received';
export type TicketStatus = 'open' | 'in_progress' | 'resolved';
export type TicketPriority = 'low' | 'medium' | 'high';

export type SystemRole =
  | 'super_admin'
  | 'branch_admin'
  | 'academic_director'
  | 'accountant'
  | 'hr_manager'
  | 'teacher'
  | 'parent'
  | 'student';

export type PermissionModuleKey =
  | 'academics'
  | 'students'
  | 'finance'
  | 'hr'
  | 'operations'
  | 'settings';

export interface SystemAlert {
  id: string;
  severity: 'danger' | 'warning' | 'info';
  category: 'overdue_fee' | 'low_attendance' | 'low_stock' | 'pending_leave' | 'maintenance';
  section: NavSectionId;
  branchId: string;
  titleEn: string;
  titleAr: string;
  metaEn: string;
  metaAr: string;
}

export interface ThemeSettings {
  mode: ThemeMode;
  preset: ColorPreset;
  radius: RadiusPreset;
  density: TableDensity;
  sidebarCollapsed: boolean;
  shellLayout?: 'classic-sidebar' | 'compact-rail' | 'top-menubar';
  pageFrame?: 'fluid' | 'editorial' | 'dense-grid';
  fontScale?: 'sm' | 'md' | 'lg';
  customPrimaryHex?: string;
  orgNameEn: string;
  orgNameAr: string;
  logoUrl: string;
}

export interface OrganizationProfile {
  id: string;
  nameEn: string;
  nameAr: string;
  code: string;
  taxNumber: string;
  email: string;
  phone: string;
  website: string;
  defaultLanguage: Language;
  currency: string;
  academicYear: string;
  currentTermEn: string;
  currentTermAr: string;
}

export interface Branch {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  cityEn: string;
  cityAr: string;
  principalEn: string;
  principalAr: string;
  capacity: number;
  currency: string;
  defaultLanguage: Language;
  status: 'active' | 'inactive';
  phone: string;
  stagesEn: string;
  stagesAr: string;
}

export type AdmissionDocumentCategory =
  | 'birth_certificate'
  | 'national_id'
  | 'transcript'
  | 'immunization'
  | 'transfer_letter'
  | 'photo'
  | 'other';

export type AdmissionDocumentStatus = 'pending' | 'verified' | 'rejected';

export type GuardianRelationship = 'father' | 'mother' | 'legal_guardian' | 'sibling' | 'other';

export type AdmissionReviewAction =
  | 'submitted'
  | 'stage_changed'
  | 'document_uploaded'
  | 'document_verified'
  | 'document_rejected'
  | 'guardian_linked'
  | 'guardian_unlinked'
  | 'score_updated'
  | 'note_added'
  | 'decision_approved'
  | 'decision_rejected'
  | 'enrolled';

export interface Guardian {
  id: string;
  fullNameEn: string;
  fullNameAr: string;
  phone: string;
  email: string;
  nationalId: string;
  occupation?: string;
  emergencyFlag: boolean;
}

export interface LinkedGuardian {
  guardianId: string;
  relationship: GuardianRelationship;
  isPrimary: boolean;
  pickupAuthorized: boolean;
}

export interface AdmissionDocument {
  id: string;
  category: AdmissionDocumentCategory;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  status: AdmissionDocumentStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  storageKey?: string;
  dataUrl?: string;
}

export interface AdmissionReviewEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: SystemRole;
  action: AdmissionReviewAction;
  fromStage?: AdmissionStage;
  toStage?: AdmissionStage;
  comment: string;
}

export interface Student {
  id: string;
  studentNo: string;
  nameEn: string;
  nameAr: string;
  branchId: string;
  gradeLevel: string;
  section: string;
  guardianNameEn: string;
  guardianNameAr: string;
  guardianPhone: string;
  guardianEmail: string;
  gender: 'male' | 'female';
  dob: string;
  enrolledDate: string;
  status: StudentStatus;
  gpa: number;
  attendanceRate: number;
  busRoute?: string;
  linkedGuardians?: LinkedGuardian[];
  admissionApplicantNo?: string;
  transferredDocumentsCount?: number;
  photoUrl?: string;
}

export interface Admission {
  id: string;
  applicantNo: string;
  nameEn: string;
  nameAr: string;
  branchId: string;
  targetGrade: string;
  guardianNameEn: string;
  guardianNameAr: string;
  guardianPhone: string;
  guardianEmail?: string;
  submittedDate: string;
  assessmentScore: number | null;
  stage: AdmissionStage;
  notes: string;
  gender?: 'male' | 'female';
  dob?: string;
  nationality?: string;
  previousSchool?: string;
  interviewDate?: string;
  interviewNotes?: string;
  reviewerName?: string;
  decisionReason?: string;
  applicationFee?: number;
  documents?: AdmissionDocument[];
  linkedGuardians?: LinkedGuardian[];
  reviewHistory?: AdmissionReviewEntry[];
  enrolledStudentId?: string;
  photoUrl?: string;
}

export interface ClassSection {
  id: string;
  branchId: string;
  stageEn: string;
  stageAr: string;
  gradeLevel: string;
  section: string;
  homeroomTeacherEn: string;
  homeroomTeacherAr: string;
  room: string;
  capacity: number;
  enrolled: number;
}

export interface SubjectItem {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  departmentEn: string;
  departmentAr: string;
  creditHours: number;
  grades: string;
  weeklyPeriods: number;
}

export interface TimetableSlot {
  id: string;
  branchId: string;
  classLabel: string;
  day: 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu';
  period: number;
  timeRange: string;
  subjectEn: string;
  subjectAr: string;
  teacherEn: string;
  teacherAr: string;
  room: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  branchId: string;
  classLabel: string;
  date: string;
  status: AttendanceStatus;
  note?: string;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  branchId: string;
  term: string;
  subjectCode: string;
  subjectEn: string;
  subjectAr: string;
  creditHours: number;
  midterm: number;
  coursework: number;
  finalExam: number;
}

export interface ExamScheduleItem {
  id: string;
  branchId: string;
  code: string;
  subjectEn: string;
  subjectAr: string;
  gradeLevel: string;
  date: string;
  time: string;
  room: string;
  invigilatorEn: string;
  invigilatorAr: string;
  status: 'scheduled' | 'completed' | 'grading';
}

export interface InvoiceInstallment {
  id: string;
  sequence: number;
  labelEn: string;
  labelAr: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: InvoiceStatus;
}

export interface FeePlan {
  id: string;
  code: string;
  branchId: string;
  gradeLevel: string;
  category: 'tuition' | 'transport' | 'books' | 'activity' | 'registration';
  nameEn: string;
  nameAr: string;
  annualAmount: number;
  installmentsCount: number;
  term: string;
  autoGenerateOnEnroll: boolean;
  siblingDiscountPercent: number;
  active: boolean;
}

export interface PaymentReceipt {
  id: string;
  receiptNo: string;
  invoiceId: string;
  invoiceNo: string;
  studentId: string;
  studentNameEn: string;
  studentNameAr: string;
  branchId: string;
  amount: number;
  method: 'bank_transfer' | 'mada' | 'cash' | 'card';
  paidAt: string;
  reference: string;
  cashierName: string;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  studentId: string;
  studentNameEn: string;
  studentNameAr: string;
  branchId: string;
  category: 'tuition' | 'transport' | 'books' | 'activity' | 'registration';
  amount: number;
  discount: number;
  paidAmount: number;
  dueDate: string;
  status: InvoiceStatus;
  term: string;
  feePlanId?: string;
  discountReason?: string;
  installments?: InvoiceInstallment[];
}

export interface AccountItem {
  code: string;
  nameEn: string;
  nameAr: string;
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  balance: number;
}

export interface JournalEntry {
  id: string;
  entryNo: string;
  branchId: string;
  reference: string;
  descriptionEn: string;
  descriptionAr: string;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  entryDate: string;
}

export interface TrialBalanceRow {
  code: string;
  nameEn: string;
  nameAr: string;
  type: AccountItem['type'];
  debit: number;
  credit: number;
  closingDebit: number;
  closingCredit: number;
}

export interface IncomeStatementReport {
  revenues: Array<{ code: string; nameEn: string; nameAr: string; amount: number }>;
  expenses: Array<{ code: string; nameEn: string; nameAr: string; amount: number }>;
  totalRevenue: number;
  totalExpense: number;
  netSurplus: number;
}

export type FeeAgingBucketKey = 'current' | 'days_1_30' | 'days_31_60' | 'days_60_plus';

export interface FeeAgingRow {
  invoiceId: string;
  invoiceNo: string;
  studentId: string;
  studentNameEn: string;
  studentNameAr: string;
  branchId: string;
  dueDate: string;
  daysOverdue: number;
  bucket: FeeAgingBucketKey;
  balance: number;
}

export interface FeeAgingSummary {
  current: number;
  days_1_30: number;
  days_31_60: number;
  days_60_plus: number;
  totalReceivable: number;
  rows: FeeAgingRow[];
}

export interface StaffMember {
  id: string;
  employeeNo: string;
  nameEn: string;
  nameAr: string;
  branchId: string;
  departmentEn: string;
  departmentAr: string;
  roleTitleEn: string;
  roleTitleAr: string;
  email: string;
  phone: string;
  hireDate: string;
  baseSalary: number;
  allowances: number;
  deductions: number;
  absenceDays: number;
  status: 'active' | 'on_leave' | 'inactive';
}

export interface LeaveRequest {
  id: string;
  staffId: string;
  staffNameEn: string;
  staffNameAr: string;
  branchId: string;
  type: 'annual' | 'sick' | 'emergency' | 'academic';
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
}

export interface LibraryBook {
  id: string;
  isbn: string;
  titleEn: string;
  titleAr: string;
  authorEn: string;
  authorAr: string;
  category: string;
  branchId: string;
  copiesTotal: number;
  copiesAvailable: number;
  shelf: string;
}

export interface TransportRoute {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  branchId: string;
  driverEn: string;
  driverAr: string;
  plateNo: string;
  capacity: number;
  assigned: number;
  morningDeparture: string;
  status: 'active' | 'maintenance';
}

export interface InventoryItem {
  id: string;
  sku: string;
  nameEn: string;
  nameAr: string;
  category: string;
  branchId: string;
  quantity: number;
  reorderLevel: number;
  unitCost: number;
  unit: string;
}

export interface PurchaseOrder {
  id: string;
  poNo: string;
  vendorEn: string;
  vendorAr: string;
  branchId: string;
  category: string;
  amount: number;
  requestedDate: string;
  status: PoStatus;
}

export interface MaintenanceTicket {
  id: string;
  ticketNo: string;
  titleEn: string;
  titleAr: string;
  location: string;
  branchId: string;
  priority: TicketPriority;
  reportedDate: string;
  status: TicketStatus;
}

export interface Announcement {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  audience: 'all' | 'staff' | 'parents' | 'students';
  branchId: string;
  authorEn: string;
  authorAr: string;
  publishedDate: string;
}

export interface DocumentItem {
  id: string;
  code: string;
  titleEn: string;
  titleAr: string;
  category: 'policy' | 'contract' | 'transcript' | 'report' | 'curriculum';
  branchId: string;
  fileType: 'PDF' | 'XLSX' | 'DOCX';
  sizeKb: number;
  updatedDate: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actorName: string;
  action: string;
  module: string;
  entityId: string;
  branchId: string;
  summary: string;
  summaryAr?: string;
}

export interface RolePermissionMatrixItem {
  role: SystemRole;
  labelEn: string;
  labelAr: string;
  usersCount: number;
  permissions: Record<string, boolean>;
}
