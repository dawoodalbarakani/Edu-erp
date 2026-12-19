import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { SystemRole } from '@manara/domain';
import {
  CoreUseCases,
  type ActionPermissionKey,
  type ApprovalWorkflowDef,
  type BatchIoJobRecord,
  type CoreRepository,
  type CoreUserAccount,
  type GlobalConfigEntry,
  type GlobalVariableEntry,
  type LocalizationOverrideEntry,
  type NavigationMenuEntry,
  type NotificationRuleDef,
  type PrintDocumentType,
  type PrintTemplateDef,
  type SecurityPolicyConfig,
  type SequenceRule,
  type SystemMessageEntry,
  type UserGroup,
} from '@manara/core';
import { BranchScopeGuard, JwtAuthGuard, PermissionsGuard, type VerifiedRequestUser } from '../../common/guards/auth.guards';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

type ScopedRequest = Request & { user: VerifiedRequestUser; activeBranchId?: string; correlationId?: string };

export const CORE_USE_CASES = Symbol('CORE_USE_CASES');
export const CORE_REPOSITORY = Symbol('CORE_REPOSITORY');

@ApiTags('Core Kernel & Governance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('core')
export class CoreController {
  constructor(
    @Inject(CORE_USE_CASES) private readonly useCases: CoreUseCases,
    @Inject(CORE_REPOSITORY) private readonly repo: CoreRepository
  ) {}

  @Get('snapshot')
  @RequirePermissions('settings.read')
  async getSnapshot(@Req() req: ScopedRequest) {
    const data = await this.useCases.getKernelSnapshot();
    return { success: true, data, correlationId: req.correlationId };
  }

  @Patch('modules/:code')
  @RequirePermissions('settings.write')
  async toggleModule(
    @Param('code') code: string,
    @Body() body: { isActive: boolean },
    @Req() req: ScopedRequest
  ) {
    try {
      const updated = await this.useCases.setModuleStatus(
        code,
        Boolean(body.isActive),
        req.user.email,
        req.user.role as SystemRole
      );
      if (!updated) throw new NotFoundException('Module not found.');
      return { success: true, data: updated, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Unable to update module state.');
    }
  }

  @Patch('navigation/:id')
  @RequirePermissions('settings.write')
  async updateNavigation(
    @Param('id') id: string,
    @Body() body: Partial<NavigationMenuEntry>,
    @Req() req: ScopedRequest
  ) {
    const updated = await this.useCases.updateNavigation(id, body);
    if (!updated) throw new NotFoundException('Navigation item not found.');
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Patch('actions/:id')
  @RequirePermissions('settings.write')
  async toggleAction(
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
    @Req() req: ScopedRequest
  ) {
    const updated = await this.repo.toggleAction(id, Boolean(body.isActive));
    if (!updated) throw new NotFoundException('Action definition not found.');
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Put('users')
  @RequirePermissions('settings.write')
  async upsertUser(@Body() body: CoreUserAccount, @Req() req: ScopedRequest) {
    if (!body?.email?.trim()) throw new BadRequestException('Email is required.');
    const saved = await this.useCases.saveUser(body, req.user.email, req.user.role as SystemRole);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Put('groups')
  @RequirePermissions('settings.write')
  async upsertGroup(@Body() body: UserGroup, @Req() req: ScopedRequest) {
    if (!body?.code?.trim()) throw new BadRequestException('Group code is required.');
    const saved = await this.useCases.saveGroup(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Patch('permissions/role')
  @RequirePermissions('settings.write')
  async setRolePermission(
    @Body() body: { role: SystemRole; moduleCode: string; action: ActionPermissionKey; enabled: boolean },
    @Req() req: ScopedRequest
  ) {
    try {
      const updated = await this.useCases.setRoleActionPermission(
        body.role,
        body.moduleCode,
        body.action,
        Boolean(body.enabled),
        req.user.email,
        req.user.role as SystemRole
      );
      if (!updated) throw new NotFoundException('Role grant not found.');
      return { success: true, data: updated, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Unable to update role permission.');
    }
  }

  @Post('sessions/:id/revoke')
  @RequirePermissions('settings.write')
  async revokeSession(@Param('id') id: string, @Req() req: ScopedRequest) {
    const revoked = await this.useCases.revokeSession(id, req.user.email, req.user.role as SystemRole);
    if (!revoked) throw new NotFoundException('Session not found.');
    return { success: true, data: revoked, correlationId: req.correlationId };
  }

  @Patch('security-policy')
  @RequirePermissions('settings.write')
  async updateSecurityPolicy(@Body() body: Partial<SecurityPolicyConfig>, @Req() req: ScopedRequest) {
    const updated = await this.useCases.updateSecurityPolicy(body);
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Put('sequences')
  @RequirePermissions('settings.write')
  async upsertSequence(@Body() body: SequenceRule, @Req() req: ScopedRequest) {
    if (!body?.key?.trim()) throw new BadRequestException('Sequence key is required.');
    const saved = await this.useCases.saveSequenceRule(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Post('sequences/:key/allocate')
  @RequirePermissions('settings.write')
  async allocateSequence(
    @Param('key') key: string,
    @Body() body: { branchCode?: string },
    @Req() req: ScopedRequest
  ) {
    try {
      const allocated = await this.useCases.allocateSequence(key, body?.branchCode || 'RYD');
      return { success: true, data: allocated, correlationId: req.correlationId };
    } catch (err) {
      throw new NotFoundException(err instanceof Error ? err.message : 'Sequence not found.');
    }
  }

  @Put('configs')
  @RequirePermissions('settings.write')
  async upsertConfig(@Body() body: GlobalConfigEntry, @Req() req: ScopedRequest) {
    const saved = await this.useCases.saveConfig(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Put('variables')
  @RequirePermissions('settings.write')
  async upsertVariable(@Body() body: GlobalVariableEntry, @Req() req: ScopedRequest) {
    const saved = await this.useCases.saveVariable(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Put('localization')
  @RequirePermissions('settings.write')
  async upsertLocalization(@Body() body: LocalizationOverrideEntry, @Req() req: ScopedRequest) {
    const saved = await this.repo.upsertLocalizationOverride(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Put('messages')
  @RequirePermissions('settings.write')
  async upsertMessage(@Body() body: SystemMessageEntry, @Req() req: ScopedRequest) {
    const saved = await this.repo.upsertSystemMessage(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Put('workflows')
  @RequirePermissions('settings.write')
  async upsertWorkflow(@Body() body: ApprovalWorkflowDef, @Req() req: ScopedRequest) {
    const saved = await this.useCases.saveWorkflow(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Post('approvals/:id/decide')
  @RequirePermissions('settings.write')
  async decideApproval(
    @Param('id') id: string,
    @Body() body: { decision: 'approved' | 'rejected'; comment: string },
    @Req() req: ScopedRequest
  ) {
    if (body?.decision !== 'approved' && body?.decision !== 'rejected') {
      throw new BadRequestException('Decision must be approved or rejected.');
    }
    const updated = await this.useCases.decideApproval(id, {
      name: req.user.email,
      role: req.user.role as SystemRole,
      decision: body.decision,
      comment: body.comment || '',
    });
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Patch('print-templates/:code')
  @RequirePermissions('settings.write')
  async updatePrintTemplate(
    @Param('code') code: PrintDocumentType,
    @Body() body: Partial<PrintTemplateDef>,
    @Req() req: ScopedRequest
  ) {
    const updated = await this.useCases.savePrintTemplate(code, body);
    if (!updated) throw new NotFoundException('Print template not found.');
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Put('notification-rules')
  @RequirePermissions('settings.write')
  async upsertNotificationRule(@Body() body: NotificationRuleDef, @Req() req: ScopedRequest) {
    const saved = await this.repo.upsertNotificationRule(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Post('batch-io/dry-run')
  @RequirePermissions('settings.write')
  async batchDryRun(
    @Body()
    body: {
      entityType: BatchIoJobRecord['entityType'];
      fileName: string;
      csvText: string;
      requiredFields: string[];
      uniqueField?: string;
      commit?: boolean;
    },
    @Req() req: ScopedRequest
  ) {
    const result = await this.useCases.dryRunCsvImport({
      entityType: body.entityType,
      fileName: body.fileName || 'upload.csv',
      csvText: body.csvText || '',
      requiredFields: Array.isArray(body.requiredFields) ? body.requiredFields : ['studentNo'],
      uniqueField: body.uniqueField,
      actorName: req.user.email,
      branchId: req.activeBranchId || 'all',
      commit: Boolean(body.commit),
    });
    return { success: true, data: result, correlationId: req.correlationId };
  }
}
