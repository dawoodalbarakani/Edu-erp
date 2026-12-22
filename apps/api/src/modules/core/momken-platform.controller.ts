import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@manara/database';
import type { Request } from 'express';
import { SecretsVault } from '@momken/configuration';
import {
  ErpKernel,
  type ErpModuleManifest,
} from '@momken/kernel';
import {
  MetadataModelRegistry,
  type DomainNode,
  type IrFieldDef,
} from '@momken/metadata';
import {
  assertWritableFields,
  buildRecordSecurityPrismaWhere,
  evaluateRecordAccessInMemory,
  projectReadableFields,
  type IrFieldRule,
  type IrRecordRule,
} from '@momken/security';
import {
  uiDocumentSchema,
  validateUiDocumentAgainstModel,
} from '@momken/ui-platform/schema';
import { baseModuleManifest } from '@momken/module-base';
import { partyModuleManifest } from '@momken/module-party';
import { schoolModuleManifest } from '@momken/module-school';
import { inventoryModuleManifest } from '@momken/module-inventory';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  BranchScopeGuard,
  JwtAuthGuard,
  PermissionsGuard,
  type VerifiedRequestUser,
} from '../../common/guards/auth.guards';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

type ScopedRequest = Request & {
  user: VerifiedRequestUser;
  activeBranchId?: string;
  correlationId?: string;
  headers: Record<string, string | string[] | undefined>;
};

@ApiTags('Momken Enterprise Core Platform')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, BranchScopeGuard)
@Controller('core')
export class MomkenPlatformController {
  private readonly kernel: ErpKernel;
  private readonly models = new MetadataModelRegistry();
  private readonly vault: SecretsVault;

  constructor(private readonly prisma: PrismaService) {
    this.kernel = new ErpKernel();
    const manifests: ErpModuleManifest[] = [
      {
        code: 'core.kernel', version: '1.0.0', nameEn: 'ERP Core Kernel', nameAr: 'نواة النظام',
        descriptionEn: 'Core module lifecycle and metadata runtime.', descriptionAr: 'إدارة دورة حياة الوحدات وبياناتها الوصفية.',
        category: 'kernel', isCoreLocked: true, dependencies: [], models: [],
      },
      baseModuleManifest,
      partyModuleManifest,
      schoolModuleManifest,
      inventoryModuleManifest,
    ];
    for (const m of manifests) {
      this.kernel.registerManifest(m);
      for (const model of m.models ?? []) this.models.registerModel(model);
    }
    const configuredMasterKey = process.env.SECRETS_MASTER_KEY;
    if (process.env.NODE_ENV === 'production' && (!configuredMasterKey || configuredMasterKey.length < 32)) {
      throw new Error('SECRETS_MASTER_KEY must be configured with at least 32 characters in production.');
    }
    this.vault = new SecretsVault(configuredMasterKey || 'momken-dev-master-key-change-in-prod-32');
  }

  private async hydrateTenantModules(tenantId: string): Promise<void> {
    const installed = await this.prisma.tenantModuleInstallation.findMany({ where: { tenantId, status: 'installed' } });
    const installedCodes = new Set(installed.map((item) => item.moduleCode));
    for (const manifest of this.kernel.listManifests()) {
      if (installedCodes.has(manifest.code)) this.kernel.installForTenant(tenantId, manifest.code);
    }
  }

  private async getTenantModel(tenantId: string, modelCode: string) {
    const baseModel = this.models.getModel(modelCode);
    if (!baseModel) return undefined;
    const persisted = await this.prisma.irModel.findUnique({
      where: { tenantId_code: { tenantId, code: modelCode } },
      include: { fields: true },
    });
    if (!persisted) return baseModel;
    const customFields = persisted.fields.filter((field) => field.isCustom).map((field) => ({
      name: field.name,
      labelEn: field.labelEn,
      labelAr: field.labelAr,
      fieldType: field.fieldType as IrFieldDef['fieldType'],
      required: field.required,
      searchable: field.searchable,
      isCustom: true,
      computedExpr: field.computedExpr ?? undefined,
      min: field.min ?? undefined,
      max: field.max ?? undefined,
    }));
    const fields = [...baseModel.fields.filter((field) => !customFields.some((custom) => custom.name === field.name)), ...customFields];
    return { ...baseModel, fields };
  }

  private static readonly ALLOWED_FIELD_TYPES = new Set([
    'string',
    'text',
    'integer',
    'decimal',
    'boolean',
    'date',
    'datetime',
    'selection',
    'many2one',
    'one2many',
    'many2many',
    'json',
  ]);

  private async assertModuleInstalledForModel(tenantId: string, modelCode: string): Promise<void> {
    const model = this.models.getModel(modelCode);
    if (!model) throw new NotFoundException('Requested metadata model was not found.');
    const installation = await this.prisma.tenantModuleInstallation.findFirst({
      where: { tenantId, moduleCode: model.moduleCode, status: 'installed' },
      select: { id: true },
    });
    if (!installation) throw new ForbiddenException('The requested module is not installed for this tenant.');
  }

  private async assertDynamicModelReady(tenantId: string, modelCode: string): Promise<void> {
    await this.assertModuleInstalledForModel(tenantId, modelCode);
    const model = this.models.getModel(modelCode);
    if (!model?.isDynamicOnly) {
      throw new BadRequestException('This model is backed by a relational entity and cannot use dynamic records.');
    }
  }

  private resolveTenantId(req: ScopedRequest): string {
    if (!req.user.tenantId) throw new ForbiddenException('An authenticated tenant context is required.');
    return req.user.tenantId;
  }

  @Get('kernel/modules')
  @RequirePermissions('settings.read')
  async listKernelModules(@Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const manifests = this.kernel.listManifests();
    const installations = await this.prisma.tenantModuleInstallation.findMany({ where: { tenantId } });
    return {
      success: true,
      data: { manifests, installations },
      correlationId: req.correlationId,
    };
  }

  @Post('kernel/modules/:code/install')
  @RequirePermissions('settings.write')
  async installModule(@Param('code') code: string, @Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    try {
      await this.hydrateTenantModules(tenantId);
      const state = this.kernel.installForTenant(tenantId, code);
      const manifest = this.kernel.getManifest(code);
      if (manifest) {
        await this.prisma.tenantModuleInstallation.upsert({
          where: { tenantId_moduleCode: { tenantId, moduleCode: code } },
          update: { status: 'installed', version: manifest.version },
          create: {
            tenantId,
            moduleCode: code,
            version: manifest.version,
            status: 'installed',
          },
        });
      }
      return { success: true, data: state, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Unable to install module.');
    }
  }

  @Post('kernel/modules/:code/disable')
  @RequirePermissions('settings.write')
  async disableModule(@Param('code') code: string, @Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    try {
      await this.hydrateTenantModules(tenantId);
      const state = this.kernel.disableForTenant(tenantId, code);
      {
        await this.prisma.tenantModuleInstallation.updateMany({
          where: { tenantId, moduleCode: code },
          data: { status: 'disabled' },
        });
      }
      return { success: true, data: state, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Unable to disable module.');
    }
  }

  @Get('metadata/models')
  @RequirePermissions('settings.read')
  async listModels(@Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const installed = await this.prisma.tenantModuleInstallation.findMany({ where: { tenantId, status: 'installed' }, select: { moduleCode: true } });
    const activeCodes = new Set(installed.map((item) => item.moduleCode));
    const models = await Promise.all(this.models.listModels().filter((model) => activeCodes.has(model.moduleCode)).map((model) => this.getTenantModel(tenantId, model.code)));
    return {
      success: true,
      data: models.filter((model): model is NonNullable<typeof model> => Boolean(model)),
      correlationId: req.correlationId,
    };
  }

  @Post('metadata/models/:code/fields')
  @RequirePermissions('settings.write')
  async addCustomField(
    @Param('code') code: string,
    @Body() field: IrFieldDef,
    @Req() req: ScopedRequest
  ) {
    const tenantId = this.resolveTenantId(req);
    if (
      !field ||
      typeof field !== 'object' ||
      typeof field.name !== 'string' ||
      typeof field.labelEn !== 'string' ||
      typeof field.labelAr !== 'string' ||
      typeof field.fieldType !== 'string' ||
      !MomkenPlatformController.ALLOWED_FIELD_TYPES.has(field.fieldType)
    ) {
      throw new BadRequestException('Invalid custom field payload.');
    }
    const model = await this.getTenantModel(tenantId, code);
    if (!model) throw new NotFoundException('Metadata model not found in the active tenant.');
    if (!model.supportsCustomFields) throw new BadRequestException('This model does not permit custom fields.');
    if (!/^[a-z][a-zA-Z0-9_]{1,48}$/.test(field.name)) throw new BadRequestException('Invalid custom field name.');
    if (model.fields.some((existing) => existing.name === field.name)) throw new BadRequestException('The field already exists.');
    const dbModel = await this.prisma.irModel.findUnique({
      where: { tenantId_code: { tenantId, code } },
      select: { id: true },
    });
    if (!dbModel) throw new NotFoundException('The model has not been provisioned for this tenant.');
    await this.assertModuleInstalledForModel(tenantId, code);
    await this.prisma.irField.create({
      data: {
        modelId: dbModel.id,
        name: field.name,
        labelEn: field.labelEn,
        labelAr: field.labelAr,
        fieldType: field.fieldType,
        required: Boolean(field.required),
        searchable: Boolean(field.searchable),
        isCustom: true,
        computedExpr: field.computedExpr ?? null,
        min: field.min ?? null,
        max: field.max ?? null,
      },
    });
    return {
      success: true,
      data: { ...model, fields: [...model.fields, { ...field, isCustom: true }] },
      correlationId: req.correlationId,
    };
  }

  @Patch('metadata/models/:code/fields/:fieldName')
  @RequirePermissions('settings.write')
  async updateCustomField(
    @Param('code') code: string,
    @Param('fieldName') fieldName: string,
    @Body() payload: Record<string, unknown>,
    @Req() req: ScopedRequest
  ) {
    const tenantId = this.resolveTenantId(req);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new BadRequestException('Invalid custom field update payload.');
    }
    const allowedKeys = new Set(['labelEn', 'labelAr', 'required', 'searchable', 'min', 'max', 'computedExpr']);
    const keys = Object.keys(payload);
    if (keys.length === 0 || keys.some((key) => !allowedKeys.has(key))) {
      throw new BadRequestException('Only supported custom field properties may be updated.');
    }
    if (payload.labelEn !== undefined && (typeof payload.labelEn !== 'string' || !payload.labelEn.trim())) {
      throw new BadRequestException('labelEn must be a non-empty string.');
    }
    if (payload.labelAr !== undefined && (typeof payload.labelAr !== 'string' || !payload.labelAr.trim())) {
      throw new BadRequestException('labelAr must be a non-empty string.');
    }
    for (const key of ['required', 'searchable'] as const) {
      if (payload[key] !== undefined && typeof payload[key] !== 'boolean') {
        throw new BadRequestException(`${key} must be a boolean.`);
      }
    }
    for (const key of ['min', 'max'] as const) {
      if (payload[key] !== undefined && payload[key] !== null &&
          (typeof payload[key] !== 'number' || !Number.isFinite(payload[key]))) {
        throw new BadRequestException(`${key} must be a finite number or null.`);
      }
    }
    if (payload.computedExpr !== undefined && payload.computedExpr !== null && typeof payload.computedExpr !== 'string') {
      throw new BadRequestException('computedExpr must be a string or null.');
    }

    const model = await this.getTenantModel(tenantId, code);
    if (!model) throw new NotFoundException('Metadata model not found in the active tenant.');
    if (!model.supportsCustomFields) throw new BadRequestException('This model does not permit custom fields.');
    await this.assertModuleInstalledForModel(tenantId, code);

    const dbModel = await this.prisma.irModel.findUnique({
      where: { tenantId_code: { tenantId, code } },
      select: { id: true },
    });
    if (!dbModel) throw new NotFoundException('The model has not been provisioned for this tenant.');

    const existing = await this.prisma.irField.findFirst({
      where: { modelId: dbModel.id, name: fieldName, isCustom: true },
    });
    if (!existing) throw new NotFoundException('Only persisted custom fields can be updated.');

    const nextMin = payload.min === undefined ? existing.min : payload.min as number | null;
    const nextMax = payload.max === undefined ? existing.max : payload.max as number | null;
    if (nextMin !== null && nextMax !== null && nextMin > nextMax) {
      throw new BadRequestException('min cannot be greater than max.');
    }

    const data: Prisma.IrFieldUpdateInput = {};
    if (payload.labelEn !== undefined) data.labelEn = (payload.labelEn as string).trim();
    if (payload.labelAr !== undefined) data.labelAr = (payload.labelAr as string).trim();
    if (payload.required !== undefined) data.required = payload.required as boolean;
    if (payload.searchable !== undefined) data.searchable = payload.searchable as boolean;
    if (payload.min !== undefined) data.min = payload.min as number | null;
    if (payload.max !== undefined) data.max = payload.max as number | null;
    if (payload.computedExpr !== undefined) data.computedExpr = payload.computedExpr as string | null;

    await this.prisma.irField.update({ where: { id: existing.id }, data });
    const updatedModel = await this.getTenantModel(tenantId, code);
    return { success: true, data: updatedModel, correlationId: req.correlationId };
  }

  private async loadRulesForModel(modelCode: string, tenantId: string) {
    const [rawRecordRules, rawFieldRules] = await Promise.all([
      this.prisma.irRecordRule.findMany({ where: { tenantId, modelCode, isActive: true } }),
      this.prisma.irFieldRule.findMany({ where: { tenantId, modelCode } }),
    ]);

    const recordRules: IrRecordRule[] = rawRecordRules.flatMap((r) => ([
      ...(r.permRead ? [{ id: r.id, modelCode: r.modelCode, name: r.nameEn, operation: 'read' as const, isGlobal: r.isGlobal, roleCodes: r.roleCodes, groupCodes: [], domain: r.domainJson as DomainNode, isActive: r.isActive }] : []),
      ...(r.permWrite ? [{ id: r.id, modelCode: r.modelCode, name: r.nameEn, operation: 'update' as const, isGlobal: r.isGlobal, roleCodes: r.roleCodes, groupCodes: [], domain: r.domainJson as DomainNode, isActive: r.isActive }] : []),
      ...(r.permCreate ? [{ id: r.id, modelCode: r.modelCode, name: r.nameEn, operation: 'create' as const, isGlobal: r.isGlobal, roleCodes: r.roleCodes, groupCodes: [], domain: r.domainJson as DomainNode, isActive: r.isActive }] : []),
      ...(r.permDelete ? [{ id: r.id, modelCode: r.modelCode, name: r.nameEn, operation: 'delete' as const, isGlobal: r.isGlobal, roleCodes: r.roleCodes, groupCodes: [], domain: r.domainJson as DomainNode, isActive: r.isActive }] : []),
    ]));

    const fieldRules: IrFieldRule[] = rawFieldRules.map((f) => ({
      id: f.id,
      modelCode: f.modelCode,
      fieldName: f.fieldName,
      groupCodes: [],
      roleCodes: f.roleCodes,
      canRead: f.canRead,
      canWrite: f.canWrite,
    }));

    return { recordRules, fieldRules };
  }

  @Get('records/:modelCode')
  @RequirePermissions('settings.read')
  async listDynamicRecords(@Param('modelCode') modelCode: string, @Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    await this.assertDynamicModelReady(tenantId, modelCode);
    const model = await this.getTenantModel(tenantId, modelCode);
    if (!model) throw new NotFoundException('Metadata model not found.');
    const { recordRules, fieldRules } = await this.loadRulesForModel(modelCode, tenantId);
    const allowedFields = new Set(['tenantId', 'branchId', 'state', ...model.fields.map((f) => f.name)]);

    const securityContext = {
      userId: req.user.sub,
      email: req.user.email,
      tenantId,
      roleCodes: [req.user.role],
      groupCodes: [],
      branchIds: req.user.branchIds,
      activeBranchId: req.activeBranchId,
      isSuperAdmin: req.user.role === 'super_admin',
    };
    const recordWhere = buildRecordSecurityPrismaWhere({
      rules: recordRules,
      modelCode,
      operation: 'read',
      ctx: securityContext,
      allowedFields,
    });
    const branchWhere = { branchId: req.activeBranchId ? req.activeBranchId : { in: req.user.branchIds } };
    const rows = await this.prisma.dynamicRecord.findMany({
      where: { AND: [{ modelCode }, recordWhere, branchWhere] } as never,
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    const visibleRows = rows
      .filter((rec) => evaluateRecordAccessInMemory({
        rules: recordRules,
        modelCode,
        operation: 'read',
        record: { tenantId: rec.tenantId, branchId: rec.branchId, state: rec.state, ...(rec.dataJson as Record<string, unknown>) },
        allowedFields,
        ctx: securityContext,
      }))
      .map((rec) => ({
        id: rec.id,
        tenantId: rec.tenantId,
        modelCode: rec.modelCode,
        branchId: rec.branchId,
        state: rec.state,
        data: projectReadableFields(rec.dataJson as Record<string, unknown>, modelCode, fieldRules, securityContext),
      }));

    return { success: true, data: visibleRows, correlationId: req.correlationId };
  }

  @Post('records/:modelCode')
  @RequirePermissions('settings.write')
  async createDynamicRecord(
    @Param('modelCode') modelCode: string,
    @Body() body: { data: Record<string, unknown>; branchId?: string },
    @Req() req: ScopedRequest
  ) {
    const tenantId = this.resolveTenantId(req);
    if (!body || typeof body.data !== 'object' || body.data === null || Array.isArray(body.data)) {
      throw new BadRequestException('Record data payload must be a JSON object.');
    }
    await this.assertDynamicModelReady(tenantId, modelCode);
    const model = await this.getTenantModel(tenantId, modelCode);
    if (!model) throw new NotFoundException('Metadata model not found.');
    const { fieldRules } = await this.loadRulesForModel(modelCode, tenantId);

    const securityContext = {
      userId: req.user.sub,
      email: req.user.email,
      tenantId,
      roleCodes: [req.user.role],
      groupCodes: [],
      branchIds: req.user.branchIds,
      activeBranchId: req.activeBranchId,
      isSuperAdmin: req.user.role === 'super_admin',
    };
    try {
      assertWritableFields(body.data, modelCode, fieldRules, securityContext);
    } catch (error) {
      if (error instanceof Error) throw new ForbiddenException(error.message);
      throw error;
    }
    const requestedBranchId = typeof body.branchId === 'string' && body.branchId.trim() ? body.branchId.trim() : undefined;
    const branchId = requestedBranchId || req.activeBranchId || (req.user.branchIds.length === 1 ? req.user.branchIds[0] : undefined);
    if (!branchId) {
      throw new BadRequestException('A target branchId is required to create a dynamic record.');
    }
    if (!req.user.branchIds.includes(branchId)) {
      throw new ForbiddenException('You cannot create records in an unassigned branch.');
    }
    const inserted = this.models.insertDynamicRecord(tenantId, modelCode, body.data, { branchId }, model);
    if (!inserted.ok) throw new BadRequestException(inserted.error);
    const persisted = await this.prisma.dynamicRecord.create({
      data: {
        id: inserted.value.id,
        tenantId,
        modelCode,
        branchId: inserted.value.branchId ?? null,
        state: inserted.value.state,
        dataJson: inserted.value.data as never,
        createdBy: req.user.email,
      },
    });
    return {
      success: true,
      data: { id: persisted.id, tenantId: persisted.tenantId, modelCode: persisted.modelCode, branchId: persisted.branchId, state: persisted.state, data: persisted.dataJson },
      correlationId: req.correlationId,
    };
  }

  @Get('ui-documents')
  @RequirePermissions('settings.read')
  async listUiDocuments(@Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const documents = await this.prisma.uiDocument.findMany({
      where: { tenantId },
      include: { versions: { orderBy: { version: 'desc' } } },
      orderBy: { updatedAt: 'desc' },
    });
    const data = documents.map((document) => ({
      ...((document.draftSchemaJson ?? document.publishedSchemaJson ?? {}) as Record<string, unknown>),
      id: document.id,
      code: document.code,
      tenantId: document.tenantId,
      moduleCode: document.moduleCode,
      modelCode: document.modelCode,
      version: (document.draftSchemaJson as { version?: number } | null)?.version ?? document.activeVersion,
      status: document.status,
      updatedAt: document.updatedAt.toISOString(),
      versions: document.versions.map((version) => ({ version: version.version, publishedBy: version.publishedBy, changelog: version.changelog, createdAt: version.createdAt.toISOString() })),
    }));
    return { success: true, data, correlationId: req.correlationId };
  }

  @Put('ui-documents/:code/draft')
  @RequirePermissions('settings.write')
  async saveUiDocumentDraft(
    @Param('code') code: string,
    @Body() body: unknown,
    @Req() req: ScopedRequest
  ) {
    const parsed = uiDocumentSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    const tenantId = this.resolveTenantId(req);
    await this.assertModuleInstalledForModel(tenantId, parsed.data.modelCode);
    const model = await this.getTenantModel(tenantId, parsed.data.modelCode);
    if (!model) throw new BadRequestException(`Unknown modelCode "${parsed.data.modelCode}".`);
    if (parsed.data.moduleCode !== model.moduleCode) {
      throw new ForbiddenException('UI document module must match the installed model module.');
    }
    const validation = validateUiDocumentAgainstModel(parsed.data, model);
    if (!validation.valid) {
      throw new BadRequestException(validation.errors.join('; '));
    }
    const draft = { ...parsed.data, tenantId, code, version: 0, status: 'draft' as const };
    const saved = await this.prisma.uiDocument.upsert({
      where: { tenantId_code: { tenantId, code } },
      update: {
        moduleCode: model.moduleCode,
        modelCode: model.code,
        kind: parsed.data.viewType,
        titleEn: parsed.data.titleEn,
        titleAr: parsed.data.titleAr,
        status: 'draft',
        draftSchemaJson: draft as never,
        draftUpdatedAt: new Date(),
      },
      create: {
        tenantId,
        code,
        moduleCode: model.moduleCode,
        modelCode: model.code,
        kind: parsed.data.viewType,
        titleEn: parsed.data.titleEn,
        titleAr: parsed.data.titleAr,
        status: 'draft',
        activeVersion: 0,
        draftSchemaJson: draft as never,
      },
    });
    return { success: true, data: { ...draft, id: saved.id, updatedAt: saved.updatedAt.toISOString() }, correlationId: req.correlationId };
  }

  @Post('ui-documents/:code/publish')
  @RequirePermissions('settings.write')
  async publishUiDocument(
    @Param('code') code: string,
    @Body() body: { changelog?: string },
    @Req() req: ScopedRequest
  ) {
    const tenantId = this.resolveTenantId(req);
    const document = await this.prisma.uiDocument.findUnique({ where: { tenantId_code: { tenantId, code } } });
    if (!document || !document.draftSchemaJson) throw new NotFoundException('UI document draft not found.');
    const versionNumber = document.activeVersion + 1;
    const publishedSchema = { ...(document.draftSchemaJson as Record<string, unknown>), version: versionNumber, status: 'published' };
    const result = await this.prisma.$transaction(async (tx) => {
      const version = await tx.uiDocumentVersion.create({
        data: { documentId: document.id, version: versionNumber, schemaJson: publishedSchema as Prisma.InputJsonValue, publishedBy: req.user.email, changelog: body?.changelog || '' },
      });
      const updated = await tx.uiDocument.update({
        where: { id: document.id },
        data: { activeVersion: versionNumber, status: 'published', publishedSchemaJson: publishedSchema as Prisma.InputJsonValue, draftSchemaJson: Prisma.DbNull, draftUpdatedAt: null },
      });
      return { document: updated, version };
    });
    return { success: true, data: { document: result.document, version: result.version }, correlationId: req.correlationId };
  }

  @Post('ui-documents/:code/rollback')
  @RequirePermissions('settings.write')
  async rollbackUiDocument(
    @Param('code') code: string,
    @Body() body: { version: number },
    @Req() req: ScopedRequest
  ) {
    const tenantId = this.resolveTenantId(req);
    const document = await this.prisma.uiDocument.findUnique({ where: { tenantId_code: { tenantId, code } } });
    if (!document) throw new NotFoundException('UI document not found.');
    const versionNumber = Number(body?.version);
    if (!Number.isInteger(versionNumber) || versionNumber <= 0) {
      throw new BadRequestException('A valid positive integer version is required.');
    }
    const version = await this.prisma.uiDocumentVersion.findUnique({
      where: { documentId_version: { documentId: document.id, version: versionNumber } },
    });
    if (!version) throw new NotFoundException('UI document version not found.');
    const rolled = await this.prisma.uiDocument.update({
      where: { id: document.id },
      data: { activeVersion: version.version, status: 'published', publishedSchemaJson: version.schemaJson as Prisma.InputJsonValue, draftSchemaJson: Prisma.DbNull, draftUpdatedAt: null },
    });
    return { success: true, data: { document: rolled, version }, correlationId: req.correlationId };
  }

  @Get('secrets')
  @RequirePermissions('settings.read')
  async listSecrets(@Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const items = await this.prisma.secretRef.findMany({
      where: { tenantId },
      select: { id: true, scope: true, key: true, maskedPreview: true, keyVersion: true, updatedAt: true },
    });
    return { success: true, data: items, correlationId: req.correlationId };
  }

  @Put('secrets')
  @RequirePermissions('settings.write')
  async upsertSecret(
    @Body() body: { key: string; scope?: string; value: string },
    @Req() req: ScopedRequest
  ) {
    if (typeof body?.key !== 'string' || !body.key.trim() || typeof body?.value !== 'string' || !body.value) {
      throw new BadRequestException('Secret key and value are required.');
    }
    const tenantId = this.resolveTenantId(req);
    const encrypted = this.vault.encryptSecret({
      id: body.key.trim(),
      tenantId,
      key: body.key.trim(),
      provider: body.scope || 'tenant',
      plaintext: body.value,
    });
    {
      await this.prisma.secretRef.upsert({
        where: {
          tenantId_scope_key: {
            tenantId,
            scope: body.scope || 'tenant',
            key: body.key.trim(),
          },
        },
        update: {
          encryptedCiphertext: encrypted.cipherText,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          maskedPreview: encrypted.maskedPreview,
          keyVersion: { increment: 1 },
        },
        create: {
          tenantId,
          scope: body.scope || 'tenant',
          key: body.key.trim(),
          encryptedCiphertext: encrypted.cipherText,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          maskedPreview: encrypted.maskedPreview,
        },
      });
    }
    return {
      success: true,
      data: { key: body.key.trim(), maskedPreview: encrypted.maskedPreview },
      correlationId: req.correlationId,
    };
  }

  @Get('outbox')
  @RequirePermissions('settings.read')
  async listOutbox(@Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const events = await this.prisma.outboxEvent.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { success: true, data: events, correlationId: req.correlationId };
  }

  @Patch('outbox/:id/retry')
  @RequirePermissions('settings.write')
  async retryOutbox(@Param('id') id: string, @Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const existing = await this.prisma.outboxEvent.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!existing) throw new NotFoundException('Outbox event not found.');
    const updated = await this.prisma.outboxEvent.update({
      where: { id: existing.id },
      data: { status: 'pending', nextRetryAt: new Date(), lastError: null, processedAt: null },
    });
    return { success: true, data: updated, correlationId: req.correlationId };
  }
}
