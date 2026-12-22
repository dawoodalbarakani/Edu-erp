import type { Branch, GradeRecord, Guardian, Invoice, LinkedGuardian, Student } from '@manara/domain';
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

// Minimal structural typing keeps @manara/sis decoupled from generated Prisma client internals
// while compiling strictly against NestJS PrismaService at runtime.
export type PrismaClientLike = Record<string, any>;

function buildBranchWhere(branchScope?: string | string[]): Record<string, unknown> {
  if (Array.isArray(branchScope)) return { branchId: { in: branchScope } };
  if (branchScope && branchScope !== 'all') return { branchId: branchScope };
  return {};
}

function mapPrismaStudent(row: Record<string, unknown>): Student {
  const guardiansRaw = Array.isArray(row.guardians) ? (row.guardians as Array<Record<string, unknown>>) : [];
  const primary = guardiansRaw.find((g) => g.isPrimary) ?? guardiansRaw[0];
  const primaryGuardian = (primary?.guardian as Record<string, unknown> | undefined) ?? undefined;
  const enrollmentsRaw = Array.isArray(row.enrollments) ? (row.enrollments as Array<Record<string, unknown>>) : [];
  const latestEnrollment = enrollmentsRaw[0];
  const sectionObj = latestEnrollment?.section as Record<string, unknown> | undefined;
  const gradeObj = sectionObj?.gradeLevel as Record<string, unknown> | undefined;

  return {
    id: String(row.id),
    studentNo: String(row.studentNo),
    nameEn: `${String(row.firstNameEn || '')} ${String(row.lastNameEn || '')}`.trim(),
    nameAr: String(row.fullNameAr || ''),
    branchId: String(row.branchId),
    gradeLevel: String(gradeObj?.nameEn || 'Grade 10'),
    section: String(sectionObj?.code || '10-A'),
    guardianNameEn: String(primaryGuardian?.fullNameEn || ''),
    guardianNameAr: String(primaryGuardian?.fullNameAr || ''),
    guardianPhone: String(primaryGuardian?.phone || ''),
    guardianEmail: String(primaryGuardian?.email || ''),
    gender: row.gender === 'female' ? 'female' : 'male',
    dob: row.dateOfBirth instanceof Date ? row.dateOfBirth.toISOString().slice(0, 10) : String(row.dateOfBirth || '').slice(0, 10),
    enrolledDate: row.enrolledDate instanceof Date ? row.enrolledDate.toISOString().slice(0, 10) : String(row.enrolledDate || '').slice(0, 10),
    status: (row.status as Student['status']) || 'active',
    gpa: 3.5,
    attendanceRate: 95,
    linkedGuardians: guardiansRaw.map((g) => ({
      guardianId: String(g.guardianId),
      relationship: (g.relationship as LinkedGuardian['relationship']) || 'father',
      isPrimary: Boolean(g.isPrimary),
      pickupAuthorized: Boolean(g.pickupAuthorized),
    })),
  };
}

export class PrismaSisRepository implements SisRepositoryPort {
  constructor(private readonly prisma: PrismaClientLike) {}

  async findStudentById(studentId: string): Promise<Student | null> {
    const row = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        guardians: { include: { guardian: true } },
        enrollments: { include: { section: { include: { gradeLevel: true } } }, take: 1, orderBy: { enrolledAt: 'desc' } },
      },
    });
    return row ? mapPrismaStudent(row) : null;
  }

  async listStudents(branchScope?: string | string[]): Promise<Student[]> {
    const where = Array.isArray(branchScope) ? { branchId: { in: branchScope } } : branchScope && branchScope !== 'all' ? { branchId: branchScope } : {};
    const rows = await this.prisma.student.findMany({
      where,
      include: {
        guardians: { include: { guardian: true } },
        enrollments: { include: { section: { include: { gradeLevel: true } } }, take: 1, orderBy: { enrolledAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r: Record<string, unknown>) => mapPrismaStudent(r));
  }

  async listGuardians(tenantId: string, branchIds?: string[]): Promise<Guardian[]> {
    const where = { tenantId, ...(branchIds ? { students: { some: { student: { branchId: { in: branchIds } } } } } : {}) };
    const rows = await this.prisma.guardian.findMany({ where, orderBy: { createdAt: 'desc' } });
    return rows.map((g: Record<string, unknown>) => ({
      id: String(g.id),
      fullNameEn: String(g.fullNameEn),
      fullNameAr: String(g.fullNameAr),
      phone: String(g.phone),
      email: String(g.email || ''),
      nationalId: String(g.nationalId || ''),
      occupation: g.occupation ? String(g.occupation) : undefined,
      emergencyFlag: Boolean(g.emergencyFlag),
    }));
  }

  async createGuardian(input: Omit<Guardian, 'id'>, tenantId: string): Promise<Guardian> {
    const created = await this.prisma.guardian.create({
      data: {
        tenantId,
        fullNameEn: input.fullNameEn.trim(),
        fullNameAr: input.fullNameAr.trim(),
        phone: input.phone.trim(),
        email: input.email.trim() || null,
        nationalId: input.nationalId.trim() || null,
        occupation: input.occupation?.trim() || null,
        emergencyFlag: Boolean(input.emergencyFlag),
      },
    });
    return {
      id: created.id,
      fullNameEn: created.fullNameEn,
      fullNameAr: created.fullNameAr,
      phone: created.phone,
      email: created.email || '',
      nationalId: created.nationalId || '',
      occupation: created.occupation || undefined,
      emergencyFlag: Boolean(created.emergencyFlag),
    };
  }

  async updateGuardian(id: string, patch: Partial<Omit<Guardian, 'id'>>, tenantId: string): Promise<Guardian> {
    const existing = await this.prisma.guardian.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!existing) throw new Error('Guardian not found in the active tenant.');
    const data: Record<string, unknown> = {};
    if (patch.fullNameEn !== undefined) data.fullNameEn = patch.fullNameEn.trim();
    if (patch.fullNameAr !== undefined) data.fullNameAr = patch.fullNameAr.trim();
    if (patch.phone !== undefined) data.phone = patch.phone.trim();
    if (patch.email !== undefined) data.email = patch.email.trim() || null;
    if (patch.nationalId !== undefined) data.nationalId = patch.nationalId.trim() || null;
    if (patch.occupation !== undefined) data.occupation = patch.occupation?.trim() || null;
    if (patch.emergencyFlag !== undefined) data.emergencyFlag = Boolean(patch.emergencyFlag);
    const updated = await this.prisma.guardian.update({ where: { id }, data });
    return {
      id: updated.id,
      fullNameEn: updated.fullNameEn,
      fullNameAr: updated.fullNameAr,
      phone: updated.phone,
      email: updated.email || '',
      nationalId: updated.nationalId || '',
      occupation: updated.occupation || undefined,
      emergencyFlag: Boolean(updated.emergencyFlag),
    };
  }

  async linkStudentGuardian(studentId: string, link: LinkedGuardian, tenantId: string): Promise<Student> {
    const guardian = await this.prisma.guardian.findFirst({ where: { id: link.guardianId, tenantId }, select: { id: true } });
    if (!guardian) throw new Error('Guardian not found in the active tenant.');
    await this.prisma.$transaction(async (tx: PrismaClientLike) => {
      if (link.isPrimary) {
        await tx.studentGuardian.updateMany({ where: { studentId }, data: { isPrimary: false } });
      }
      await tx.studentGuardian.upsert({
        where: { studentId_guardianId: { studentId, guardianId: link.guardianId } },
        create: {
          studentId,
          guardianId: link.guardianId,
          relationship: link.relationship,
          isPrimary: link.isPrimary,
          pickupAuthorized: link.pickupAuthorized,
        },
        update: {
          relationship: link.relationship,
          isPrimary: link.isPrimary,
          pickupAuthorized: link.pickupAuthorized,
        },
      });
    });
    const updated = await this.findStudentById(studentId);
    if (!updated) throw new Error('Student not found after guardian link.');
    return updated;
  }

  async unlinkStudentGuardian(studentId: string, guardianId: string): Promise<Student> {
    await this.prisma.studentGuardian.deleteMany({ where: { studentId, guardianId } });
    const updated = await this.findStudentById(studentId);
    if (!updated) throw new Error('Student not found.');
    return updated;
  }

  async listBehaviorRecords(studentId?: string, branchScope?: string | string[]): Promise<StudentBehaviorRecord[]> {
    const where: Record<string, unknown> = {};
    if (studentId) where.studentId = studentId;
    if (Array.isArray(branchScope)) where.branchId = { in: branchScope };
    else if (branchScope && branchScope !== 'all') where.branchId = branchScope;
    const rows = await this.prisma.studentBehaviorRecord.findMany({ where, orderBy: { createdAt: 'desc' } });
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      studentId: String(r.studentId),
      branchId: String(r.branchId),
      kind: r.kind as StudentBehaviorRecord['kind'],
      category: r.category as StudentBehaviorRecord['category'],
      titleEn: String(r.titleEn),
      titleAr: String(r.titleAr),
      description: String(r.description || ''),
      points: Number(r.points || 0),
      severity: r.severity as StudentBehaviorRecord['severity'],
      actionTaken: String(r.actionTaken || ''),
      parentNotified: Boolean(r.parentNotified),
      recordedBy: String(r.recordedBy),
      recordedDate: String(r.recordedDate),
      status: r.status as StudentBehaviorRecord['status'],
    }));
  }

  async createBehaviorRecord(input: Omit<StudentBehaviorRecord, 'id'>): Promise<StudentBehaviorRecord> {
    return this.prisma.studentBehaviorRecord.create({ data: input });
  }

  async updateBehaviorStatus(id: string, status: StudentBehaviorRecord['status'], actionTaken?: string): Promise<StudentBehaviorRecord> {
    const data: Record<string, unknown> = { status };
    if (actionTaken !== undefined) data.actionTaken = actionTaken;
    return this.prisma.studentBehaviorRecord.update({ where: { id }, data });
  }

  async listCounselorNotes(studentId?: string, branchScope?: string | string[]): Promise<CounselorNote[]> {
    const where: Record<string, unknown> = { ...buildBranchWhere(branchScope) };
    if (studentId) where.studentId = studentId;
    const rows = await this.prisma.counselorNote.findMany({ where, orderBy: { createdAt: 'desc' } });
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      studentId: String(r.studentId),
      branchId: String(r.branchId),
      category: r.category as CounselorNote['category'],
      titleEn: String(r.titleEn),
      titleAr: String(r.titleAr),
      summary: String(r.summary),
      followUpDate: r.followUpDate ? String(r.followUpDate) : undefined,
      confidential: Boolean(r.confidential),
      authorName: String(r.authorName),
      authorRole: r.authorRole as CounselorNote['authorRole'],
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString().slice(0, 10) : String(r.createdAt),
    }));
  }

  async createCounselorNote(input: Omit<CounselorNote, 'id' | 'createdAt'>): Promise<CounselorNote> {
    const created = await this.prisma.counselorNote.create({ data: input });
    return {
      ...input,
      id: created.id,
      createdAt: created.createdAt instanceof Date ? created.createdAt.toISOString().slice(0, 10) : String(created.createdAt),
    };
  }

  async deleteCounselorNote(id: string): Promise<void> {
    await this.prisma.counselorNote.delete({ where: { id } });
  }

  async getHealthProfile(studentId: string): Promise<StudentHealthProfile | null> {
    return this.prisma.studentHealthProfile.findUnique({ where: { studentId } });
  }

  async listHealthProfiles(branchScope?: string | string[]): Promise<StudentHealthProfile[]> {
    return this.prisma.studentHealthProfile.findMany({
      where: buildBranchWhere(branchScope),
    });
  }

  async upsertHealthProfile(input: Omit<StudentHealthProfile, 'id'>): Promise<StudentHealthProfile> {
    return this.prisma.studentHealthProfile.upsert({
      where: { studentId: input.studentId },
      create: input,
      update: input,
    });
  }

  async listVaccinations(studentId?: string, branchScope?: string | string[]): Promise<StudentVaccination[]> {
    const where: Record<string, unknown> = { ...buildBranchWhere(branchScope) };
    if (studentId) where.studentId = studentId;
    return this.prisma.studentVaccination.findMany({
      where,
      orderBy: { administeredDate: 'desc' },
    });
  }

  async addVaccination(input: Omit<StudentVaccination, 'id'>): Promise<StudentVaccination> {
    return this.prisma.studentVaccination.create({ data: input });
  }

  async verifyVaccination(id: string, verified: boolean): Promise<StudentVaccination> {
    return this.prisma.studentVaccination.update({ where: { id }, data: { verified } });
  }

  async listClinicVisits(studentId?: string, branchScope?: string | string[]): Promise<ClinicVisit[]> {
    const where: Record<string, unknown> = { ...buildBranchWhere(branchScope) };
    if (studentId) where.studentId = studentId;
    return this.prisma.clinicVisit.findMany({ where, orderBy: { createdAt: 'desc' } });
  }

  async logClinicVisit(input: Omit<ClinicVisit, 'id'>): Promise<ClinicVisit> {
    return this.prisma.clinicVisit.create({ data: input });
  }

  async listStudentDocuments(studentId?: string, branchScope?: string | string[]): Promise<StudentDocumentRecord[]> {
    const where: Record<string, unknown> = {};
    if (studentId) where.studentId = studentId;
    if (Array.isArray(branchScope)) where.branchId = { in: branchScope };
    else if (branchScope && branchScope !== 'all') where.branchId = branchScope;
    const rows = await this.prisma.studentDocument.findMany({ where, orderBy: { createdAt: 'desc' } });
    return rows.map((d: Record<string, unknown>) => ({
      id: String(d.id),
      studentId: String(d.studentId),
      branchId: String(d.branchId || ''),
      category: d.category as StudentDocumentRecord['category'],
      titleEn: String(d.title || ''),
      titleAr: String(d.titleAr || d.title || ''),
      fileName: String(d.storageKey || '').split('/').pop() || String(d.title || 'document.pdf'),
      mimeType: String(d.mimeType || 'application/pdf'),
      sizeBytes: Number(d.sizeBytes || 0),
      uploadedAt: d.createdAt instanceof Date ? d.createdAt.toISOString().slice(0, 10) : String(d.createdAt || '').slice(0, 10),
      uploadedBy: String(d.uploadedBy || 'Registrar'),
      status: (d.status as StudentDocumentRecord['status']) || 'verified',
      verifiedBy: d.verifiedBy ? String(d.verifiedBy) : undefined,
      verifiedAt: d.verifiedAt instanceof Date ? d.verifiedAt.toISOString().slice(0, 10) : undefined,
      restricted: Boolean(d.restricted),
      storageKey: String(d.storageKey || ''),
    }));
  }

  async addStudentDocument(input: Omit<StudentDocumentRecord, 'id'>): Promise<StudentDocumentRecord> {
    const created = await this.prisma.studentDocument.create({
      data: {
        studentId: input.studentId,
        branchId: input.branchId,
        title: input.titleEn,
        titleAr: input.titleAr,
        category: input.category,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        storageKey: input.storageKey || `students/${input.studentId}/${input.fileName}`,
        restricted: Boolean(input.restricted),
        status: input.status || 'pending',
        uploadedBy: input.uploadedBy || 'Registrar',
      },
    });
    return { ...input, id: created.id };
  }

  async verifyStudentDocument(id: string, status: StudentDocumentRecord['status'], verifiedBy: string): Promise<StudentDocumentRecord> {
    const updated = await this.prisma.studentDocument.update({
      where: { id },
      data: { status, verifiedBy, verifiedAt: new Date() },
    });
    return {
      id: updated.id,
      studentId: updated.studentId,
      branchId: updated.branchId || '',
      category: updated.category,
      titleEn: updated.title,
      titleAr: updated.titleAr || updated.title,
      fileName: String(updated.storageKey || '').split('/').pop() || updated.title,
      mimeType: updated.mimeType,
      sizeBytes: updated.sizeBytes,
      uploadedAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString().slice(0, 10) : '',
      uploadedBy: updated.uploadedBy || 'Registrar',
      status: updated.status,
      verifiedBy: updated.verifiedBy || undefined,
      verifiedAt: updated.verifiedAt instanceof Date ? updated.verifiedAt.toISOString().slice(0, 10) : undefined,
      restricted: Boolean(updated.restricted),
    };
  }

  async deleteStudentDocument(id: string): Promise<void> {
    await this.prisma.studentDocument.delete({ where: { id } });
  }

  async getClearance(studentId: string): Promise<StudentClearance | null> {
    return this.prisma.studentClearance.findUnique({ where: { studentId } });
  }

  async listClearances(branchScope?: string | string[]): Promise<StudentClearance[]> {
    return this.prisma.studentClearance.findMany({
      where: buildBranchWhere(branchScope),
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertClearance(input: Omit<StudentClearance, 'id'>): Promise<StudentClearance> {
    return this.prisma.studentClearance.upsert({
      where: { studentId: input.studentId },
      create: input,
      update: input,
    });
  }

  async listTransfers(studentId?: string, branchScope?: string | string[]): Promise<StudentTransferRecord[]> {
    const where: Record<string, unknown> = {};
    if (studentId) where.studentId = studentId;
    if (Array.isArray(branchScope)) {
      where.OR = [{ fromBranchId: { in: branchScope } }, { toBranchId: { in: branchScope } }];
    } else if (branchScope && branchScope !== 'all') {
      where.OR = [{ fromBranchId: branchScope }, { toBranchId: branchScope }];
    }
    const rows = await this.prisma.studentTransfer.findMany({
      where,
      orderBy: { transferDate: 'desc' },
    });
    return rows.map((t: Record<string, unknown>) => ({
      id: String(t.id),
      studentId: String(t.studentId),
      fromBranchId: String(t.fromBranchId),
      toBranchId: String(t.toBranchId),
      fromSection: '',
      toSection: '',
      reason: String(t.reason || ''),
      transferDate: t.transferDate instanceof Date ? t.transferDate.toISOString().slice(0, 10) : String(t.transferDate || '').slice(0, 10),
      approvedBy: 'Administration',
    }));
  }

  async createTransfer(input: Omit<StudentTransferRecord, 'id'>): Promise<StudentTransferRecord> {
    const created = await this.prisma.$transaction(async (tx: PrismaClientLike) => {
      const record = await tx.studentTransfer.create({
        data: {
          studentId: input.studentId,
          fromBranchId: input.fromBranchId,
          toBranchId: input.toBranchId,
          reason: input.reason,
          status: 'approved',
          transferDate: input.transferDate ? new Date(input.transferDate) : new Date(),
        },
      });
      if (input.toBranchId !== input.fromBranchId) {
        await tx.student.update({
          where: { id: input.studentId },
          data: { branchId: input.toBranchId },
        });
      }
      return record;
    });
    return {
      ...input,
      id: String(created.id),
      transferDate: created.transferDate instanceof Date
        ? created.transferDate.toISOString().slice(0, 10)
        : input.transferDate,
    };
  }

  async listGradesForStudent(studentId: string): Promise<GradeRecord[]> {
    const rows = await this.prisma.grade.findMany({
      where: { studentId },
      include: { subject: true, assessment: { include: { examination: { include: { term: true } } } } },
    });
    return rows.map((g: Record<string, unknown>) => {
      const subject = g.subject as Record<string, unknown> | undefined;
      return {
        id: String(g.id),
        studentId: String(g.studentId),
        branchId: '',
        term: 'Term 2',
        subjectCode: String(subject?.code || 'SUBJ'),
        subjectEn: String(subject?.nameEn || 'Subject'),
        subjectAr: String(subject?.nameAr || 'مادة'),
        creditHours: Number(subject?.creditHours || 3),
        midterm: Math.round(Number(g.score || 0) * 0.3),
        coursework: Math.round(Number(g.score || 0) * 0.2),
        finalExam: Math.round(Number(g.score || 0) * 0.5),
      };
    });
  }

  async listInvoicesForStudent(studentId: string): Promise<Invoice[]> {
    const rows = await this.prisma.studentInvoice.findMany({ where: { studentId } });
    return rows.map((inv: Record<string, unknown>) => ({
      id: String(inv.id),
      invoiceNo: String(inv.invoiceNo),
      studentId: String(inv.studentId),
      studentNameEn: '',
      studentNameAr: '',
      branchId: String(inv.branchId),
      category: 'tuition',
      amount: Number(inv.totalAmount || 0),
      discount: Number(inv.discount || 0),
      paidAmount: Number(inv.paidAmount || 0),
      dueDate: inv.dueDate instanceof Date ? inv.dueDate.toISOString().slice(0, 10) : String(inv.dueDate || '').slice(0, 10),
      status: inv.status as Invoice['status'],
      term: 'Term 2',
    }));
  }

  async findBranchById(branchId: string): Promise<Branch | undefined> {
    const b = await this.prisma.branch.findUnique({ where: { id: branchId } });
    if (!b) return undefined;
    return {
      id: b.id,
      code: b.code,
      nameEn: b.nameEn,
      nameAr: b.nameAr,
      cityEn: b.cityEn,
      cityAr: b.cityAr,
      principalEn: '',
      principalAr: '',
      capacity: b.capacity,
      currency: b.currency,
      defaultLanguage: b.defaultLanguage === 'en' ? 'en' : 'ar',
      status: b.status === 'inactive' ? 'inactive' : 'active',
      phone: b.phone || '',
      stagesEn: '',
      stagesAr: '',
    };
  }
}
