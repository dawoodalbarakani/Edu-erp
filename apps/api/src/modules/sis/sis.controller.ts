import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { GuardianRelationship, SystemRole } from '@manara/domain';
import {
  SisUseCases,
  canViewCounselorNotes,
  computeHouseholdSummaries,
  filterVisibleCounselorNotes,
  type ClinicVisit,
  type CounselorNote,
  type SisRepositoryPort,
  type StudentBehaviorRecord,
  type StudentClearance,
  type StudentDocumentRecord,
  type StudentHealthProfile,
  type StudentVaccination,
} from '@manara/sis';
import { BranchScopeGuard, JwtAuthGuard, PermissionsGuard, type VerifiedRequestUser } from '../../common/guards/auth.guards';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

type ScopedRequest = Request & { user: VerifiedRequestUser; activeBranchId?: string; correlationId?: string };

export const SIS_USE_CASES = Symbol('SIS_USE_CASES');
export const SIS_REPOSITORY = Symbol('SIS_REPOSITORY');

function assertBranchAccess(req: ScopedRequest, branchId: string) {
  if (!req.user.branchIds.includes(branchId)) {
    throw new ForbiddenException('Branch access denied for this student record.');
  }
}

@ApiTags('Student Information System (SIS)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('sis')
export class SisController {
  constructor(
    @Inject(SIS_USE_CASES) private readonly useCases: SisUseCases,
    @Inject(SIS_REPOSITORY) private readonly repo: SisRepositoryPort
  ) {}

  @Get('overview')
  @RequirePermissions('students.read')
  async getOverview(@Req() req: ScopedRequest) {
    const branchScope = req.activeBranchId || req.user.branchIds;
    const data = await this.useCases.getSisOverview(branchScope, req.user.tenantId);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Get('households')
  @RequirePermissions('students.read')
  async listHouseholds(@Req() req: ScopedRequest) {
    const branchScope = req.activeBranchId || req.user.branchIds;
    const [students, guardians] = await Promise.all([
      this.repo.listStudents(branchScope),
      this.repo.listGuardians(req.user.tenantId, req.user.branchIds),
    ]);
    const invoicesNested = await Promise.all(students.map((s) => this.repo.listInvoicesForStudent(s.id)));
    const data = computeHouseholdSummaries({
      guardians,
      students,
      invoices: invoicesNested.flat(),
    });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Get('students/:id/360')
  @RequirePermissions('students.read')
  async getStudent360(@Param('id') id: string, @Req() req: ScopedRequest) {
    const bundle = await this.useCases.getStudent360(id, req.user.role as SystemRole, req.user.tenantId, req.user.branchIds);
    if (!bundle) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, bundle.student.branchId);
    return { success: true, data: bundle, correlationId: req.correlationId };
  }

  @Get('students/:id/leaving-certificate')
  @RequirePermissions('students.read')
  async getLeavingCertificate(@Param('id') id: string, @Req() req: ScopedRequest) {
    const student = await this.repo.findStudentById(id);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const data = await this.useCases.getLeavingCertificate(id, req.user.displayName);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('students/:id/verify-pickup')
  @RequirePermissions('students.read')
  async verifyPickup(
    @Param('id') id: string,
    @Body() body: { identifier: string },
    @Req() req: ScopedRequest
  ) {
    const student = await this.repo.findStudentById(id);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const data = await this.useCases.verifyPickup(id, body.identifier || '', req.user.tenantId, req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Get('guardians')
  @RequirePermissions('students.read')
  async listGuardians(@Req() req: ScopedRequest) {
    const data = await this.repo.listGuardians(req.user.tenantId, req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Patch('guardians/:id')
  @RequirePermissions('students.write')
  async updateGuardian(
    @Param('id') id: string,
    @Body()
    body: Partial<{
      fullNameEn: string;
      fullNameAr: string;
      phone: string;
      email: string;
      nationalId: string;
      occupation: string;
      emergencyFlag: boolean;
    }>,
    @Req() req: ScopedRequest
  ) {
    try {
      const updated = await this.repo.updateGuardian(id, body, req.user.tenantId);
      return { success: true, data: updated, correlationId: req.correlationId };
    } catch {
      throw new NotFoundException('Guardian not found.');
    }
  }

  @Post('guardians')
  @RequirePermissions('students.write')
  async createGuardian(
    @Body()
    body: {
      fullNameEn: string;
      fullNameAr: string;
      phone: string;
      email?: string;
      nationalId?: string;
      occupation?: string;
      emergencyFlag?: boolean;
    },
    @Req() req: ScopedRequest
  ) {
    if (!body.fullNameEn?.trim() || !body.fullNameAr?.trim() || !body.phone?.trim()) {
      throw new BadRequestException('Guardian bilingual name and phone number are required.');
    }
    const created = await this.repo.createGuardian({
      fullNameEn: body.fullNameEn.trim(),
      fullNameAr: body.fullNameAr.trim(),
      phone: body.phone.trim(),
      email: body.email?.trim() || '',
      nationalId: body.nationalId?.trim() || '',
      occupation: body.occupation?.trim(),
      emergencyFlag: Boolean(body.emergencyFlag),
    }, req.user.tenantId);
    return { success: true, data: created, correlationId: req.correlationId };
  }

  @Post('students/:id/guardians')
  @RequirePermissions('students.write')
  async linkGuardian(
    @Param('id') studentId: string,
    @Body() body: { guardianId: string; relationship: GuardianRelationship; isPrimary?: boolean; pickupAuthorized?: boolean },
    @Req() req: ScopedRequest
  ) {
    const student = await this.repo.findStudentById(studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const updated = await this.repo.linkStudentGuardian(studentId, {
      guardianId: body.guardianId,
      relationship: body.relationship || 'father',
      isPrimary: Boolean(body.isPrimary),
      pickupAuthorized: body.pickupAuthorized !== false,
    }, req.user.tenantId);
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Delete('students/:id/guardians/:guardianId')
  @RequirePermissions('students.write')
  async unlinkGuardian(@Param('id') studentId: string, @Param('guardianId') guardianId: string, @Req() req: ScopedRequest) {
    const student = await this.repo.findStudentById(studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const updated = await this.repo.unlinkStudentGuardian(studentId, guardianId);
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Get('behavior')
  @RequirePermissions('students.read')
  async listBehavior(@Query('studentId') studentId: string | undefined, @Req() req: ScopedRequest) {
    const branchFilter = req.activeBranchId || req.user.branchIds;
    const data = await this.repo.listBehaviorRecords(studentId, branchFilter);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('behavior')
  @RequirePermissions('students.write')
  async createBehavior(
    @Body() body: Omit<StudentBehaviorRecord, 'id'>,
    @Req() req: ScopedRequest
  ) {
    const student = await this.repo.findStudentById(body.studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const created = await this.useCases.recordBehavior({ ...body, branchId: student.branchId }, req.user.sub);
    return { success: true, data: created, correlationId: req.correlationId };
  }

  @Patch('behavior/:id/status')
  @RequirePermissions('students.write')
  async updateBehaviorStatus(
    @Param('id') id: string,
    @Body() body: { status: StudentBehaviorRecord['status']; actionTaken?: string },
    @Req() req: ScopedRequest
  ) {
    const existing = await this.repo.listBehaviorRecords(undefined, req.activeBranchId || req.user.branchIds);
    const accessibleRecord = existing.find((record) => record.id === id);
    if (!accessibleRecord) throw new NotFoundException('Behavior record not found.');
    const updated = await this.useCases.resolveBehavior(id, body.status, body.actionTaken, req.user.sub);
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Get('counselor-notes')
  @RequirePermissions('students.read')
  async listCounselorNotes(@Query('studentId') studentId: string | undefined, @Req() req: ScopedRequest) {
    const role = req.user.role as SystemRole;
    const rows = await this.repo.listCounselorNotes(studentId, req.activeBranchId || req.user.branchIds);
    const data = filterVisibleCounselorNotes(rows, role);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('counselor-notes')
  @RequirePermissions('students.write')
  async createCounselorNote(@Body() body: Omit<CounselorNote, 'id' | 'createdAt'>, @Req() req: ScopedRequest) {
    const role = req.user.role as SystemRole;
    if (!canViewCounselorNotes(role)) {
      throw new ForbiddenException('Only authorized academic, counseling, or admin roles can record counselor notes.');
    }
    const student = await this.repo.findStudentById(body.studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const created = await this.useCases.addCounselorNote(
      { ...body, branchId: student.branchId, authorName: req.user.displayName, authorRole: role },
      req.user.sub
    );
    return { success: true, data: created, correlationId: req.correlationId };
  }

  @Delete('counselor-notes/:id')
  @RequirePermissions('students.write')
  async deleteCounselorNote(@Param('id') id: string, @Req() req: ScopedRequest) {
    const role = req.user.role as SystemRole;
    if (!canViewCounselorNotes(role)) {
      throw new ForbiddenException('Only authorized roles can remove counselor notes.');
    }
    const existing = await this.repo.listCounselorNotes(undefined, req.user.branchIds);
    const accessible = existing.find((note) => note.id === id);
    if (!accessible) throw new NotFoundException('Counselor note not found.');
    await this.useCases.deleteCounselorNote(id, accessible.branchId, req.user.sub);
    return { success: true, data: { deleted: true, id }, correlationId: req.correlationId };
  }

  @Get('health')
  @RequirePermissions('students.read')
  async listHealthProfiles(@Req() req: ScopedRequest) {
    const data = await this.repo.listHealthProfiles(req.activeBranchId || req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Patch('students/:id/health')
  @RequirePermissions('students.write')
  async upsertHealth(
    @Param('id') studentId: string,
    @Body() body: Omit<StudentHealthProfile, 'id' | 'studentId' | 'branchId'>,
    @Req() req: ScopedRequest
  ) {
    const student = await this.repo.findStudentById(studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const saved = await this.useCases.upsertHealthProfile({ ...body, studentId, branchId: student.branchId }, req.user.sub);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Get('clinic-visits')
  @RequirePermissions('students.read')
  async listClinicVisits(@Query('studentId') studentId: string | undefined, @Req() req: ScopedRequest) {
    const data = await this.repo.listClinicVisits(studentId, req.activeBranchId || req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('clinic-visits')
  @RequirePermissions('students.write')
  async logClinicVisit(@Body() body: Omit<ClinicVisit, 'id'>, @Req() req: ScopedRequest) {
    const student = await this.repo.findStudentById(body.studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const created = await this.useCases.logClinicVisit({ ...body, branchId: student.branchId }, req.user.sub);
    return { success: true, data: created, correlationId: req.correlationId };
  }

  @Get('vaccinations')
  @RequirePermissions('students.read')
  async listVaccinations(@Query('studentId') studentId: string | undefined, @Req() req: ScopedRequest) {
    const data = await this.repo.listVaccinations(studentId, req.activeBranchId || req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('vaccinations')
  @RequirePermissions('students.write')
  async addVaccination(@Body() body: Omit<StudentVaccination, 'id'>, @Req() req: ScopedRequest) {
    const student = await this.repo.findStudentById(body.studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const created = await this.useCases.addVaccination({ ...body, branchId: student.branchId }, req.user.sub);
    return { success: true, data: created, correlationId: req.correlationId };
  }

  @Patch('vaccinations/:id/verify')
  @RequirePermissions('students.approve')
  async verifyVaccination(
    @Param('id') id: string,
    @Body() body: { verified: boolean },
    @Req() req: ScopedRequest
  ) {
    const existing = await this.repo.listVaccinations(undefined, req.user.branchIds);
    const accessible = existing.find((v) => v.id === id);
    if (!accessible) throw new NotFoundException('Vaccination record not found.');
    const updated = await this.useCases.verifyVaccination(id, Boolean(body.verified), accessible.branchId, req.user.sub);
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Get('clearances')
  @RequirePermissions('students.read')
  async listClearances(@Req() req: ScopedRequest) {
    const data = await this.repo.listClearances(req.activeBranchId || req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Patch('students/:id/clearance')
  @RequirePermissions('students.approve')
  async updateClearance(
    @Param('id') studentId: string,
    @Body() body: Omit<StudentClearance, 'id' | 'status' | 'studentId' | 'branchId'> & { signOff?: boolean },
    @Req() req: ScopedRequest
  ) {
    const student = await this.repo.findStudentById(studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const result = await this.useCases.updateClearance(
      { ...body, studentId, branchId: student.branchId },
      req.user.displayName,
      req.user.sub
    );
    return { success: true, data: result, correlationId: req.correlationId };
  }

  @Get('documents')
  @RequirePermissions('students.read')
  async listDocuments(@Query('studentId') studentId: string | undefined, @Req() req: ScopedRequest) {
    const data = await this.repo.listStudentDocuments(studentId, req.activeBranchId || req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('students/:id/documents')
  @RequirePermissions('students.write')
  async addDocument(
    @Param('id') studentId: string,
    @Body() body: Omit<StudentDocumentRecord, 'id' | 'studentId' | 'branchId'>,
    @Req() req: ScopedRequest
  ) {
    const student = await this.repo.findStudentById(studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const created = await this.useCases.addStudentDocument({ ...body, studentId, branchId: student.branchId }, req.user.sub);
    return { success: true, data: created, correlationId: req.correlationId };
  }

  @Patch('documents/:docId/verify')
  @RequirePermissions('students.approve')
  async verifyDocument(
    @Param('docId') docId: string,
    @Body() body: { status: StudentDocumentRecord['status']; branchId?: string },
    @Req() req: ScopedRequest
  ) {
    const branchId = body.branchId || req.activeBranchId || req.user.branchIds[0] || 'br-riyadh';
    assertBranchAccess(req, branchId);
    const existing = await this.repo.listStudentDocuments(undefined, req.user.branchIds);
    const accessibleDocument = existing.find((document) => document.id === docId);
    if (!accessibleDocument) throw new NotFoundException('Student document not found.');
    const updated = await this.useCases.verifyStudentDocument(docId, body.status, req.user.displayName, accessibleDocument.branchId, req.user.sub);
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Delete('documents/:docId')
  @RequirePermissions('students.write')
  async deleteDocument(@Param('docId') docId: string, @Req() req: ScopedRequest) {
    const existing = await this.repo.listStudentDocuments(undefined, req.user.branchIds);
    const accessibleDocument = existing.find((document) => document.id === docId);
    if (!accessibleDocument) throw new NotFoundException('Student document not found.');
    await this.useCases.deleteStudentDocument(docId, accessibleDocument.branchId, req.user.sub);
    return { success: true, data: { deleted: true, id: docId }, correlationId: req.correlationId };
  }

  @Get('transfers')
  @RequirePermissions('students.read')
  async listTransfers(@Query('studentId') studentId: string | undefined, @Req() req: ScopedRequest) {
    const data = await this.repo.listTransfers(studentId, req.activeBranchId || req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('transfers')
  @RequirePermissions('students.approve')
  async createTransfer(
    @Body() body: { studentId: string; toBranchId: string; toSection: string; reason: string; transferDate?: string },
    @Req() req: ScopedRequest
  ) {
    const student = await this.repo.findStudentById(body.studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    if (body.toBranchId) assertBranchAccess(req, body.toBranchId);
    try {
      const created = await this.useCases.executeTransfer(body, req.user.displayName, req.user.sub);
      return { success: true, data: created, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Invalid transfer request.');
    }
  }

  @Post('promotions/evaluate')
  @RequirePermissions('students.read')
  async evaluatePromotions(
    @Body() body: { gradeFilter?: string; minGpa?: number; minAttendanceRate?: number },
    @Req() req: ScopedRequest
  ) {
    const data = await this.useCases.evaluatePromotions({
      branchScope: req.activeBranchId || req.user.branchIds,
      gradeFilter: body?.gradeFilter,
      minGpa: body?.minGpa,
      minAttendanceRate: body?.minAttendanceRate,
    });
    return { success: true, data, correlationId: req.correlationId };
  }
}
