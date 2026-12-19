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
  UiDocumentRegistry,
  UiDocumentSchema,
  validateUiDocumentAgainstModel,
} from '@momken/ui-platform';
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
  private readonly uiDocs = new UiDocumentRegistry();
  private readonly vault: SecretsVault;

  constructor(private readonly prisma: PrismaService) {
    this.kernel = new ErpKernel();
    const manifests: ErpModuleManifest[] = [
      baseModuleManifest,
      partyModuleManifest,
      schoolModuleManifest,
      inventoryModuleManifest,
    ];
    for (const m of manifests) {
      this.kernel.registerManifest(m);
      for (const model of m.models) this.models.registerModel(model);
      for (const doc of m.uiDocuments) {
        this.uiDocs.saveDraft(doc);
        this.uiDocs.publish(doc.code, 'system@momken.erp', 'Initial seed');
      }
    }
    const masterKey =
      process.env.SECRETS_MASTER_KEY || 'momken-dev-master-key-change-in-prod-32';
    this.vault = new SecretsVault(masterKey);
  }

  private resolveTenantId(req: ScopedRequest): string {
    const header = req.headers['x-tenant-id'];
    if (typeof header === 'string' && header.trim()) return header.trim();
    return 'MANARA-TENANT';
  }

  @Get('kernel/modules')
  @RequirePermissions('settings.read')
  async listKernelModules(@Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const manifests = this.kernel.listManifests();
    const installations = await this.prisma.tenantModuleInstallation
      .findMany({ where: { tenant: { code: tenantId } } })
      .catch(() => []);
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
      const state = this.kernel.installForTenant(tenantId, code);
      const manifest = this.kernel.getManifest(code);
      const tenant = await this.prisma.tenant.findFirst({ where: { code: tenantId } });
      if (tenant && manifest) {
        await this.prisma.tenantModuleInstallation.upsert({
          where: { tenantId_moduleCode: { tenantId: tenant.id, moduleCode: code } },
          update: { status: 'installed', version: manifest.version },
          create: {
            tenantId: tenant.id,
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
      const state = this.kernel.disableForTenant(tenantId, code);
      const tenant = await this.prisma.tenant.findFirst({ where: { code: tenantId } });
      if (tenant) {
        await this.prisma.tenantModuleInstallation.updateMany({
          where: { tenantId: tenant.id, moduleCode: code },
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
    return {
      success: true,
      data: this.models.listModels(),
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
    const res = this.models.addCustomField(code, { ...field, isCustom: true });
    if (!res.ok) throw new BadRequestException(res.error);

    const dbModel = await this.prisma.irModel.findUnique({ where: { code } }).catch(() => null);
    if (dbModel) {
      await this.prisma.irField.upsert({
        where: { modelId_name: { modelId: dbModel.id, name: field.name } },
        update: {
          labelEn: field.labelEn,
          labelAr: field.labelAr,
          fieldType: field.fieldType,
          required: Boolean(field.required),
          isCustom: true,
          computedExpr: field.computedExpr ?? null,
        },
        create: {
          modelId: dbModel.id,
          name: field.name,
          labelEn: field.labelEn,
          labelAr: field.labelAr,
          fieldType: field.fieldType,
          required: Boolean(field.required),
          isCustom: true,
          computedExpr: field.computedExpr ?? null,
        },
      });
    }
    return { success: true, data: res.value, correlationId: req.correlationId };
  }

  private async loadRulesForModel(modelCode: string) {
    const [rawRecordRules, rawFieldRules] = await Promise.all([
      this.prisma.irRecordRule.findMany({ where: { modelCode, isActive: true } }).catch(() => []),
      this.prisma.irFieldRule.findMany({ where: { modelCode } }).catch(() => []),
    ]);

    const recordRules: IrRecordRule[] = rawRecordRules.map((r) => ({
      id: r.id,
      modelCode: r.modelCode,
      nameEn: r.nameEn,
      nameAr: r.nameAr,
      isGlobal: r.isGlobal,
      roleCodes: r.roleCodes,
      domain: r.domainJson as DomainNode,
      permRead: r.permRead,
      permWrite: r.permWrite,
      permCreate: r.permCreate,
      permDelete: r.permDelete,
    }));

    const fieldRules: IrFieldRule[] = rawFieldRules.map((f) => ({
      modelCode: f.modelCode,
      fieldName: f.fieldName,
      roleCodes: f.roleCodes,
      canRead: f.canRead,
      canWrite: f.canWrite,
    }));

    return { recordRules, fieldRules };
  }

  @Get('records/:modelCode')
  @RequirePermissions('settings.read')
  async listDynamicRecords(@Param('modelCode') modelCode: string, @Req() req: ScopedRequest) {
    const model = this.models.getModel(modelCode);
    if (!model) throw new NotFoundException(`Model "${modelCode}" not found.`);

    const tenantId = this.resolveTenantId(req);
    const { recordRules, fieldRules } = await this.loadRulesForModel(modelCode);
    const allowedFields = new Set(['tenantId', 'branchId', 'state', ...model.fields.map((f) => f.name)]);

    // Build parameterized Prisma where filter from active security record rules
    buildRecordSecurityPrismaWhere(
      recordRules,
      'read',
      [req.user.role],
      allowedFields,
      { tenantId, branchIds: req.user.branchIds }
    );

    const rows = this.models
      .queryDynamicRecords(tenantId, modelCode)
      .filter((rec) =>
        evaluateRecordAccessInMemory(
          recordRules,
          'read',
          [req.user.role],
          { tenantId: rec.tenantId, branchId: rec.branchId, state: rec.state, ...rec.data },
          allowedFields,
          { tenantId, branchIds: req.user.branchIds }
        )
      )
      .map((rec) => ({
        ...rec,
        data: projectReadableFields(rec.data, fieldRules, [req.user.role]),
      }));

    return { success: true, data: rows, correlationId: req.correlationId };
  }

  @Post('records/:modelCode')
  @RequirePermissions('settings.write')
  async createDynamicRecord(
    @Param('modelCode') modelCode: string,
    @Body() body: { data: Record<string, unknown>; branchId?: string },
    @Req() req: ScopedRequest
  ) {
    const model = this.models.getModel(modelCode);
    if (!model) throw new NotFoundException(`Model "${modelCode}" not found.`);
    const tenantId = this.resolveTenantId(req);
    const { fieldRules } = await this.loadRulesForModel(modelCode);

    const writeCheck = assertWritableFields(
      Object.keys(body.data || {}),
      fieldRules,
      [req.user.role]
    );
    if (!writeCheck.ok) {
      throw new ForbiddenException(`Field write denied: ${writeCheck.deniedFields.join(', ')}`);
    }

    const inserted = this.models.insertDynamicRecord(
      tenantId,
      modelCode,
      body.data || {},
      body.branchId || req.activeBranchId
    );
    if (!inserted.ok) throw new BadRequestException(inserted.error);

    const tenant = await this.prisma.tenant.findFirst({ where: { code: tenantId } }).catch(() => null);
    if (tenant) {
      await this.prisma.dynamicRecord.create({
        data: {
          id: inserted.value.id,
          tenantId: tenant.id,
          modelCode,
          branchId: inserted.value.branchId ?? null,
          state: inserted.value.state,
          dataJson: inserted.value.data as never,
          createdBy: req.user.email,
        },
      });
    }

    return { success: true, data: inserted.value, correlationId: req.correlationId };
  }

  @Get('ui-documents')
  @RequirePermissions('settings.read')
  async listUiDocuments(@Req() req: ScopedRequest) {
    return {
      success: true,
      data: this.uiDocs.list(),
      correlationId: req.correlationId,
    };
  }

  @Put('ui-documents/:code/draft')
  @RequirePermissions('settings.write')
  async saveUiDocumentDraft(
    @Param('code') code: string,
    @Body() body: unknown,
    @Req() req: ScopedRequest
  ) {
    const parsed = UiDocumentSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
    }
    const model = this.models.getModel(parsed.data.modelCode);
    if (!model) {
      throw new BadRequestException(`Unknown modelCode "${parsed.data.modelCode}".`);
    }
    const validation = validateUiDocumentAgainstModel(parsed.data, model);
    if (!validation.valid) {
      throw new BadRequestException(validation.errors.join('; '));
    }
    const entry = this.uiDocs.saveDraft({ ...parsed.data, code });
    return { success: true, data: entry, correlationId: req.correlationId };
  }

  @Post('ui-documents/:code/publish')
  @RequirePermissions('settings.write')
  async publishUiDocument(
    @Param('code') code: string,
    @Body() body: { changelog?: string },
    @Req() req: ScopedRequest
  ) {
    try {
      const version = this.uiDocs.publish(code, req.user.email, body?.changelog || '');
      return { success: true, data: version, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Unable to publish UIDocument.');
    }
  }

  @Post('ui-documents/:code/rollback')
  @RequirePermissions('settings.write')
  async rollbackUiDocument(
    @Param('code') code: string,
    @Body() body: { version: number },
    @Req() req: ScopedRequest
  ) {
    try {
      const rolled = this.uiDocs.rollback(code, Number(body.version));
      return { success: true, data: rolled, correlationId: req.correlationId };
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Unable to rollback UIDocument.');
    }
  }

  @Get('secrets')
  @RequirePermissions('settings.read')
  async listSecrets(@Req() req: ScopedRequest) {
    const tenantId = this.resolveTenantId(req);
    const items = await this.prisma.secretRef
      .findMany({
        where: { tenant: { code: tenantId } },
        select: { id: true, scope: true, key: true, maskedPreview: true, keyVersion: true, updatedAt: true },
      })
      .catch(() => []);
    return { success: true, data: items, correlationId: req.correlationId };
  }

  @Put('secrets')
  @RequirePermissions('settings.write')
  async upsertSecret(
    @Body() body: { key: string; scope?: string; value: string },
    @Req() req: ScopedRequest
  ) {
    if (!body?.key?.trim() || !body?.value) {
      throw new BadRequestException('Secret key and value are required.');
    }
    const tenantCode = this.resolveTenantId(req);
    const encrypted = this.vault.encryptSecret({
      id: body.key.trim(),
      tenantId: tenantCode,
      key: body.key.trim(),
      provider: body.scope || 'tenant',
      plaintext: body.value,
    });
    const tenant = await this.prisma.tenant.findFirst({ where: { code: tenantCode } }).catch(() => null);
    if (tenant) {
      await this.prisma.secretRef.upsert({
        where: {
          tenantId_scope_key: {
            tenantId: tenant.id,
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
          tenantId: tenant.id,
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
    const tenantCode = this.resolveTenantId(req);
    const events = await this.prisma.outboxEvent
      .findMany({
        where: { tenant: { code: tenantCode } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      })
      .catch(() => []);
    return { success: true, data: events, correlationId: req.correlationId };
  }

  @Patch('outbox/:id/retry')
  @RequirePermissions('settings.write')
  async retryOutbox(@Param('id') id: string, @Req() req: ScopedRequest) {
    const updated = await this.prisma.outboxEvent
      .update({
        where: { id },
        data: { status: 'pending', nextRetryAt: new Date(), lastError: null },
      })
      .catch(() => null);
    if (!updated) throw new NotFoundException('Outbox event not found.');
    return { success: true, data: updated, correlationId: req.correlationId };
  }
}
