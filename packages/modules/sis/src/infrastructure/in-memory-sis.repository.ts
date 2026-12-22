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

function matchesBranch(branchId: string, branchScope?: string | string[]): boolean {
  if (!branchScope || branchScope === 'all') return true;
  if (Array.isArray(branchScope)) return branchScope.includes(branchId);
  return branchId === branchScope;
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

  async updateGuardian(id: string, patch: Partial<Omit<Guardian, 'id'>>, _tenantId: string): Promise<Guardian> {
    const idx = this.db.guardians.findIndex((g) => g.id === id);
    if (idx === -1) throw new Error('Guardian not found.');
    const updated: Guardian = { ...this.db.guardians[idx], ...patch, id };
    this.db.guardians[idx] = updated;
    return updated;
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

  async listBehaviorRecords(studentId?: string, branchScope?: string | string[]): Promise<StudentBehaviorRecord[]> {
    return this.db.behaviorRecords.filter(
      (r) => (!studentId || r.studentId === studentId) && matchesBranch(r.branchId, branchScope)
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

  async listCounselorNotes(studentId?: string, branchScope?: string | string[]): Promise<CounselorNote[]> {
    return this.db.counselorNotes.filter(
      (n) => (!studentId || n.studentId === studentId) && matchesBranch(n.branchId, branchScope)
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

  async deleteCounselorNote(id: string): Promise<void> {
    const idx = this.db.counselorNotes.findIndex((n) => n.id === id);
    if (idx !== -1) this.db.counselorNotes.splice(idx, 1);
  }

  async getHealthProfile(studentId: string): Promise<StudentHealthProfile | null> {
    return this.db.healthProfiles.find((h) => h.studentId === studentId) ?? null;
  }

  async listHealthProfiles(branchScope?: string | string[]): Promise<StudentHealthProfile[]> {
    return this.db.healthProfiles.filter((h) => matchesBranch(h.branchId, branchScope));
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

  async listVaccinations(studentId?: string, branchScope?: string | string[]): Promise<StudentVaccination[]> {
    return this.db.vaccinations.filter(
      (v) => (!studentId || v.studentId === studentId) && matchesBranch(v.branchId, branchScope)
    );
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

  async listClinicVisits(studentId?: string, branchScope?: string | string[]): Promise<ClinicVisit[]> {
    return this.db.clinicVisits.filter(
      (v) => (!studentId || v.studentId === studentId) && matchesBranch(v.branchId, branchScope)
    );
  }

  async logClinicVisit(input: Omit<ClinicVisit, 'id'>): Promise<ClinicVisit> {
    const created: ClinicVisit = { ...input, id: `cln-${Date.now()}-${Math.floor(Math.random() * 1000)}` };
    this.db.clinicVisits.unshift(created);
    return created;
  }

  async listStudentDocuments(studentId?: string, branchScope?: string | string[]): Promise<StudentDocumentRecord[]> {
    return this.db.documents.filter(
      (d) => (!studentId || d.studentId === studentId) && matchesBranch(d.branchId, branchScope)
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

  async listClearances(branchScope?: string | string[]): Promise<StudentClearance[]> {
    return this.db.clearances.filter((c) => matchesBranch(c.branchId, branchScope));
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

  async listTransfers(studentId?: string, branchScope?: string | string[]): Promise<StudentTransferRecord[]> {
    return this.db.transfers.filter(
      (t) =>
        (!studentId || t.studentId === studentId) &&
        (matchesBranch(t.fromBranchId, branchScope) || matchesBranch(t.toBranchId, branchScope))
    );
  }

  async createTransfer(input: Omit<StudentTransferRecord, 'id'>): Promise<StudentTransferRecord> {
    const created: StudentTransferRecord = {
      ...input,
      id: `trf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    };
    this.db.transfers.unshift(created);
    const idx = this.db.students.findIndex((s) => s.id === input.studentId);
    if (idx !== -1) {
      this.db.students[idx] = {
        ...this.db.students[idx],
        branchId: input.toBranchId,
        section: input.toSection || this.db.students[idx].section,
      };
    }
    return created;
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
