import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards, BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { BranchScopeGuard, JwtAuthGuard, PermissionsGuard, type VerifiedRequestUser } from '../common/guards/auth.guards';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { buildInvoicePaymentCompareAndSet } from './finance-payment-invariants';
import { buildDocumentTenantScope } from './document-tenant-scope';
import { buildStudentBranchScope } from './student-tenant-scope';
import { buildInventoryItemBranchScope, buildLibraryBookBranchScope, buildPayrollLineBranchScope, buildAnnouncementBranchScope, buildMaintenanceBranchScope, buildTransportRouteBranchScope } from './operations-tenant-scope';

type ScopedRequest = Request & { user: VerifiedRequestUser; activeBranchId?: string; correlationId?: string };

function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 25));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function buildBranchWhere(req: ScopedRequest, branchField = 'branchId') {
  if (req.activeBranchId) return { [branchField]: req.activeBranchId };
  return { [branchField]: { in: req.user.branchIds } };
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
      where: { isActive: true, organization: { tenantId: req.user.tenantId } },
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
    const org = await this.prisma.organization.findFirst({ where: { tenantId: req.user.tenantId }, include: { settings: true, branches: { where: { id: { in: req.user.branchIds } } } } });
    return { success: true, data: org, correlationId: req.correlationId };
  }

  @Patch(':id')
  @RequirePermissions('organization.write')
  async update(@Param('id') id: string, @Body() body: { nameEn?: string; nameAr?: string; email?: string; phone?: string; defaultCurrency?: string }, @Req() req: ScopedRequest) {
    const current = await this.prisma.organization.findFirst({ where: { id, tenantId: req.user.tenantId }, select: { id: true } });
    if (!current) throw new BadRequestException('Organization not found in the active tenant.');
    const updated = await this.prisma.organization.update({ where: { id: current.id }, data: body });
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
    const where = { id: { in: req.user.branchIds } };
    const data = await this.prisma.branch.findMany({ where, include: { settings: true }, orderBy: { code: 'asc' } });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post()
  @RequirePermissions('branches.write')
  async create(@Body() body: { organizationId: string; code: string; nameEn: string; nameAr: string; cityEn: string; cityAr: string; capacity?: number }, @Req() req: ScopedRequest) {
    const organization = await this.prisma.organization.findFirst({ where: { id: body.organizationId, tenantId: req.user.tenantId }, select: { id: true } });
    if (!organization) throw new ForbiddenException('Branch organization is outside the active tenant.');
    const branch = await this.prisma.$transaction(async (tx) => {
      const created = await tx.branch.create({ data: { ...body, organizationId: organization.id, capacity: body.capacity ?? 600 } });
      const memberships = await tx.tenantMembership.findMany({
        where: { tenantId: req.user.tenantId, status: 'active', OR: [{ userId: req.user.sub }, { roleCodes: { has: 'super_admin' } }] },
        select: { id: true, userId: true, branchIds: true, defaultBranchId: true },
      });
      for (const membership of memberships) {
        if (!membership.branchIds.includes(created.id)) {
          await tx.tenantMembership.update({
            where: { id: membership.id },
            data: {
              branchIds: { push: created.id },
              ...(membership.defaultBranchId ? {} : { defaultBranchId: created.id }),
            },
          });
        }
        await tx.userBranch.upsert({
          where: { userId_branchId: { userId: membership.userId, branchId: created.id } },
          update: {},
          create: { userId: membership.userId, branchId: created.id, isDefault: !membership.defaultBranchId },
        });
      }
      return created;
    });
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
    const student = await this.prisma.student.findFirst({ where: buildStudentBranchScope(id, req.user.branchIds, req.activeBranchId) });
    if (!student) throw new NotFoundException('Student not found.');
    if (!req.user.branchIds.includes(student.branchId) || !req.user.branchIds.includes(body.toBranchId)) {
      throw new ForbiddenException('You must have access to both the source and destination branches to transfer a student.');
    }
    if (student.branchId === body.toBranchId) throw new BadRequestException('Target branch must differ from current branch.');

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.studentTransfer.create({
        data: { studentId: id, fromBranchId: student.branchId, toBranchId: body.toBranchId, reason: body.reason || '' },
      });
      const moved = await tx.student.updateMany({
        where: { id, branchId: student.branchId },
        data: { branchId: body.toBranchId },
      });
      if (moved.count === 0) throw new ConflictException('Student branch changed during transfer. Retry the operation.');
      const res = await tx.student.findUniqueOrThrow({ where: { id } });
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
      this.prisma.subject.findMany({ where: { organization: { tenantId: req.user.tenantId } }, orderBy: { code: 'asc' } }),
      this.prisma.academicYear.findMany({ where: { organization: { tenantId: req.user.tenantId } }, include: { terms: true }, orderBy: { startDate: 'desc' } }),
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

  @Get('teacher-workload')
  @RequirePermissions('academics.read')
  async teacherWorkload(@Query('branchId') branchId: string | undefined, @Req() req: ScopedRequest) {
    const selectedBranchId = branchId || req.activeBranchId;
    if (selectedBranchId && !req.user.branchIds.includes(selectedBranchId)) {
      throw new ForbiddenException('The selected branch is outside your permitted scope.');
    }
    const branchScope = selectedBranchId ? selectedBranchId : { in: req.user.branchIds };
    const teachers = await this.prisma.teacher.findMany({
      where: { employee: { status: 'active', branchId: branchScope } },
      include: { employee: { include: { department: true, position: true } } },
      orderBy: { employee: { fullNameEn: 'asc' } },
    });
    const counts = await this.prisma.timetable.groupBy({
      by: ['teacherId'],
      where: { branchId: branchScope, teacherId: { in: teachers.map((teacher) => teacher.id) } },
      _count: { _all: true },
    });
    const countByTeacher = new Map(counts.map((item) => [item.teacherId, item._count._all]));
    const data = teachers.map((teacher) => ({
      id: teacher.id,
      employeeId: teacher.employeeId,
      employeeNo: teacher.employee.employeeNo,
      branchId: teacher.employee.branchId,
      nameEn: teacher.employee.fullNameEn,
      nameAr: teacher.employee.fullNameAr,
      departmentEn: teacher.employee.department.nameEn,
      departmentAr: teacher.employee.department.nameAr,
      positionEn: teacher.employee.position.titleEn,
      positionAr: teacher.employee.position.titleAr,
      weeklyPeriods: countByTeacher.get(teacher.id) ?? 0,
      maxWeeklyLoad: teacher.maxWeeklyLoad,
      loadExceeded: (countByTeacher.get(teacher.id) ?? 0) > teacher.maxWeeklyLoad,
    }));
    return { success: true, data, correlationId: req.correlationId };
  }

  @Patch('teachers/:id/workload')
  @RequirePermissions('academics.write')
  async updateTeacherWorkload(@Param('id') id: string, @Body() body: { maxWeeklyLoad?: number }, @Req() req: ScopedRequest) {
    if (!Number.isInteger(body.maxWeeklyLoad) || (body.maxWeeklyLoad ?? 0) < 1 || (body.maxWeeklyLoad ?? 0) > 60) {
      throw new BadRequestException('maxWeeklyLoad must be an integer between 1 and 60.');
    }
    const teacher = await this.prisma.teacher.findFirst({
      where: { id, employee: { branchId: req.activeBranchId ? req.activeBranchId : { in: req.user.branchIds } } },
      select: { id: true, employee: { select: { branchId: true } } },
    });
    if (!teacher) throw new NotFoundException('Teacher not found in the permitted branches.');
    const updated = await this.prisma.$transaction(async (tx) => {
      const teacherUpdate = await tx.teacher.update({ where: { id }, data: { maxWeeklyLoad: body.maxWeeklyLoad! }, select: { id: true, maxWeeklyLoad: true } });
      await tx.auditLog.create({
        data: { actorUserId: req.user.sub, branchId: teacher.employee.branchId, action: 'UPDATE_TEACHER_WORKLOAD', module: 'academics', entityType: 'Teacher', entityId: id, correlationId: req.correlationId },
      });
      return teacherUpdate;
    });
    return { success: true, data: updated, correlationId: req.correlationId };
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

  @Get('fee-plans')
  @RequirePermissions('finance.read')
  async listFeePlans(@Req() req: ScopedRequest) {
    const data = await this.prisma.feeStructure.findMany({
      where: buildBranchWhere(req),
      include: { branch: true, gradeLevel: true, academicYear: true },
      orderBy: { nameEn: 'asc' },
    });
    return { success: true, data, correlationId: req.correlationId };
  }

  @Post('fee-plans')
  @RequirePermissions('finance.write')
  async createFeePlan(
    @Body() body: { branchId: string; academicYearId: string; gradeLevelId: string; category: string; nameEn: string; nameAr: string; amount: number; installments?: number },
    @Req() req: ScopedRequest
  ) {
    if (!body.nameEn?.trim() || !body.nameAr?.trim() || !Number.isFinite(Number(body.amount)) || Number(body.amount) <= 0) {
      throw new BadRequestException('Fee plan name and positive amount are required.');
    }
    if (!req.user.branchIds.includes(body.branchId)) {
      throw new BadRequestException('Branch access denied.');
    }
    const created = await this.prisma.feeStructure.create({
      data: {
        branchId: body.branchId,
        academicYearId: body.academicYearId,
        gradeLevelId: body.gradeLevelId,
        category: body.category || 'tuition',
        nameEn: body.nameEn.trim(),
        nameAr: body.nameAr.trim(),
        amount: Number(body.amount),
        installments: Math.max(1, Math.min(12, Math.floor(Number(body.installments) || 1))),
      },
    });
    await this.prisma.auditLog.create({
      data: { actorUserId: req.user.sub, branchId: created.branchId, action: 'CREATE_FEE_PLAN', module: 'finance', entityType: 'FeeStructure', entityId: created.id, correlationId: req.correlationId },
    });
    return { success: true, data: created, correlationId: req.correlationId };
  }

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

  @Post('payments')
  @RequirePermissions('finance.write')
  async recordPayment(
    @Body() body: { invoiceId: string; amount: number; method?: string; reference?: string },
    @Req() req: ScopedRequest
  ) {
    const amount = Number(body.amount);
    if (!body.invoiceId || !Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Valid invoiceId and positive payment amount are required.');
    }
    const invoice = await this.prisma.studentInvoice.findFirst({
      where: buildStudentBranchScope(body.invoiceId, req.user.branchIds, req.activeBranchId),
    });
    if (!invoice) throw new NotFoundException('Invoice not found.');
    const remaining = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount));
    if (remaining <= 0) throw new BadRequestException('Invoice is already settled.');
    const applied = Math.min(remaining, amount);
    const nextPaid = Number(invoice.paidAmount) + applied;
    const nextStatus = nextPaid >= Number(invoice.totalAmount) ? 'paid' : 'partial';

    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          paymentNo: `PAY-${Date.now()}`,
          branchId: invoice.branchId,
          studentId: invoice.studentId,
          amount: applied,
          method: body.method || 'bank_transfer',
          reference: (body.reference || invoice.invoiceNo).slice(0, 80),
        },
      });
      await tx.paymentAllocation.create({
        data: { paymentId: payment.id, invoiceId: invoice.id, amount: applied },
      });
      const receipt = await tx.receipt.create({
        data: { receiptNo: `RCP-${Date.now()}`, paymentId: payment.id },
      });
      const invoiceUpdate = await tx.studentInvoice.updateMany({
        ...buildInvoicePaymentCompareAndSet(invoice.id, invoice.paidAmount),
        data: { paidAmount: nextPaid, status: nextStatus },
      });
      if (invoiceUpdate.count !== 1) {
        throw new ConflictException('Invoice balance changed while recording payment. Refresh and retry.');
      }
      const updatedInvoice = await tx.studentInvoice.findUniqueOrThrow({ where: { id: invoice.id } });
      await tx.auditLog.create({
        data: { actorUserId: req.user.sub, branchId: invoice.branchId, action: 'RECORD_PAYMENT', module: 'finance', entityType: 'Payment', entityId: payment.id, correlationId: req.correlationId },
      });
      return { payment, receipt, invoice: updatedInvoice };
    });
    return { success: true, data: result, correlationId: req.correlationId };
  }

  @Get('ledger')
  @RequirePermissions('accounting.read')
  async ledger(@Req() req: ScopedRequest) {
    const lineWhere = buildBranchWhere(req);
    const [accounts, entries] = await Promise.all([
      this.prisma.account.findMany({ where: { organization: { tenantId: req.user.tenantId } }, orderBy: { code: 'asc' } }),
      this.prisma.journalEntry.findMany({ where: { lines: { some: { ...lineWhere, account: { organization: { tenantId: req.user.tenantId } } } } }, include: { lines: { where: { ...lineWhere, account: { organization: { tenantId: req.user.tenantId } } }, include: { account: true } } }, orderBy: { entryDate: 'desc' }, take: 50 }),
    ]);
    return { success: true, data: { accounts, entries }, correlationId: req.correlationId };
  }

  @Get('reports/trial-balance')
  @RequirePermissions('accounting.read')
  async trialBalance(@Req() req: ScopedRequest) {
    const lineWhere = buildBranchWhere(req);
    const [accounts, lines] = await Promise.all([
      this.prisma.account.findMany({ where: { organization: { tenantId: req.user.tenantId } }, orderBy: { code: 'asc' } }),
      this.prisma.journalLine.findMany({ where: { ...lineWhere, account: { organization: { tenantId: req.user.tenantId } } } }),
    ]);
    const sums = new Map<string, { debit: number; credit: number }>();
    for (const line of lines) {
      const prev = sums.get(line.accountId) || { debit: 0, credit: 0 };
      prev.debit += Number(line.debit);
      prev.credit += Number(line.credit);
      sums.set(line.accountId, prev);
    }
    let totalDebit = 0;
    let totalCredit = 0;
    const rows = accounts.map((acc) => {
      const s = sums.get(acc.id) || { debit: 0, credit: 0 };
      const net = s.debit - s.credit;
      const closingDebit = net > 0 ? Math.round(net * 100) / 100 : 0;
      const closingCredit = net < 0 ? Math.round(Math.abs(net) * 100) / 100 : 0;
      totalDebit = Math.round((totalDebit + closingDebit) * 100) / 100;
      totalCredit = Math.round((totalCredit + closingCredit) * 100) / 100;
      return { code: acc.code, nameEn: acc.nameEn, nameAr: acc.nameAr, type: acc.type, debit: s.debit, credit: s.credit, closingDebit, closingCredit };
    });
    return { success: true, data: { rows, totalDebit, totalCredit, isBalanced: Math.abs(totalDebit - totalCredit) < 0.01 }, correlationId: req.correlationId };
  }

  @Get('reports/income-statement')
  @RequirePermissions('accounting.read')
  async incomeStatement(@Req() req: ScopedRequest) {
    const lineWhere = buildBranchWhere(req);
    const [accounts, lines] = await Promise.all([
      this.prisma.account.findMany({ where: { organization: { tenantId: req.user.tenantId }, type: { in: ['revenue', 'expense'] } }, orderBy: { code: 'asc' } }),
      this.prisma.journalLine.findMany({ where: { ...lineWhere, account: { organization: { tenantId: req.user.tenantId } } } }),
    ]);
    const sums = new Map<string, { debit: number; credit: number }>();
    for (const line of lines) {
      const prev = sums.get(line.accountId) || { debit: 0, credit: 0 };
      prev.debit += Number(line.debit);
      prev.credit += Number(line.credit);
      sums.set(line.accountId, prev);
    }
    const revenues = accounts.filter((a) => a.type === 'revenue').map((a) => {
      const s = sums.get(a.id) || { debit: 0, credit: 0 };
      return { code: a.code, nameEn: a.nameEn, nameAr: a.nameAr, amount: Math.max(0, Math.round((s.credit - s.debit) * 100) / 100) };
    });
    const expenses = accounts.filter((a) => a.type === 'expense').map((a) => {
      const s = sums.get(a.id) || { debit: 0, credit: 0 };
      return { code: a.code, nameEn: a.nameEn, nameAr: a.nameAr, amount: Math.max(0, Math.round((s.debit - s.credit) * 100) / 100) };
    });
    const totalRevenue = revenues.reduce((sum, r) => sum + r.amount, 0);
    const totalExpense = expenses.reduce((sum, r) => sum + r.amount, 0);
    return { success: true, data: { revenues, expenses, totalRevenue, totalExpense, netSurplus: Math.round((totalRevenue - totalExpense) * 100) / 100 }, correlationId: req.correlationId };
  }

  @Get('reports/fee-aging')
  @RequirePermissions('finance.read')
  async feeAging(@Req() req: ScopedRequest) {
    const where = buildBranchWhere(req);
    const invoices = await this.prisma.studentInvoice.findMany({
      where: { ...where, status: { not: 'paid' } },
      include: { student: true },
      orderBy: { dueDate: 'asc' },
    });
    const todayMs = Date.now();
    const summary = { current: 0, days_1_30: 0, days_31_60: 0, days_60_plus: 0, totalReceivable: 0, rows: [] as Array<Record<string, unknown>> };
    for (const inv of invoices) {
      const balance = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount));
      if (balance <= 0) continue;
      const daysOverdue = Math.max(0, Math.floor((todayMs - inv.dueDate.getTime()) / 86_400_000));
      const bucket = daysOverdue <= 0 ? 'current' : daysOverdue <= 30 ? 'days_1_30' : daysOverdue <= 60 ? 'days_31_60' : 'days_60_plus';
      summary[bucket] = Math.round((summary[bucket] + balance) * 100) / 100;
      summary.totalReceivable = Math.round((summary.totalReceivable + balance) * 100) / 100;
      summary.rows.push({ invoiceId: inv.id, invoiceNo: inv.invoiceNo, studentId: inv.studentId, studentNo: inv.student.studentNo, dueDate: inv.dueDate.toISOString().slice(0, 10), daysOverdue, bucket, balance });
    }
    return { success: true, data: summary, correlationId: req.correlationId };
  }

  @Post('journal-entries')
  @RequirePermissions('accounting.write')
  async postJournal(
    @Body() body: { reference: string; descriptionEn: string; descriptionAr: string; entryDate: string; lines: Array<{ accountId: string; branchId: string; debit: number; credit: number; memo?: string }> },
    @Req() req: ScopedRequest
  ) {
    if (!Array.isArray(body.lines) || body.lines.length < 2) {
      throw new BadRequestException('Journal entry requires at least two lines.');
    }
    if (body.lines.some((line) => !req.user.branchIds.includes(line.branchId))) {
      throw new ForbiddenException('Journal lines must belong to branches assigned to this tenant membership.');
    }
    const accountIds = [...new Set(body.lines.map((line) => line.accountId))];
    const permittedAccounts = await this.prisma.account.findMany({
      where: { id: { in: accountIds }, organization: { tenantId: req.user.tenantId } },
      select: { id: true },
    });
    if (permittedAccounts.length !== accountIds.length) {
      throw new ForbiddenException('One or more journal accounts are outside the active tenant.');
    }
    const totalDebit = body.lines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const totalCredit = body.lines.reduce((s, l) => s + Number(l.credit || 0), 0);
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.009) {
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
    const data = await this.prisma.payroll.findMany({ where: buildBranchWhere(req), include: { lines: { where: buildPayrollLineBranchScope(req.user.branchIds, req.activeBranchId), include: { payslip: true } } }, orderBy: { monthKey: 'desc' } });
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
    return { success: true, data: await this.prisma.libraryBook.findMany({ where: buildLibraryBookBranchScope(req.user.branchIds, req.activeBranchId), include: { copies: { where: buildBranchWhere(req) } } }), correlationId: req.correlationId };
  }

  @Get('transport')
  @RequirePermissions('transportation.read')
  async transport(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.transportRoute.findMany({ where: buildTransportRouteBranchScope(req.user.branchIds, req.activeBranchId), include: { stops: true, vehicle: true } }), correlationId: req.correlationId };
  }

  @Get('inventory')
  @RequirePermissions('inventory.read')
  async inventory(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.inventoryItem.findMany({ where: buildInventoryItemBranchScope(req.user.branchIds, req.activeBranchId), orderBy: { sku: 'asc' } }), correlationId: req.correlationId };
  }

  @Get('procurement')
  @RequirePermissions('procurement.read')
  async procurement(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.purchaseOrder.findMany({ where: buildBranchWhere(req), include: { supplier: true, receipts: true } }), correlationId: req.correlationId };
  }

  @Get('facilities')
  @RequirePermissions('facilities.read')
  async facilities(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.facility.findMany({ where: buildBranchWhere(req), include: { bookings: true, maintenance: { where: buildMaintenanceBranchScope(req.user.branchIds, req.activeBranchId) } } }), correlationId: req.correlationId };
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
    return { success: true, data: await this.prisma.announcement.findMany({ where: buildAnnouncementBranchScope(req.user.branchIds, req.activeBranchId), orderBy: { publishedAt: 'desc' }, take: 50 }), correlationId: req.correlationId };
  }

  @Get('documents')
  @RequirePermissions('documents.read')
  async documents(@Req() req: ScopedRequest) {
    return { success: true, data: await this.prisma.document.findMany({ where: { organization: { tenantId: req.user.tenantId } }, orderBy: { createdAt: 'desc' }, take: 50 }), correlationId: req.correlationId };
  }

  @Delete('documents/:id')
  @RequirePermissions('documents.write')
  async deleteDocument(@Param('id') id: string, @Req() req: ScopedRequest) {
    const result = await this.prisma.document.deleteMany({
      where: buildDocumentTenantScope(id, req.user.tenantId),
    });
    if (result.count === 0) throw new NotFoundException('Document not found.');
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
