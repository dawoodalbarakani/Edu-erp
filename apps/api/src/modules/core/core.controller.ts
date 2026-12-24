import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  NotImplementedException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { SystemRole } from '@manara/domain';
import {
  analyzeTemplateInterpolation,
  buildVariablesMap,
  CorePersistenceUnsupportedError,
  CoreUseCases,
  sanitizeVariableForExport,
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
    if (typeof body?.isActive !== 'boolean') {
      throw new BadRequestException('isActive must be a boolean.');
    }
    try {
      const updated = await this.useCases.setModuleStatus(
        code,
        body.isActive,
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
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Navigation update payload must be an object.');
    }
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
    if (typeof body?.isActive !== 'boolean') {
      throw new BadRequestException('isActive must be a boolean.');
    }
    const updated = await this.repo.toggleAction(id, body.isActive);
    if (!updated) throw new NotFoundException('Action definition not found.');
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Put('users')
  @RequirePermissions('settings.write')
  async upsertUser(@Body() body: CoreUserAccount, @Req() req: ScopedRequest) {
    if (typeof body?.email !== 'string' || !body.email.trim()) throw new BadRequestException('Email is required.');
    try {
      const saved = await this.useCases.saveUser(body, req.user.email, req.user.role as SystemRole);
      return { success: true, data: saved, correlationId: req.correlationId };
    } catch (error) {
      if (error instanceof CorePersistenceUnsupportedError) {
        throw new NotImplementedException(error.message);
      }
      throw error;
    }
  }

  @Put('groups')
  @RequirePermissions('settings.write')
  async upsertGroup(@Body() body: UserGroup, @Req() req: ScopedRequest) {
    if (typeof body?.code !== 'string' || !body.code.trim()) throw new BadRequestException('Group code is required.');
    const saved = await this.useCases.saveGroup(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Patch('permissions/role')
  @RequirePermissions('settings.write')
  async setRolePermission(
    @Body() body: { role: SystemRole; moduleCode: string; action: ActionPermissionKey; enabled: boolean },
    @Req() req: ScopedRequest
  ) {
    if (
      typeof body?.role !== 'string' ||
      typeof body?.moduleCode !== 'string' ||
      typeof body?.action !== 'string' ||
      typeof body?.enabled !== 'boolean'
    ) {
      throw new BadRequestException('role, moduleCode, action, and boolean enabled are required.');
    }
    try {
      const updated = await this.useCases.setRoleActionPermission(
        body.role,
        body.moduleCode,
        body.action,
        body.enabled,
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
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Security policy payload must be an object.');
    }
    const updated = await this.useCases.updateSecurityPolicy(body);
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Put('sequences')
  @RequirePermissions('settings.write')
  async upsertSequence(@Body() body: SequenceRule, @Req() req: ScopedRequest) {
    if (typeof body?.key !== 'string' || !body.key.trim()) throw new BadRequestException('Sequence key is required.');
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

  @Get('configs')
  @RequirePermissions('settings.read')
  async listConfigs(
    @Query('category') category: string | undefined,
    @Query('branchId') branchId: string | undefined,
    @Req() req: ScopedRequest
  ) {
    const snap = await this.useCases.getKernelSnapshot();
    const filtered = snap.configs.filter((c) => {
      if (category && category !== 'all' && c.category !== category) return false;
      if (branchId && branchId !== 'all' && c.branchId !== 'all' && c.branchId !== branchId) return false;
      return true;
    });
    return { success: true, data: filtered, correlationId: req.correlationId };
  }

  @Put('configs')
  @RequirePermissions('settings.write')
  async upsertConfig(@Body() body: GlobalConfigEntry, @Req() req: ScopedRequest) {
    try {
      const saved = await this.useCases.saveConfig(body, req.user.email, req.user.role as SystemRole);
      return { success: true, data: saved, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Invalid configuration entry.');
    }
  }

  @Delete('configs/:key')
  @RequirePermissions('settings.write')
  async deleteConfig(@Param('key') key: string, @Req() req: ScopedRequest) {
    try {
      const removed = await this.useCases.deleteConfig(key, req.user.email, req.user.role as SystemRole);
      if (!removed) throw new NotFoundException('Configuration key not found.');
      return { success: true, data: { key, deleted: true }, correlationId: req.correlationId };
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
      throw new BadRequestException(err instanceof Error ? err.message : 'Unable to delete configuration.');
    }
  }

  @Get('variables')
  @RequirePermissions('settings.read')
  async listVariables(
    @Query('category') category: string | undefined,
    @Req() req: ScopedRequest
  ) {
    const snap = await this.useCases.getKernelSnapshot();
    const data = snap.variables
      .filter((v) => !category || category === 'all' || (v.category || 'custom') === category)
      .map(sanitizeVariableForExport);
    return { success: true, data, correlationId: req.correlationId };
  }

  @Get('variables/resolved')
  @RequirePermissions('settings.read')
  async getResolvedVariables(
    @Query('branchId') branchId: string | undefined,
    @Req() req: ScopedRequest
  ) {
    const snap = await this.useCases.getKernelSnapshot();
    const targetBranch = branchId || req.activeBranchId;
    const map = buildVariablesMap(snap.variables, targetBranch, { maskSecrets: true });
    return { success: true, data: map, correlationId: req.correlationId };
  }

  @Post('variables/interpolate')
  @RequirePermissions('settings.read')
  async interpolateTemplate(
    @Body() body: { template: string; branchId?: string },
    @Req() req: ScopedRequest
  ) {
    const snap = await this.useCases.getKernelSnapshot();
    const map = buildVariablesMap(snap.variables, body?.branchId || req.activeBranchId, { maskSecrets: true });
    const report = analyzeTemplateInterpolation(String(body?.template || ''), map);
    return { success: true, data: report, correlationId: req.correlationId };
  }

  @Put('variables')
  @RequirePermissions('settings.write')
  async upsertVariable(@Body() body: GlobalVariableEntry, @Req() req: ScopedRequest) {
    try {
      const saved = await this.useCases.saveVariable(body, req.user.email, req.user.role as SystemRole);
      return { success: true, data: sanitizeVariableForExport(saved), correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Invalid global variable.');
    }
  }

  @Delete('variables/:key')
  @RequirePermissions('settings.write')
  async deleteVariable(@Param('key') key: string, @Req() req: ScopedRequest) {
    const removed = await this.useCases.deleteVariable(key, req.user.email, req.user.role as SystemRole);
    if (!removed) throw new NotFoundException('Global variable not found.');
    return { success: true, data: { key, deleted: true }, correlationId: req.correlationId };
  }

  @Put('localization')
  @RequirePermissions('settings.write')
  async upsertLocalization(@Body() body: LocalizationOverrideEntry, @Req() req: ScopedRequest) {
    if (typeof body?.key !== 'string' || !body.key.trim()) throw new BadRequestException('Localization key is required.');
    const saved = await this.useCases.saveLocalizationOverride(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Delete('localization/:key')
  @RequirePermissions('settings.write')
  async deleteLocalization(@Param('key') key: string, @Req() req: ScopedRequest) {
    const removed = await this.useCases.deleteLocalizationOverride(key);
    if (!removed) throw new NotFoundException('Localization override not found.');
    return { success: true, data: { key, deleted: true }, correlationId: req.correlationId };
  }

  @Put('messages')
  @RequirePermissions('settings.write')
  async upsertMessage(@Body() body: SystemMessageEntry, @Req() req: ScopedRequest) {
    if (typeof body?.code !== 'string' || !body.code.trim()) throw new BadRequestException('Message code is required.');
    const saved = await this.useCases.saveSystemMessage(body);
    return { success: true, data: saved, correlationId: req.correlationId };
  }

  @Delete('messages/:code')
  @RequirePermissions('settings.write')
  async deleteMessage(@Param('code') code: string, @Req() req: ScopedRequest) {
    const removed = await this.useCases.deleteSystemMessage(code);
    if (!removed) throw new NotFoundException('System message not found.');
    return { success: true, data: { code, deleted: true }, correlationId: req.correlationId };
  }

  @Get('settings/export')
  @RequirePermissions('settings.read')
  async exportSettings(@Req() req: ScopedRequest) {
    const bundle = await this.useCases.exportSettingsBundle();
    return { success: true, data: bundle, correlationId: req.correlationId };
  }

  @Post('settings/import')
  @RequirePermissions('settings.write')
  async importSettings(@Body() body: unknown, @Req() req: ScopedRequest) {
    try {
      const result = await this.useCases.importSettingsBundle(body, req.user.email, req.user.role as SystemRole);
      return { success: true, data: result, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Invalid settings bundle.');
    }
  }

  @Put('workflows')
  @RequirePermissions('settings.write')
  async upsertWorkflow(@Body() body: ApprovalWorkflowDef, @Req() req: ScopedRequest) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Workflow payload must be an object.');
    }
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
      comment: typeof body.comment === 'string' ? body.comment : '',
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
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Print template payload must be an object.');
    }
    const updated = await this.useCases.savePrintTemplate(code, body);
    if (!updated) throw new NotFoundException('Print template not found.');
    return { success: true, data: updated, correlationId: req.correlationId };
  }

  @Put('notification-rules')
  @RequirePermissions('settings.write')
  async upsertNotificationRule(@Body() body: NotificationRuleDef, @Req() req: ScopedRequest) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Notification rule payload must be an object.');
    }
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
    if (!body || typeof body.entityType !== 'string' || typeof body.csvText !== 'string') {
      throw new BadRequestException('entityType and csvText strings are required.');
    }
    const result = await this.useCases.dryRunCsvImport({
      entityType: body.entityType,
      fileName: typeof body.fileName === 'string' && body.fileName.trim() ? body.fileName : 'upload.csv',
      csvText: body.csvText,
      requiredFields: Array.isArray(body.requiredFields) ? body.requiredFields : ['studentNo'],
      uniqueField: typeof body.uniqueField === 'string' ? body.uniqueField : undefined,
      actorName: req.user.email,
      branchId: req.activeBranchId || 'all',
      commit: Boolean(body.commit),
    });
    return { success: true, data: result, correlationId: req.correlationId };
  }
}
