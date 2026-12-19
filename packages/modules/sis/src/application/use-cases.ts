import type { Guardian, LinkedGuardian, SystemRole } from '@manara/domain';
import type {
  ClinicVisit,
  CounselorNote,
  Student360Bundle,
  StudentBehaviorRecord,
  StudentClearance,
  StudentDocumentRecord,
  StudentHealthProfile,
  StudentVaccination,
} from '../domain/entities';
import {
  computeBehaviorSummary,
  computeClearanceReadiness,
  computeOfficialTranscript,
  computeVaccinationCompliance,
  filterVisibleCounselorNotes,
  findHouseholdSiblings,
} from '../domain/rules';
import type { SisAuditPort, SisRepositoryPort } from './ports';

export class SisUseCases {
  constructor(
    private readonly repo: SisRepositoryPort,
    private readonly audit?: SisAuditPort
  ) {}

  async getStudent360(studentId: string, actorRole: SystemRole = 'super_admin', tenantId = 'default', branchIds?: string[]): Promise<Student360Bundle | null> {
    const student = await this.repo.findStudentById(studentId);
    if (!student) return null;

    const [
      allStudents,
      allGuardians,
      behaviorRecords,
      allNotes,
      healthProfile,
      vaccinations,
      clinicVisits,
      documents,
      clearance,
      transfers,
      grades,
      invoices,
      branch,
    ] = await Promise.all([
      this.repo.listStudents(branchIds),
      this.repo.listGuardians(tenantId, branchIds),
      this.repo.listBehaviorRecords(studentId),
      this.repo.listCounselorNotes(studentId),
      this.repo.getHealthProfile(studentId),
      this.repo.listVaccinations(studentId),
      this.repo.listClinicVisits(studentId),
      this.repo.listStudentDocuments(studentId),
      this.repo.getClearance(studentId),
      this.repo.listTransfers(studentId),
      this.repo.listGradesForStudent(studentId),
      this.repo.listInvoicesForStudent(studentId),
      this.repo.findBranchById(student.branchId),
    ]);

    const guardianMap = new Map(allGuardians.map((g) => [g.id, g]));
    const guardians: Array<{ guardian: Guardian; link: LinkedGuardian }> = (student.linkedGuardians ?? [])
      .map((link) => {
        const guardian = guardianMap.get(link.guardianId);
        return guardian ? { guardian, link } : null;
      })
      .filter((x): x is { guardian: Guardian; link: LinkedGuardian } => x !== null);

    const counselorNotes = filterVisibleCounselorNotes(allNotes, actorRole);
    const behaviorSummary = computeBehaviorSummary(behaviorRecords);
    const vaccinationCompliance = computeVaccinationCompliance(vaccinations);
    const clearanceReadiness = computeClearanceReadiness({
      student,
      invoices,
      documents,
      clearance,
    });
    const householdSiblings = findHouseholdSiblings(student, allStudents);
    const transcript = computeOfficialTranscript({ student, grades, branch });

    return {
      student,
      guardians,
      householdSiblings,
      behaviorSummary,
      behaviorRecords,
      counselorNotes,
      healthProfile,
      vaccinations,
      vaccinationCompliance,
      clinicVisits,
      documents,
      clearance,
      clearanceReadiness,
      transfers,
      transcript,
      invoices,
    };
  }

  async recordBehavior(input: Omit<StudentBehaviorRecord, 'id'>, actorUserId?: string): Promise<StudentBehaviorRecord> {
    if (!input.titleEn.trim() || !input.titleAr.trim()) {
      throw new Error('Behavior record title is required in both English and Arabic.');
    }
    const normalizedPoints = input.kind === 'merit' ? Math.abs(Math.round(input.points || 5)) : -Math.abs(Math.round(input.points || 5));
    const created = await this.repo.createBehaviorRecord({
      ...input,
      points: normalizedPoints,
      status: input.kind === 'merit' ? 'resolved' : input.status || 'open',
    });
    await this.audit?.recordAudit({
      actorUserId,
      branchId: created.branchId,
      action: created.kind === 'merit' ? 'RECORD_MERIT' : 'RECORD_INCIDENT',
      entityType: 'StudentBehaviorRecord',
      entityId: created.id,
      summary: `${created.kind}: ${created.titleEn}`,
    });
    return created;
  }

  async resolveBehavior(id: string, status: StudentBehaviorRecord['status'], actionTaken?: string, actorUserId?: string): Promise<StudentBehaviorRecord> {
    const updated = await this.repo.updateBehaviorStatus(id, status, actionTaken);
    await this.audit?.recordAudit({
      actorUserId,
      branchId: updated.branchId,
      action: 'UPDATE_BEHAVIOR_STATUS',
      entityType: 'StudentBehaviorRecord',
      entityId: updated.id,
      summary: `Behavior ${updated.id} -> ${status}`,
    });
    return updated;
  }

  async addCounselorNote(input: Omit<CounselorNote, 'id' | 'createdAt'>, actorUserId?: string): Promise<CounselorNote> {
    if (!input.summary.trim()) {
      throw new Error('Counselor note summary cannot be empty.');
    }
    const created = await this.repo.createCounselorNote(input);
    await this.audit?.recordAudit({
      actorUserId,
      branchId: created.branchId,
      action: 'ADD_COUNSELOR_NOTE',
      entityType: 'CounselorNote',
      entityId: created.id,
      summary: `Counselor note logged for student ${created.studentId}`,
    });
    return created;
  }

  async upsertHealthProfile(input: Omit<StudentHealthProfile, 'id'>, actorUserId?: string): Promise<StudentHealthProfile> {
    const saved = await this.repo.upsertHealthProfile(input);
    await this.audit?.recordAudit({
      actorUserId,
      branchId: saved.branchId,
      action: 'UPSERT_HEALTH_PROFILE',
      entityType: 'StudentHealthProfile',
      entityId: saved.id,
      summary: `Updated medical profile for student ${saved.studentId}`,
    });
    return saved;
  }

  async logClinicVisit(input: Omit<ClinicVisit, 'id'>, actorUserId?: string): Promise<ClinicVisit> {
    if (!input.symptomsEn.trim() && !input.symptomsAr.trim()) {
      throw new Error('Clinic visit symptoms are required.');
    }
    const visit = await this.repo.logClinicVisit(input);
    await this.audit?.recordAudit({
      actorUserId,
      branchId: visit.branchId,
      action: 'LOG_CLINIC_VISIT',
      entityType: 'ClinicVisit',
      entityId: visit.id,
      summary: `Clinic visit logged for student ${visit.studentId}`,
    });
    return visit;
  }

  async addVaccination(input: Omit<StudentVaccination, 'id'>, actorUserId?: string): Promise<StudentVaccination> {
    if (!input.vaccineNameEn.trim()) {
      throw new Error('Vaccine name is required.');
    }
    const vac = await this.repo.addVaccination(input);
    await this.audit?.recordAudit({
      actorUserId,
      branchId: vac.branchId,
      action: 'ADD_VACCINATION',
      entityType: 'StudentVaccination',
      entityId: vac.id,
      summary: `Recorded vaccination ${vac.vaccineNameEn} dose #${vac.doseNumber}`,
    });
    return vac;
  }

  async updateClearance(
    input: Omit<StudentClearance, 'id' | 'status'> & { signOff?: boolean },
    actorName: string,
    actorUserId?: string
  ): Promise<{ clearance: StudentClearance; readiness: ReturnType<typeof computeClearanceReadiness> }> {
    const student = await this.repo.findStudentById(input.studentId);
    if (!student) throw new Error('Student not found.');

    const [invoices, documents] = await Promise.all([
      this.repo.listInvoicesForStudent(input.studentId),
      this.repo.listStudentDocuments(input.studentId),
    ]);

    const candidate: StudentClearance = {
      id: 'pending-eval',
      studentId: input.studentId,
      branchId: input.branchId,
      academicYear: input.academicYear,
      purpose: input.purpose,
      libraryCleared: input.libraryCleared,
      financeCleared: input.financeCleared,
      facilitiesCleared: input.facilitiesCleared,
      registrarCleared: input.registrarCleared,
      notes: input.notes,
      signedOffBy: input.signedOffBy,
      signedOffDate: input.signedOffDate,
      status: 'pending',
    };

    const readiness = computeClearanceReadiness({ student, invoices, documents, clearance: candidate });
    const status: StudentClearance['status'] =
      input.signOff && readiness.readyForSignOff ? 'cleared' : readiness.readyForSignOff ? 'ready' : 'pending';

    const saved = await this.repo.upsertClearance({
      studentId: input.studentId,
      branchId: input.branchId,
      academicYear: input.academicYear,
      purpose: input.purpose,
      libraryCleared: input.libraryCleared,
      financeCleared: readiness.financeAutoCleared ? input.financeCleared : false,
      facilitiesCleared: input.facilitiesCleared,
      registrarCleared: input.registrarCleared,
      notes: input.notes,
      signedOffBy: status === 'cleared' ? actorName : undefined,
      signedOffDate: status === 'cleared' ? new Date().toISOString().slice(0, 10) : undefined,
      status,
    });

    await this.audit?.recordAudit({
      actorUserId,
      branchId: saved.branchId,
      action: status === 'cleared' ? 'SIGN_OFF_CLEARANCE' : 'UPDATE_CLEARANCE',
      entityType: 'StudentClearance',
      entityId: saved.id,
      summary: `Student ${student.studentNo} clearance -> ${status}`,
    });

    return { clearance: saved, readiness };
  }

  async addStudentDocument(input: Omit<StudentDocumentRecord, 'id'>, actorUserId?: string): Promise<StudentDocumentRecord> {
    const doc = await this.repo.addStudentDocument(input);
    await this.audit?.recordAudit({
      actorUserId,
      branchId: doc.branchId,
      action: 'UPLOAD_STUDENT_DOC',
      entityType: 'StudentDocument',
      entityId: doc.id,
      summary: `Uploaded ${doc.fileName} for student ${doc.studentId}`,
    });
    return doc;
  }

  async verifyStudentDocument(id: string, status: StudentDocumentRecord['status'], verifiedBy: string, branchId: string, actorUserId?: string) {
    const doc = await this.repo.verifyStudentDocument(id, status, verifiedBy);
    await this.audit?.recordAudit({
      actorUserId,
      branchId,
      action: 'VERIFY_STUDENT_DOC',
      entityType: 'StudentDocument',
      entityId: doc.id,
      summary: `Document ${doc.fileName} -> ${status}`,
    });
    return doc;
  }
}
