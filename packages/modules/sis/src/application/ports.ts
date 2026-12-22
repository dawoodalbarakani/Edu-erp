import type { Branch, GradeRecord, Guardian, Invoice, LinkedGuardian, Student, SystemRole } from '@manara/domain';
import type {
  ClinicVisit,
  CounselorNote,
  StudentBehaviorRecord,
  StudentClearance,
  StudentDocumentRecord,
  StudentHealthProfile,
  StudentTransferRecord,
  StudentVaccination,
} from '../domain/entities';

export interface SisRepositoryPort {
  findStudentById(studentId: string): Promise<Student | null>;
  listStudents(branchScope?: string | string[]): Promise<Student[]>;
  listGuardians(tenantId: string, branchIds?: string[]): Promise<Guardian[]>;
  createGuardian(input: Omit<Guardian, 'id'>, tenantId: string): Promise<Guardian>;
  updateGuardian(id: string, patch: Partial<Omit<Guardian, 'id'>>, tenantId: string): Promise<Guardian>;
  linkStudentGuardian(studentId: string, link: LinkedGuardian, tenantId: string): Promise<Student>;
  unlinkStudentGuardian(studentId: string, guardianId: string): Promise<Student>;

  listBehaviorRecords(studentId?: string, branchScope?: string | string[]): Promise<StudentBehaviorRecord[]>;
  createBehaviorRecord(input: Omit<StudentBehaviorRecord, 'id'>): Promise<StudentBehaviorRecord>;
  updateBehaviorStatus(id: string, status: StudentBehaviorRecord['status'], actionTaken?: string): Promise<StudentBehaviorRecord>;

  listCounselorNotes(studentId?: string, branchScope?: string | string[]): Promise<CounselorNote[]>;
  createCounselorNote(input: Omit<CounselorNote, 'id' | 'createdAt'>): Promise<CounselorNote>;
  deleteCounselorNote(id: string): Promise<void>;

  getHealthProfile(studentId: string): Promise<StudentHealthProfile | null>;
  listHealthProfiles(branchScope?: string | string[]): Promise<StudentHealthProfile[]>;
  upsertHealthProfile(input: Omit<StudentHealthProfile, 'id'>): Promise<StudentHealthProfile>;

  listVaccinations(studentId?: string, branchScope?: string | string[]): Promise<StudentVaccination[]>;
  addVaccination(input: Omit<StudentVaccination, 'id'>): Promise<StudentVaccination>;
  verifyVaccination(id: string, verified: boolean): Promise<StudentVaccination>;

  listClinicVisits(studentId?: string, branchScope?: string | string[]): Promise<ClinicVisit[]>;
  logClinicVisit(input: Omit<ClinicVisit, 'id'>): Promise<ClinicVisit>;

  listStudentDocuments(studentId?: string, branchScope?: string | string[]): Promise<StudentDocumentRecord[]>;
  addStudentDocument(input: Omit<StudentDocumentRecord, 'id'>): Promise<StudentDocumentRecord>;
  verifyStudentDocument(id: string, status: StudentDocumentRecord['status'], verifiedBy: string): Promise<StudentDocumentRecord>;
  deleteStudentDocument(id: string): Promise<void>;

  getClearance(studentId: string): Promise<StudentClearance | null>;
  listClearances(branchScope?: string | string[]): Promise<StudentClearance[]>;
  upsertClearance(input: Omit<StudentClearance, 'id'>): Promise<StudentClearance>;

  listTransfers(studentId?: string, branchScope?: string | string[]): Promise<StudentTransferRecord[]>;
  createTransfer(input: Omit<StudentTransferRecord, 'id'>): Promise<StudentTransferRecord>;
  listGradesForStudent(studentId: string): Promise<GradeRecord[]>;
  listInvoicesForStudent(studentId: string): Promise<Invoice[]>;
  findBranchById(branchId: string): Promise<Branch | undefined>;
}

export interface SisAuditPort {
  recordAudit(entry: {
    actorUserId?: string;
    actorRole?: SystemRole;
    branchId: string;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
  }): Promise<void>;
}
