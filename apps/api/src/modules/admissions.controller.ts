import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  buildTenantStorageKey,
  sanitizeUploadFilename,
  validateBinaryUpload,
} from '@momken/documents';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { buildAdmissionBranchScope, buildGuardianTenantScope } from './admission-tenant-scope';
import {
  BranchScopeGuard,
  JwtAuthGuard,
  PermissionsGuard,
  type VerifiedRequestUser,
} from '../common/guards/auth.guards';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import {
  MESSAGING_PORT,
  WEBHOOK_DELIVERY_BROKER,
  WHATSAPP_DISPATCH_BROKER,
} from './expansion/expansion.controller';
import type {
  MessagingProviderPort,
  WebhookDeliveryBroker,
  WhatsAppDispatchBroker,
} from './expansion/provider-ports';

type ScopedRequest = Request & {
  user: VerifiedRequestUser;
  activeBranchId?: string;
  correlationId?: string;
};

const ALLOWED_DOC_CATEGORIES = new Set([
  'birth_certificate',
  'national_id',
  'transcript',
  'immunization',
  'transfer_letter',
  'photo',
  'other',
]);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  inquiry: ['assessment', 'rejected'],
  assessment: ['interview', 'inquiry', 'rejected'],
  interview: ['approved', 'assessment', 'rejected'],
  approved: ['enrolled', 'rejected'],
  enrolled: [],
  rejected: ['inquiry'],
};

const UPLOAD_ROOT = path.resolve(
  process.env.ADMISSIONS_UPLOAD_DIR || path.join(process.cwd(), 'uploads', 'admissions')
);

function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 25));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function buildBranchWhere(req: ScopedRequest) {
  if (req.activeBranchId) return { branchId: req.activeBranchId };
  return { branchId: { in: req.user.branchIds } };
}

function assertBranchAccess(req: ScopedRequest, branchId: string) {
  if (!req.user.branchIds.includes(branchId)) {
    throw new ForbiddenException('Branch access denied for this admission record.');
  }
}

function resolveConfinedPath(storageKey: string): string {
  const resolved = path.resolve(UPLOAD_ROOT, storageKey);
  if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new BadRequestException('Invalid storage path.');
  }
  return resolved;
}

@ApiTags('Admissions & Review Workflow')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('admissions')
export class AdmissionsController {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(MESSAGING_PORT) private readonly messaging?: MessagingProviderPort,
    @Optional() @Inject(WEBHOOK_DELIVERY_BROKER) private readonly webhookBroker?: WebhookDeliveryBroker,
    @Optional() @Inject(WHATSAPP_DISPATCH_BROKER) private readonly whatsappBroker?: WhatsAppDispatchBroker
  ) {}

  @Get()
  @RequirePermissions('admissions.read')
  async list(@Query() query: Record<string, unknown>, @Req() req: ScopedRequest) {
    const { page, pageSize, skip } = parsePagination(query);
    const branchWhere = buildBranchWhere(req);
    const stage = typeof query.stage === 'string' && query.stage !== 'all' ? query.stage : undefined;
    const search = typeof query.search === 'string' ? query.search.trim() : '';

    const where = {
      ...branchWhere,
      ...(stage ? { stage } : {}),
      ...(search
        ? {
            OR: [
              { applicantNo: { contains: search, mode: 'insensitive' as const } },
              { studentNameEn: { contains: search, mode: 'insensitive' as const } },
              { studentNameAr: { contains: search, mode: 'insensitive' as const } },
              { guardianPhone: { contains: search } },
            ],
          }
        : {}),
    };

    const [items, totalItems] = await Promise.all([
      this.prisma.admission.findMany({
        where,
        include: {
          targetGrade: true,
          documents: { orderBy: { createdAt: 'desc' } },
          guardians: { include: { guardian: true } },
          reviewLogs: { orderBy: { createdAt: 'desc' }, take: 20 },
        },
        orderBy: { submittedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.admission.count({ where }),
    ]);

    return {
      success: true,
      data: items,
      meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
      correlationId: req.correlationId,
    };
  }

  @Get('guardians/search')
  @RequirePermissions('admissions.read')
  async searchGuardians(@Query('q') q: string | undefined, @Req() req: ScopedRequest) {
    const term = (q || '').trim();
    const where = {
      tenantId: req.user.tenantId,
      students: { some: { student: { branchId: { in: req.user.branchIds } } } },
      ...(term
        ? {
            OR: [
              { fullNameEn: { contains: term, mode: 'insensitive' as const } },
              { fullNameAr: { contains: term, mode: 'insensitive' as const } },
              { phone: { contains: term } },
              { email: { contains: term, mode: 'insensitive' as const } },
              { nationalId: { contains: term } },
            ],
          }
        : {}),
    };
    const guardians = await this.prisma.guardian.findMany({
      where,
      include: {
        students: { include: { student: { select: { id: true, studentNo: true, firstNameEn: true, lastNameEn: true, fullNameAr: true } } } },
      },
      take: 25,
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: guardians, correlationId: req.correlationId };
  }

  @Get(':id')
  @RequirePermissions('admissions.read')
  async getOne(@Param('id') id: string, @Req() req: ScopedRequest) {
    const admission = await this.prisma.admission.findFirst({
      where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId),
      include: {
        branch: true,
        targetGrade: true,
        documents: { orderBy: { createdAt: 'desc' } },
        guardians: { include: { guardian: true } },
        reviewLogs: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);
    return { success: true, data: admission, correlationId: req.correlationId };
  }

  @Post()
  @RequirePermissions('admissions.write')
  async create(
    @Body()
    body: {
      branchId: string;
      targetGradeId: string;
      studentNameEn: string;
      studentNameAr: string;
      gender?: string;
      dateOfBirth?: string;
      nationality?: string;
      previousSchool?: string;
      guardianNameEn: string;
      guardianNameAr: string;
      guardianPhone: string;
      guardianEmail?: string;
      guardianRelationship?: string;
      existingGuardianId?: string;
      applicationFee?: number;
      notes?: string;
    },
    @Req() req: ScopedRequest
  ) {
    if (!body.studentNameEn?.trim() || !body.studentNameAr?.trim() || !body.branchId || !body.targetGradeId) {
      throw new BadRequestException('Required applicant fields are missing.');
    }
    assertBranchAccess(req, body.branchId);

    const applicantNo = `ADM-${new Date().getFullYear().toString().slice(-2)}-${randomUUID().slice(0, 6).toUpperCase()}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const admission = await tx.admission.create({
        data: {
          applicantNo,
          branchId: body.branchId,
          targetGradeId: body.targetGradeId,
          studentNameEn: body.studentNameEn.trim(),
          studentNameAr: body.studentNameAr.trim(),
          gender: body.gender === 'female' ? 'female' : 'male',
          dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
          nationality: (body.nationality || '').trim(),
          previousSchool: (body.previousSchool || '').trim(),
          guardianNameEn: body.guardianNameEn.trim(),
          guardianNameAr: body.guardianNameAr.trim(),
          guardianPhone: body.guardianPhone.trim(),
          guardianEmail: (body.guardianEmail || '').trim(),
          applicationFee: Number.isFinite(Number(body.applicationFee)) ? Math.max(0, Number(body.applicationFee)) : 0,
          notes: (body.notes || '').trim(),
          stage: 'inquiry',
        },
      });

      if (body.existingGuardianId) {
        const guardian = await tx.guardian.findFirst(buildGuardianTenantScope(body.existingGuardianId, req.user.tenantId));
        if (!guardian) throw new BadRequestException('Selected guardian does not exist.');
        await tx.admissionGuardian.create({
          data: {
            admissionId: admission.id,
            guardianId: guardian.id,
            relationship: body.guardianRelationship || 'father',
            isPrimary: true,
            pickupAuthorized: true,
          },
        });
      }

      await tx.admissionReviewLog.create({
        data: {
          admissionId: admission.id,
          actorUserId: req.user.sub,
          actorName: req.user.displayName || req.user.email,
          action: 'submitted',
          toStage: 'inquiry',
          comment: 'Application created via admission desk.',
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: req.user.sub,
          branchId: admission.branchId,
          action: 'CREATE_ADMISSION',
          module: 'admissions',
          entityType: 'Admission',
          entityId: admission.id,
          correlationId: req.correlationId,
        },
      });

      return admission;
    });

    return { success: true, data: created, correlationId: req.correlationId };
  }

  @Patch(':id')
  @RequirePermissions('admissions.write')
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      studentNameEn?: string;
      studentNameAr?: string;
      gender?: string;
      dateOfBirth?: string | null;
      nationality?: string;
      previousSchool?: string;
      assessmentScore?: number | null;
      interviewDate?: string | null;
      interviewNotes?: string;
      notes?: string;
    },
    @Req() req: ScopedRequest
  ) {
    const existing = await this.prisma.admission.findFirst({ where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!existing) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, existing.branchId);

    const score =
      body.assessmentScore === null
        ? null
        : body.assessmentScore !== undefined
          ? Math.max(0, Math.min(100, Number(body.assessmentScore)))
          : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.admission.update({
        where: { id },
        data: {
          ...(body.studentNameEn !== undefined ? { studentNameEn: body.studentNameEn.trim() } : {}),
          ...(body.studentNameAr !== undefined ? { studentNameAr: body.studentNameAr.trim() } : {}),
          ...(body.gender !== undefined ? { gender: body.gender === 'female' ? 'female' : 'male' } : {}),
          ...(body.dateOfBirth !== undefined
            ? { dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null }
            : {}),
          ...(body.nationality !== undefined ? { nationality: body.nationality.trim() } : {}),
          ...(body.previousSchool !== undefined ? { previousSchool: body.previousSchool.trim() } : {}),
          ...(score !== undefined && (score === null || Number.isFinite(score)) ? { assessmentScore: score } : {}),
          ...(body.interviewDate !== undefined
            ? { interviewDate: body.interviewDate ? new Date(body.interviewDate) : null }
            : {}),
          ...(body.interviewNotes !== undefined ? { interviewNotes: body.interviewNotes.trim() } : {}),
          ...(body.notes !== undefined ? { notes: body.notes.trim() } : {}),
        },
      });

      if (score !== undefined) {
        await tx.admissionReviewLog.create({
          data: {
            admissionId: id,
            actorUserId: req.user.sub,
            actorName: req.user.displayName || req.user.email,
            action: 'score_updated',
            comment: score === null ? 'Assessment score cleared.' : `Assessment score updated to ${score}%.`,
          },
        });
      }

      return record;
    });

    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Post(':id/review')
  @RequirePermissions('admissions.approve')
  async reviewDecision(
    @Param('id') id: string,
    @Body()
    body: {
      nextStage: string;
      comment: string;
      decisionReason?: string;
      assessmentScore?: number | null;
      interviewDate?: string | null;
      interviewNotes?: string;
    },
    @Req() req: ScopedRequest
  ) {
    const admission = await this.prisma.admission.findFirst({
      where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId),
      include: { documents: true, guardians: true },
    });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    const allowedTargets = ALLOWED_TRANSITIONS[admission.stage] || [];
    if (!allowedTargets.includes(body.nextStage)) {
      throw new BadRequestException(`Cannot transition from "${admission.stage}" to "${body.nextStage}".`);
    }
    if ((body.nextStage === 'rejected' || body.nextStage === 'inquiry') && !body.comment?.trim()) {
      throw new BadRequestException('Reviewer comment is required for rejection or reopening.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const action =
        body.nextStage === 'approved'
          ? 'decision_approved'
          : body.nextStage === 'rejected'
            ? 'decision_rejected'
            : 'stage_changed';

      const record = await tx.admission.update({
        where: { id },
        data: {
          stage: body.nextStage,
          decisionReason: (body.decisionReason || body.comment || '').trim(),
          ...(body.assessmentScore !== undefined
            ? {
                assessmentScore:
                  body.assessmentScore === null ? null : Math.max(0, Math.min(100, Number(body.assessmentScore))),
              }
            : {}),
          ...(body.interviewDate !== undefined
            ? { interviewDate: body.interviewDate ? new Date(body.interviewDate) : null }
            : {}),
          ...(body.interviewNotes !== undefined ? { interviewNotes: body.interviewNotes.trim() } : {}),
        },
      });

      await tx.admissionReviewLog.create({
        data: {
          admissionId: id,
          actorUserId: req.user.sub,
          actorName: req.user.displayName || req.user.email,
          action,
          fromStage: admission.stage,
          toStage: body.nextStage,
          comment: (body.comment || `Moved to ${body.nextStage}`).trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: req.user.sub,
          branchId: admission.branchId,
          action: action.toUpperCase(),
          module: 'admissions',
          entityType: 'Admission',
          entityId: id,
          correlationId: req.correlationId,
          beforeJson: { stage: admission.stage },
          afterJson: { stage: body.nextStage },
        },
      });

      return record;
    });

    if (this.messaging) {
      const recipientRef = admission.guardianPhone || `applicant:${admission.applicantNo}`;
      const bodyPreview = `Admission ${admission.applicantNo} for ${admission.studentNameEn} moved from ${admission.stage} to ${body.nextStage}.`;
      const dispatch = await this.messaging.sendTemplateMessage({
        tenantId: req.user.tenantId,
        branchId: admission.branchId,
        channel: 'whatsapp',
        templateCode: 'admission_status_update',
        recipientRef,
        bodyPreview,
        triggerEvent: 'admission.status_changed',
      });
      this.whatsappBroker?.record(req.user.tenantId, {
        templateCode: 'admission_status_update',
        recipientLabel: recipientRef,
        bodyPreview,
        status: dispatch.deliveryStatus,
        providerMode: dispatch.providerMode,
        externalMessageId: dispatch.externalMessageId,
        lastError: dispatch.errorMessage,
        triggerEvent: 'admission.status_changed',
      });
      await this.prisma.messageDispatchLog.create({
        data: {
          tenantId: req.user.tenantId,
          branchId: admission.branchId,
          channel: 'whatsapp',
          templateCode: 'admission_status_update',
          recipientRef,
          providerMode: dispatch.providerMode,
          deliveryStatus: dispatch.deliveryStatus,
          payloadSummary: bodyPreview,
        },
      }).catch(() => undefined);
    }

    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Post(':id/documents')
  @RequirePermissions('admissions.write')
  async uploadDocument(
    @Param('id') id: string,
    @Body()
    body: {
      category: string;
      title: string;
      fileName: string;
      mimeType: string;
      contentBase64: string;
    },
    @Req() req: ScopedRequest
  ) {
    const admission = await this.prisma.admission.findFirst({ where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    const category = ALLOWED_DOC_CATEGORIES.has(body.category) ? body.category : 'other';
    const mimeType = (body.mimeType || '').toLowerCase().trim();
    const base64Clean = (body.contentBase64 || '').replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64Clean, 'base64');

    let cleanName = '';
    let sha256Hash = '';
    let ext = '.pdf';
    try {
      const checked = validateBinaryUpload({
        fileName: body.fileName || 'document.pdf',
        mimeType,
        buffer,
        maxBytes: MAX_FILE_BYTES,
      });
      cleanName = checked.cleanFileName;
      ext = checked.ext;
      sha256Hash = checked.sha256Hash;
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Invalid file upload.');
    }

    const storageKey = buildTenantStorageKey('default', 'admissions', admission.id, ext);
    const targetPath = resolveConfinedPath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    const doc = await this.prisma.$transaction(async (tx) => {
      const created = await tx.admissionDocument.create({
        data: {
          admissionId: id,
          category,
          title: (body.title || cleanName).trim().slice(0, 140),
          fileName: cleanName,
          mimeType,
          sizeBytes: buffer.length,
          storageKey,
          sha256Hash,
          status: 'pending',
          uploadedByUserId: req.user.sub,
        },
      });

      await tx.admissionReviewLog.create({
        data: {
          admissionId: id,
          actorUserId: req.user.sub,
          actorName: req.user.displayName || req.user.email,
          action: 'document_uploaded',
          comment: `Uploaded ${created.title} (${created.category}).`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: req.user.sub,
          branchId: admission.branchId,
          action: 'UPLOAD_ADMISSION_DOC',
          module: 'admissions',
          entityType: 'AdmissionDocument',
          entityId: created.id,
          correlationId: req.correlationId,
        },
      });

      return created;
    });

    return { success: true, data: doc, correlationId: req.correlationId };
  }

  @Patch(':id/documents/:docId')
  @RequirePermissions('admissions.approve')
  async reviewDocument(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Body() body: { status: 'verified' | 'rejected'; reviewNote?: string },
    @Req() req: ScopedRequest
  ) {
    const admission = await this.prisma.admission.findFirst({ where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    if (body.status !== 'verified' && body.status !== 'rejected') {
      throw new BadRequestException('Status must be verified or rejected.');
    }
    if (body.status === 'rejected' && !body.reviewNote?.trim()) {
      throw new BadRequestException('A review note is required when rejecting a document.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const doc = await tx.admissionDocument.update({
        where: { id: docId, admissionId: id },
        data: {
          status: body.status,
          reviewNote: (body.reviewNote || '').trim(),
          reviewedByUserId: req.user.sub,
          reviewedAt: new Date(),
        },
      });

      await tx.admissionReviewLog.create({
        data: {
          admissionId: id,
          actorUserId: req.user.sub,
          actorName: req.user.displayName || req.user.email,
          action: body.status === 'verified' ? 'document_verified' : 'document_rejected',
          comment:
            body.status === 'verified'
              ? `Verified document: ${doc.title}.`
              : `Rejected document "${doc.title}": ${doc.reviewNote}`,
        },
      });

      return doc;
    });

    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Get(':id/documents/:docId/download')
  @RequirePermissions('admissions.read')
  async downloadDocument(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Req() req: ScopedRequest,
    @Res() res: Response
  ) {
    const admission = await this.prisma.admission.findFirst({ where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    const doc = await this.prisma.admissionDocument.findFirst({
      where: { id: docId, admissionId: id },
    });
    if (!doc) throw new NotFoundException('Document not found.');

    const targetPath = resolveConfinedPath(doc.storageKey);
    const buffer = await fs.readFile(targetPath);

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizeUploadFilename(doc.fileName)}"`);
    res.send(buffer);
  }

  @Delete(':id/documents/:docId')
  @RequirePermissions('admissions.write')
  async deleteDocument(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Req() req: ScopedRequest
  ) {
    const admission = await this.prisma.admission.findFirst({ where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    const doc = await this.prisma.admissionDocument.findFirst({
      where: { id: docId, admissionId: id },
    });
    if (!doc) throw new NotFoundException('Document not found.');

    const deleted = await this.prisma.admissionDocument.deleteMany({ where: { id: docId, admissionId: id } });
    if (deleted.count === 0) throw new NotFoundException('Document not found.');
    const targetPath = resolveConfinedPath(doc.storageKey);
    await fs.unlink(targetPath).catch(() => undefined);

    return { success: true, data: { deleted: true, id: docId }, correlationId: req.correlationId };
  }

  @Post(':id/guardians')
  @RequirePermissions('admissions.write')
  async linkGuardian(
    @Param('id') id: string,
    @Body()
    body: {
      guardianId?: string;
      relationship: string;
      isPrimary?: boolean;
      pickupAuthorized?: boolean;
      newGuardian?: {
        fullNameEn: string;
        fullNameAr: string;
        phone: string;
        email?: string;
        nationalId?: string;
        occupation?: string;
        emergencyFlag?: boolean;
      };
    },
    @Req() req: ScopedRequest
  ) {
    const admission = await this.prisma.admission.findFirst({
      where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId),
      include: { guardians: true },
    });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    const result = await this.prisma.$transaction(async (tx) => {
      let targetGuardianId = body.guardianId;
      let guardianName = '';

      if (!targetGuardianId) {
        if (!body.newGuardian?.fullNameEn?.trim() || !body.newGuardian?.fullNameAr?.trim() || !body.newGuardian?.phone?.trim()) {
          throw new BadRequestException('Select an existing guardian or provide complete new guardian details.');
        }
        const created = await tx.guardian.create({
          data: {
            tenantId: req.user.tenantId,
            fullNameEn: body.newGuardian.fullNameEn.trim(),
            fullNameAr: body.newGuardian.fullNameAr.trim(),
            phone: body.newGuardian.phone.trim(),
            email: body.newGuardian.email?.trim() || null,
            nationalId: body.newGuardian.nationalId?.trim() || null,
            occupation: body.newGuardian.occupation?.trim() || null,
            emergencyFlag: Boolean(body.newGuardian.emergencyFlag),
          },
        });
        targetGuardianId = created.id;
        guardianName = created.fullNameEn;
      } else {
        const existingGuardian = await tx.guardian.findFirst({ where: { id: targetGuardianId, tenantId: req.user.tenantId } });
        if (!existingGuardian) throw new NotFoundException('Guardian not found.');
        guardianName = existingGuardian.fullNameEn;
      }

      const makePrimary = Boolean(body.isPrimary) || admission.guardians.length === 0;
      if (makePrimary) {
        await tx.admissionGuardian.updateMany({
          where: { admissionId: id },
          data: { isPrimary: false },
        });
      }

      const link = await tx.admissionGuardian.upsert({
        where: { admissionId_guardianId: { admissionId: id, guardianId: targetGuardianId } },
        update: {
          relationship: body.relationship || 'father',
          isPrimary: makePrimary,
          pickupAuthorized: body.pickupAuthorized ?? true,
        },
        create: {
          admissionId: id,
          guardianId: targetGuardianId,
          relationship: body.relationship || 'father',
          isPrimary: makePrimary,
          pickupAuthorized: body.pickupAuthorized ?? true,
        },
        include: { guardian: true },
      });

      await tx.admissionReviewLog.create({
        data: {
          admissionId: id,
          actorUserId: req.user.sub,
          actorName: req.user.displayName || req.user.email,
          action: 'guardian_linked',
          comment: `Linked guardian ${guardianName} (${body.relationship || 'father'}).`,
        },
      });

      return link;
    });

    return { success: true, data: result, correlationId: req.correlationId };
  }

  @Delete(':id/guardians/:guardianId')
  @RequirePermissions('admissions.write')
  async unlinkGuardian(
    @Param('id') id: string,
    @Param('guardianId') guardianId: string,
    @Req() req: ScopedRequest
  ) {
    const admission = await this.prisma.admission.findFirst({ where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    await this.prisma.$transaction(async (tx) => {
      await tx.admissionGuardian.delete({
        where: { admissionId_guardianId: { admissionId: id, guardianId } },
      });

      const remaining = await tx.admissionGuardian.findMany({ where: { admissionId: id } });
      if (remaining.length > 0 && !remaining.some((g) => g.isPrimary)) {
        await tx.admissionGuardian.update({
          where: { admissionId_guardianId: { admissionId: id, guardianId: remaining[0].guardianId } },
          data: { isPrimary: true },
        });
      }

      await tx.admissionReviewLog.create({
        data: {
          admissionId: id,
          actorUserId: req.user.sub,
          actorName: req.user.displayName || req.user.email,
          action: 'guardian_unlinked',
          comment: `Unlinked guardian ${guardianId}.`,
        },
      });
    });

    return { success: true, data: { unlinked: true, guardianId }, correlationId: req.correlationId };
  }

  @Post(':id/enroll')
  @RequirePermissions('admissions.approve')
  async enroll(
    @Param('id') id: string,
    @Body() body: { sectionId?: string },
    @Req() req: ScopedRequest
  ) {
    const admission = await this.prisma.admission.findFirst({
      where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId),
      include: { documents: true, guardians: true },
    });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    if (admission.stage !== 'approved') {
      throw new BadRequestException('Only approved applications can be enrolled.');
    }

    const parts = admission.studentNameEn.trim().split(/\s+/);
    const firstNameEn = parts[0] || admission.studentNameEn;
    const lastNameEn = parts.slice(1).join(' ') || firstNameEn;
    const studentNo = `MNR-${new Date().getFullYear().toString().slice(-2)}-${randomUUID().slice(0, 5).toUpperCase()}`;

    const enrolled = await this.prisma.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          studentNo,
          branchId: admission.branchId,
          firstNameEn,
          lastNameEn,
          fullNameAr: admission.studentNameAr,
          gender: admission.gender,
          dateOfBirth: admission.dateOfBirth || new Date('2012-01-01'),
          enrolledDate: new Date(),
          status: 'active',
        },
      });

      for (const link of admission.guardians) {
        await tx.studentGuardian.create({
          data: {
            studentId: student.id,
            guardianId: link.guardianId,
            relationship: link.relationship,
            isPrimary: link.isPrimary,
            pickupAuthorized: link.pickupAuthorized,
          },
        });
      }

      for (const doc of admission.documents.filter((d) => d.status === 'verified')) {
        await tx.studentDocument.create({
          data: {
            studentId: student.id,
            title: doc.title,
            category: doc.category,
            mimeType: doc.mimeType,
            sizeBytes: doc.sizeBytes,
            storageKey: doc.storageKey,
            sha256Hash: doc.sha256Hash,
            restricted: doc.category === 'national_id' || doc.category === 'immunization',
          },
        });
      }

      if (body.sectionId) {
        const currentYear = await tx.academicYear.findFirst({ where: { isCurrent: true } });
        if (currentYear) {
          await tx.enrollment.create({
            data: {
              studentId: student.id,
              branchId: admission.branchId,
              academicYearId: currentYear.id,
              sectionId: body.sectionId,
              status: 'enrolled',
            },
          });
        }
      }

      const feeStructure = await tx.feeStructure.findFirst({
        where: { branchId: admission.branchId, gradeLevelId: admission.targetGradeId },
      });
      if (feeStructure) {
        const guardianIds = admission.guardians.map((g) => g.guardianId);
        const siblingCount = guardianIds.length > 0
          ? await tx.studentGuardian.count({
              where: { guardianId: { in: guardianIds }, studentId: { not: student.id } },
            })
          : 0;
        const subtotal = Number(feeStructure.amount);
        const discount = siblingCount > 0 ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
        const totalAmount = Math.max(0, subtotal - discount);
        const dueDate = new Date(Date.now() + 30 * 86_400_000);
        await tx.studentInvoice.create({
          data: {
            invoiceNo: `INV-${new Date().getFullYear()}-${randomUUID().slice(0, 5).toUpperCase()}`,
            branchId: admission.branchId,
            studentId: student.id,
            dueDate,
            subtotal,
            discount,
            totalAmount,
            paidAmount: 0,
            status: 'unpaid',
            lines: {
              create: [{
                category: feeStructure.category,
                description: feeStructure.nameEn,
                quantity: 1,
                unitPrice: subtotal,
                lineTotal: subtotal,
              }],
            },
          },
        });
      }

      await tx.admission.update({
        where: { id },
        data: { stage: 'enrolled', enrolledStudentId: student.id },
      });

      await tx.admissionReviewLog.create({
        data: {
          admissionId: id,
          actorUserId: req.user.sub,
          actorName: req.user.displayName || req.user.email,
          action: 'enrolled',
          fromStage: 'approved',
          toStage: 'enrolled',
          comment: `Enrolled as student ${studentNo} with ${admission.guardians.length} linked guardians.`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: req.user.sub,
          branchId: admission.branchId,
          action: 'ENROLL_ADMISSION',
          module: 'admissions',
          entityType: 'Student',
          entityId: student.id,
          correlationId: req.correlationId,
        },
      });

      return student;
    });

    if (this.messaging) {
      const recipientRef = admission.guardianPhone || `student:${enrolled.studentNo}`;
      const bodyPreview = `Welcome to Manara! ${admission.studentNameEn} is enrolled as ${enrolled.studentNo}.`;
      const dispatch = await this.messaging.sendTemplateMessage({
        tenantId: req.user.tenantId,
        branchId: admission.branchId,
        channel: 'whatsapp',
        templateCode: 'admission_status_update',
        recipientRef,
        bodyPreview,
        triggerEvent: 'student.enrolled',
      });
      this.whatsappBroker?.record(req.user.tenantId, {
        templateCode: 'admission_status_update',
        recipientLabel: recipientRef,
        bodyPreview,
        status: dispatch.deliveryStatus,
        providerMode: dispatch.providerMode,
        externalMessageId: dispatch.externalMessageId,
        lastError: dispatch.errorMessage,
        triggerEvent: 'student.enrolled',
      });
      await this.prisma.messageDispatchLog.create({
        data: {
          tenantId: req.user.tenantId,
          branchId: admission.branchId,
          channel: 'whatsapp',
          templateCode: 'admission_status_update',
          recipientRef,
          providerMode: dispatch.providerMode,
          deliveryStatus: dispatch.deliveryStatus,
          payloadSummary: bodyPreview,
        },
      }).catch(() => undefined);
    }
    this.webhookBroker?.dispatchOrSimulate(req.user.tenantId, {
      eventType: 'student.enrolled',
      summary: `${admission.studentNameEn} enrolled as ${enrolled.studentNo}`,
      forceFail: false,
      data: { admissionId: admission.id, studentId: enrolled.id, studentNo: enrolled.studentNo },
    });

    return { success: true, data: enrolled, correlationId: req.correlationId };
  }

  @Delete(':id')
  @RequirePermissions('admissions.approve')
  async remove(@Param('id') id: string, @Req() req: ScopedRequest) {
    const admission = await this.prisma.admission.findFirst({ where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!admission) throw new NotFoundException('Admission application not found.');
    assertBranchAccess(req, admission.branchId);

    const deleted = await this.prisma.admission.deleteMany({
      where: buildAdmissionBranchScope(id, req.user.branchIds, req.activeBranchId),
    });
    if (deleted.count === 0) throw new NotFoundException('Admission application not found.');
    await this.prisma.auditLog.create({
      data: {
        actorUserId: req.user.sub,
        branchId: admission.branchId,
        action: 'DELETE_ADMISSION',
        module: 'admissions',
        entityType: 'Admission',
        entityId: id,
        correlationId: req.correlationId,
      },
    });
    return { success: true, data: { deleted: true, id }, correlationId: req.correlationId };
  }
}
