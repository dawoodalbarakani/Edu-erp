import {
  linkGuardianToList,
  unlinkGuardianFromList,
  type Branch,
  type GradeRecord,
  type Guardian,
  type Invoice,
  type LinkedGuardian,
  type Student,
} from '@manara/domain';
import type { SisRepositoryPort } from '../application/ports';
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

export interface InMemorySisDataset {
  branches: Branch[];
  students: Student[];
  guardians: Guardian[];
  behaviorRecords: StudentBehaviorRecord[];
  counselorNotes: CounselorNote[];
  healthProfiles: StudentHealthProfile[];
  vaccinations: StudentVaccination[];
  clinicVisits: ClinicVisit[];
  documents: StudentDocumentRecord[];
  clearances: StudentClearance[];
  transfers: StudentTransferRecord[];
  grades: GradeRecord[];
  invoices: Invoice[];
}

export class InMemorySisRepository implements SisRepositoryPort {
  constructor(public readonly db: InMemorySisDataset) {}

  async findStudentById(studentId: string): Promise<Student | null> {
    return this.db.students.find((s) => s.id === studentId) ?? null;
  }

  async listStudents(branchScope?: string | string[]): Promise<Student[]> {
    if (!branchScope || branchScope === 'all') return [...this.db.students];
    if (Array.isArray(branchScope)) return this.db.students.filter((student) => branchScope.includes(student.branchId));
    return this.db.students.filter((student) => student.branchId === branchScope);
  }

  async listGuardians(_tenantId: string, branchIds?: string[]): Promise<Guardian[]> {
    if (!branchIds) return [...this.db.guardians];
    const visibleGuardianIds = new Set(
      this.db.students.filter((student) => branchIds.includes(student.branchId))
        .flatMap((student) => student.linkedGuardians ?? []).map((link) => link.guardianId)
    );
    return this.db.guardians.filter((guardian) => visibleGuardianIds.has(guardian.id));
  }

  async createGuardian(input: Omit<Guardian, 'id'>, _tenantId: string): Promise<Guardian> {
    const created: Guardian = { ...input, id: `grd-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
    this.db.guardians.unshift(created);
    return created;
  }

  async linkStudentGuardian(studentId: string, link: LinkedGuardian, _tenantId: string): Promise<Student> {
    const idx = this.db.students.findIndex((s) => s.id === studentId);
    if (idx === -1) throw new Error('Student not found.');
    const current = this.db.students[idx];
    const updated: Student = {
      ...current,
      linkedGuardians: linkGuardianToList(current.linkedGuardians ?? [], link),
    };
    this.db.students[idx] = updated;
    return updated;
  }

  async unlinkStudentGuardian(studentId: string, guardianId: string): Promise<Student> {
    const idx = this.db.students.findIndex((s) => s.id === studentId);
    if (idx === -1) throw new Error('Student not found.');
    const current = this.db.students[idx];
    const updated: Student = {
      ...current,
      linkedGuardians: unlinkGuardianFromList(current.linkedGuardians ?? [], guardianId),
    };
    this.db.students[idx] = updated;
    return updated;
  }

  async listBehaviorRecords(studentId?: string, branchId?: string): Promise<StudentBehaviorRecord[]> {
    return this.db.behaviorRecords.filter(
      (r) => (!studentId || r.studentId === studentId) && (!branchId || branchId === 'all' || r.branchId === branchId)
    );
  }

  async createBehaviorRecord(input: Omit<StudentBehaviorRecord, 'id'>): Promise<StudentBehaviorRecord> {
    const created: StudentBehaviorRecord = { ...input, id: `beh-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
    this.db.behaviorRecords.unshift(created);
    return created;
  }

  async updateBehaviorStatus(id: string, status: StudentBehaviorRecord['status'], actionTaken?: string): Promise<StudentBehaviorRecord> {
    const idx = this.db.behaviorRecords.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Behavior record not found.');
    const updated: StudentBehaviorRecord = {
      ...this.db.behaviorRecords[idx],
      status,
      actionTaken: actionTaken ?? this.db.behaviorRecords[idx].actionTaken,
    };
    this.db.behaviorRecords[idx] = updated;
    return updated;
  }

  async listCounselorNotes(studentId?: string, branchId?: string): Promise<CounselorNote[]> {
    return this.db.counselorNotes.filter(
      (n) => (!studentId || n.studentId === studentId) && (!branchId || branchId === 'all' || n.branchId === branchId)
    );
  }

  async createCounselorNote(input: Omit<CounselorNote, 'id' | 'createdAt'>): Promise<CounselorNote> {
    const created: CounselorNote = {
      ...input,
      id: `cns-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    this.db.counselorNotes.unshift(created);
    return created;
  }

  async getHealthProfile(studentId: string): Promise<StudentHealthProfile | null> {
    return this.db.healthProfiles.find((h) => h.studentId === studentId) ?? null;
  }

  async listHealthProfiles(branchId?: string): Promise<StudentHealthProfile[]> {
    if (!branchId || branchId === 'all') return [...this.db.healthProfiles];
    return this.db.healthProfiles.filter((h) => h.branchId === branchId);
  }

  async upsertHealthProfile(input: Omit<StudentHealthProfile, 'id'>): Promise<StudentHealthProfile> {
    const idx = this.db.healthProfiles.findIndex((h) => h.studentId === input.studentId);
    if (idx !== -1) {
      const updated = { ...this.db.healthProfiles[idx], ...input };
      this.db.healthProfiles[idx] = updated;
      return updated;
    }
    const created: StudentHealthProfile = { ...input, id: `hlth-${Date.now()}` };
    this.db.healthProfiles.unshift(created);
    return created;
  }

  async listVaccinations(studentId?: string): Promise<StudentVaccination[]> {
    if (!studentId) return [...this.db.vaccinations];
    return this.db.vaccinations.filter((v) => v.studentId === studentId);
  }

  async addVaccination(input: Omit<StudentVaccination, 'id'>): Promise<StudentVaccination> {
    const created: StudentVaccination = { ...input, id: `vac-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
    this.db.vaccinations.unshift(created);
    return created;
  }

  async verifyVaccination(id: string, verified: boolean): Promise<StudentVaccination> {
    const idx = this.db.vaccinations.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Vaccination record not found.');
    const updated = { ...this.db.vaccinations[idx], verified };
    this.db.vaccinations[idx] = updated;
    return updated;
  }

  async listClinicVisits(studentId?: string, branchId?: string): Promise<ClinicVisit[]> {
    return this.db.clinicVisits.filter(
      (v) => (!studentId || v.studentId === studentId) && (!branchId || branchId === 'all' || v.branchId === branchId)
    );
  }

  async logClinicVisit(input: Omit<ClinicVisit, 'id'>): Promise<ClinicVisit> {
    const created: ClinicVisit = { ...input, id: `cln-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
    this.db.clinicVisits.unshift(created);
    return created;
  }

  async listStudentDocuments(studentId?: string, branchId?: string): Promise<StudentDocumentRecord[]> {
    return this.db.documents.filter(
      (d) => (!studentId || d.studentId === studentId) && (!branchId || branchId === 'all' || d.branchId === branchId)
    );
  }

  async addStudentDocument(input: Omit<StudentDocumentRecord, 'id'>): Promise<StudentDocumentRecord> {
    const created: StudentDocumentRecord = { ...input, id: `sdoc-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
    this.db.documents.unshift(created);
    return created;
  }

  async verifyStudentDocument(id: string, status: StudentDocumentRecord['status'], verifiedBy: string): Promise<StudentDocumentRecord> {
    const idx = this.db.documents.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error('Student document not found.');
    const updated: StudentDocumentRecord = {
      ...this.db.documents[idx],
      status,
      verifiedBy,
      verifiedAt: new Date().toISOString().slice(0, 10),
    };
    this.db.documents[idx] = updated;
    return updated;
  }

  async deleteStudentDocument(id: string): Promise<void> {
    const idx = this.db.documents.findIndex((d) => d.id === id);
    if (idx !== -1) this.db.documents.splice(idx, 1);
  }

  async getClearance(studentId: string): Promise<StudentClearance | null> {
    return this.db.clearances.find((c) => c.studentId === studentId) ?? null;
  }

  async listClearances(branchId?: string): Promise<StudentClearance[]> {
    if (!branchId || branchId === 'all') return [...this.db.clearances];
    return this.db.clearances.filter((c) => c.branchId === branchId);
  }

  async upsertClearance(input: Omit<StudentClearance, 'id'>): Promise<StudentClearance> {
    const idx = this.db.clearances.findIndex((c) => c.studentId === input.studentId);
    if (idx !== -1) {
      const updated = { ...this.db.clearances[idx], ...input };
      this.db.clearances[idx] = updated;
      return updated;
    }
    const created: StudentClearance = { ...input, id: `clr-${Date.now()}` };
    this.db.clearances.unshift(created);
    return created;
  }

  async listTransfers(studentId?: string): Promise<StudentTransferRecord[]> {
    if (!studentId) return [...this.db.transfers];
    return this.db.transfers.filter((t) => t.studentId === studentId);
  }

  async listGradesForStudent(studentId: string): Promise<GradeRecord[]> {
    return this.db.grades.filter((g) => g.studentId === studentId);
  }

  async listInvoicesForStudent(studentId: string): Promise<Invoice[]> {
    return this.db.invoices.filter((i) => i.studentId === studentId);
  }

  async findBranchById(branchId: string): Promise<Branch | undefined> {
    return this.db.branches.find((b) => b.id === branchId);
  }
}
