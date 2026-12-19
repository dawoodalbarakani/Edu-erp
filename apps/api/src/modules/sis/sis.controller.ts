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

  @Get('students/:id/360')
  @RequirePermissions('students.read')
  async getStudent360(@Param('id') id: string, @Req() req: ScopedRequest) {
    const bundle = await this.useCases.getStudent360(id, req.user.role as SystemRole, req.user.tenantId, req.user.branchIds);
    if (!bundle) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, bundle.student.branchId);
    return { success: true, data: bundle, correlationId: req.correlationId };
  }

  @Get('guardians')
  @RequirePermissions('students.read')
  async listGuardians(@Req() req: ScopedRequest) {
    const data = await this.repo.listGuardians(req.user.tenantId, req.user.branchIds);
    return { success: true, data, correlationId: req.correlationId };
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

  @Post('clinic-visits')
  @RequirePermissions('students.write')
  async logClinicVisit(@Body() body: Omit<ClinicVisit, 'id'>, @Req() req: ScopedRequest) {
    const student = await this.repo.findStudentById(body.studentId);
    if (!student) throw new NotFoundException('Student not found.');
    assertBranchAccess(req, student.branchId);
    const created = await this.useCases.logClinicVisit({ ...body, branchId: student.branchId }, req.user.sub);
    return { success: true, data: created, correlationId: req.correlationId };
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
}
