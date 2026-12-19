import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { BranchScopeGuard, JwtAuthGuard, PermissionsGuard, type VerifiedRequestUser } from '../common/guards/auth.guards';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

type ScopedRequest = Request & { user: VerifiedRequestUser; activeBranchId?: string; correlationId?: string };

function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 25));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function buildBranchWhere(req: ScopedRequest, branchField = 'branchId') {
  if (req.activeBranchId) return { [branchField]: req.activeBranchId };
  if (req.user.role !== 'super_admin' && req.user.branchIds.length > 0) {
    return { [branchField]: { in: req.user.branchIds } };
  }
  return {};
}

@ApiTags('Access Control & Navigation')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('access-control')
export class AccessControlController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('navigation')
  async getNavigation(@Req() req: ScopedRequest) {
    const items = await this.prisma.navigationItem.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }],
    });
    const visible = items.filter((item) => {
      if (!item.requiredPermission) return true;
      if (req.user.role === 'super_admin') return true;
      return req.user.permissions.includes(item.requiredPermission);
    });
    return { success: true, data: visible, correlationId: req.correlationId };
  }

  @Get('roles')
  @RequirePermissions('settings.read')
  async listRoles(@Req() req: ScopedRequest) {
    const roles = await this.prisma.role.findMany({
      include: { permissions: { include: { permission: true } } },
    });
    return { success: true, data: roles, correlationId: req.correlationId };
  }

  @Get('audit-logs')
  @RequirePermissions('settings.read')
  async listAuditLogs(@Query() query: Record<string, unknown>, @Req() req: ScopedRequest) {
    const { page, pageSize, skip } = parsePagination(query);
    const where = buildBranchWhere(req);
    const [items, totalItems] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
      this.prisma.auditLog.count({ where }),
    ]);
    return {
      success: true,
      data: items,
      meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
      correlationId: req.correlationId,
    };
  }
}

@ApiTags('Organization & Branches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('organization')
export class OrganizationController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getProfile(@Req() req: ScopedRequest) {
    const org = await this.prisma.organization.findFirst({ include: { settings: true, branches: true } });
    return { success: true, data: org, correlationId: req.correlationId };
  }

  @Patch(':id')
  @RequirePermissions('organization.write')
  async update(@Param('id') id: string, @Body() body: { nameEn?: string; nameAr?: string; email?: string; phone?: string; defaultCurrency?: string }, @Req() req: ScopedRequest) {
    const updated = await this.prisma.organization.update({ where: { id }, data: body });
    await this.prisma.auditLog.create({
      data: { actorUserId: req.user.sub, action: 'UPDATE_ORG', module: 'organization', entityType: 'Organization', entityId: id, correlationId: req.correlationId },
    });
    return { success: true, data: updated, correlationId: req.correlationId };
  }
}

@ApiTags('Branches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('branches')
export class BranchesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Req() req: ScopedRequest) {
    const where = req.user.role === 'super_admin' ? {} : { id: { in: req.user.branchIds } };
    const data = await this.prisma.branch.findMany({ where, include: { settings: true }, orderBy: { code: 'asc' } });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post()
  @RequirePermissions('branches.write')
  async create(@Body() body: { organizationId: string; code: string; nameEn: string; nameAr: string; cityEn: string; cityAr: string; capacity?: number }, @Req() req: ScopedRequest) {
    const branch = await this.prisma.branch.create({ data: { ...body, capacity: body.capacity ?? 600 } });
    await this.prisma.auditLog.create({
      data: { actorUserId: req.user.sub, branchId: branch.id, action: 'CREATE_BRANCH', module: 'branches', entityType: 'Branch', entityId: branch.id, correlationId: req.correlationId },
    });
    return { success: true, data: branch, correlationId: req.correlationId };
  }
}

@ApiTags('Students & Admissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('students')
export class StudentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('students.read')
  async list(@Query() query: Record<string, unknown>, @Req() req: ScopedRequest) {
    const { page, pageSize, skip } = parsePagination(query);
    const where = buildBranchWhere(req);
    const [data, totalItems] = await Promise.all([
      this.prisma.student.findMany({ where, include: { guardians: { include: { guardian: true } } }, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
      this.prisma.student.count({ where }),
    ]);
    return { success: true, data, meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) }, correlationId: req.correlationId };
  }

  @Post(':id/transfer')
  @RequirePermissions('students.approve')
  async transferBranch(@Param('id') id: string, @Body() body: { toBranchId: string; reason?: string }, @Req() req: ScopedRequest) {
    const student = await this.prisma.student.findUniqueOrThrow({ where: { id } });
    if (student.branchId === body.toBranchId) throw new BadRequestException('Target branch must differ from current branch.');

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.studentTransfer.create({
        data: { studentId: id, fromBranchId: student.branchId, toBranchId: body.toBranchId, reason: body.reason || '' },
      });
      const res = await tx.student.update({ where: { id }, data: { branchId: body.toBranchId } });
      await tx.auditLog.create({
        data: { actorUserId: req.user.sub, branchId: body.toBranchId, action: 'TRANSFER_STUDENT', module: 'students', entityType: 'Student', entityId: id, correlationId: req.correlationId },
      });
      return res;
    });
    return { success: true, data: updated, correlationId: req.correlationId };
  }
}

@ApiTags('Academics, Timetables, Attendance & Exams')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('academics')
export class AcademicsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('structure')
  @RequirePermissions('academics.read')
  async structure(@Req() req: ScopedRequest) {
    const [stages, subjects, years] = await Promise.all([
      this.prisma.educationStage.findMany({ include: { gradeLevels: { orderBy: { sequenceOrder: 'asc' } } }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.subject.findMany({ orderBy: { code: 'asc' } }),
      this.prisma.academicYear.findMany({ include: { terms: true }, orderBy: { startDate: 'desc' } }),
    ]);
    return { success: true, data: { stages, subjects, years }, correlationId: req.correlationId };
  }

  @Get('timetables')
  @RequirePermissions('academics.read')
  async timetables(@Req() req: ScopedRequest) {
    const data = await this.prisma.timetable.findMany({
      where: buildBranchWhere(req),
      include: { section: true, subject: true, teacher: { include: { employee: true } }, classRoom: true },
    });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Get('attendance')
  @RequirePermissions('attendance.read')
  async attendance(@Query() query: Record<string, unknown>, @Req() req: ScopedRequest) {
    const { page, pageSize, skip } = parsePagination(query);
    const data = await this.prisma.attendance.findMany({ where: buildBranchWhere(req), skip, take: pageSize, orderBy: { date: 'desc' } });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Get('examinations')
  @RequirePermissions('examinations.read')
  async examinations(@Req() req: ScopedRequest) {
    const data = await this.prisma.examination.findMany({ where: buildBranchWhere(req), include: { assessments: { include: { subject: true } } }, orderBy: { examDate: 'asc' } });
    return { success: true, data, correlationId: req.correlationId };
  }
}

@ApiTags('Finance, Payments & Accounting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('invoices')
  @RequirePermissions('finance.read')
  async listInvoices(@Query() query: Record<string, unknown>, @Req() req: ScopedRequest) {
    const { page, pageSize, skip } = parsePagination(query);
    const where = buildBranchWhere(req);
    const [data, totalItems] = await Promise.all([
      this.prisma.studentInvoice.findMany({ where, include: { lines: true, allocations: true }, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
      this.prisma.studentInvoice.count({ where }),
    ]);
    return { success: true, data, meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) }, correlationId: req.correlationId };
  }

  @Get('ledger')
  @RequirePermissions('accounting.read')
  async ledger(@Req() req: ScopedRequest) {
    const [accounts, entries] = await Promise.all([
      this.prisma.account.findMany({ orderBy: { code: 'asc' } }),
      this.prisma.journalEntry.findMany({ include: { lines: { include: { account: true } } }, orderBy: { entryDate: 'desc' }, take: 50 }),
    ]);
    return { success: true, data: { accounts, entries }, correlationId: req.correlationId };
  }

  @Post('journal-entries')
  @RequirePermissions('accounting.write')
  async postJournal(
    @Body() body: { reference: string; descriptionEn: string; descriptionAr: string; entryDate: string; lines: Array<{ accountId: string; branchId: string; debit: number; credit: number; memo?: string }> },
    @Req() req: ScopedRequest
  ) {
    const totalDebit = body.lines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const totalCredit = body.lines.reduce((s, l) => s + Number(l.credit || 0), 0);
    if (body.lines.length < 2 || totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.009) {
      throw new BadRequestException('Journal entry must be balanced with at least two lines.');
    }
    const entry = await this.prisma.$transaction(async (tx) => {
      const created = await tx.journalEntry.create({
        data: {
          entryNo: `JE-${Date.now()}`,
          reference: body.reference,
          sourceModule: 'accounting',
          descriptionEn: body.descriptionEn,
          descriptionAr: body.descriptionAr,
          entryDate: new Date(body.entryDate),
          lines: { create: body.lines },
        },
        include: { lines: true },
      });
      await tx.auditLog.create({
        data: { actorUserId: req.user.sub, action: 'POST_JOURNAL', module: 'accounting', entityType: 'JournalEntry', entityId: created.id, correlationId: req.correlationId },
      });
      return created;
    });
    return { success: true, data: entry, correlationId: req.correlationId };
  }
}

@ApiTags('HR & Payroll')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('hr')
export class HrController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('employees')
  @RequirePermissions('hr.read')
  async listEmployees(@Req() req: ScopedRequest) {
    const data = await this.prisma.employee.findMany({ where: buildBranchWhere(req), include: { department: true, position: true, salaryStruct: true } });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Get('payrolls')
  @RequirePermissions('payroll.read')
  async listPayrolls(@Req() req: ScopedRequest) {
    const data = await this.prisma.payroll.findMany({ where: buildBranchWhere(req), include: { lines: { include: { payslip: true } } }, orderBy: { monthKey: 'desc' } });
    return { success: true, data, correlationId: req.correlationId };
  }
}

@ApiTags('Campus Operations (Library, Transport, Inventory, Procurement, Facilities)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('operations')
export class OperationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('library')
  @RequirePermissions('library.read')
  async library(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.libraryBook.findMany({ include: { copies: true } }), correlationId: req.correlationId };
  }

  @Get('transport')
  @RequirePermissions('transportation.read')
  async transport(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.transportRoute.findMany({ where: buildBranchWhere(req), include: { stops: true, vehicle: true } }), correlationId: req.correlationId };
  }

  @Get('inventory')
  @RequirePermissions('inventory.read')
  async inventory(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.inventoryItem.findMany({ orderBy: { sku: 'asc' } }), correlationId: req.correlationId };
  }

  @Get('procurement')
  @RequirePermissions('procurement.read')
  async procurement(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.purchaseOrder.findMany({ where: buildBranchWhere(req), include: { supplier: true, receipts: true } }), correlationId: req.correlationId };
  }

  @Get('facilities')
  @RequirePermissions('facilities.read')
  async facilities(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.facility.findMany({ where: buildBranchWhere(req), include: { bookings: true, maintenance: true } }), correlationId: req.correlationId };
  }
}

@ApiTags('Communication, Documents & Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('platform')
export class PlatformController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('announcements')
  async announcements(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.announcement.findMany({ orderBy: { publishedAt: 'desc' }, take: 50 }), correlationId: req.correlationId };
  }

  @Get('documents')
  @RequirePermissions('documents.read')
  async documents(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.document.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }), correlationId: req.correlationId };
  }

  @Delete('documents/:id')
  @RequirePermissions('documents.write')
  async deleteDocument(@Param('id') id: string, @Req() req: ScopedRequest) {
    await this.prisma.document.delete({ where: { id } });
    return { success: true, data: { deleted: true, id }, correlationId: req.correlationId };
  }

  @Get('reports/summary')
  @RequirePermissions('reports.read')
  async executiveSummary(@Req() req: ScopedRequest) {
    const where = buildBranchWhere(req);
    const [studentsCount, employeesCount, openMaintenance, overdueInvoices] = await Promise.all([
      this.prisma.student.count({ where }),
      this.prisma.employee.count({ where }),
      this.prisma.maintenanceRequest.count({ where: { ...where, status: { not: 'resolved' } } }),
      this.prisma.studentInvoice.count({ where: { ...where, status: 'overdue' } }),
    ]);
    return { success: true, data: { studentsCount, employeesCount, openMaintenance, overdueInvoices }, correlationId: req.correlationId };
  }
}
