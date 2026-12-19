import type { Language } from '@momken/shared';

export type TenantIsolationMode = 'shared_rls' | 'dedicated_schema' | 'dedicated_db';
export type TenantStatus = 'active' | 'suspended' | 'provisioning';

export interface TenantDef {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  isolationMode: TenantIsolationMode;
  plan: 'on_prem' | 'starter' | 'enterprise';
  status: TenantStatus;
  defaultLanguage: Language;
  defaultCurrency: string;
  createdAt: string;
}

export interface TenantMembership {
  id: string;
  tenantId: string;
  userId: string;
  roleCodes: string[];
  groupCodes: string[];
  branchIds: string[];
  defaultBranchId: string | null;
  isDefaultTenant: boolean;
  status: 'active' | 'invited' | 'suspended';
}

export interface IdentityUser {
  id: string;
  email: string;
  displayNameEn: string;
  displayNameAr: string;
  preferredLanguage: Language;
  mfaEnabled: boolean;
  isActive: boolean;
  lastLoginAt?: string;
}

export interface AuthenticatedContext {
  userId: string;
  email: string;
  tenantId: string;
  roleCodes: string[];
  groupCodes: string[];
  branchIds: string[];
  activeBranchId?: string;
  isSuperAdmin: boolean;
}

export interface ServiceApiKeyDef {
  id: string;
  tenantId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: string[];
  expiresAt?: string;
  revokedAt?: string;
}

export class TenantAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantAccessError';
  }
}

export function assertTenantMembership(
  tenant: TenantDef,
  membership: TenantMembership | undefined
): TenantMembership {
  if (tenant.status !== 'active') {
    throw new TenantAccessError(`Tenant "${tenant.slug}" is currently ${tenant.status}.`);
  }
  if (!membership || membership.status !== 'active' || membership.tenantId !== tenant.id) {
    throw new TenantAccessError('User does not hold an active membership in this tenant.');
  }
  return membership;
}

export function resolveBranchScope(
  ctx: Pick<AuthenticatedContext, 'isSuperAdmin' | 'branchIds'>,
  requestedBranchId?: string
): string | undefined {
  if (!ctx.isSuperAdmin && ctx.branchIds.length === 0) {
    throw new TenantAccessError('No branch access is assigned to this account.');
  }
  if (!requestedBranchId || requestedBranchId === 'all') {
    if (!ctx.isSuperAdmin && ctx.branchIds.length === 1) {
      return ctx.branchIds[0];
    }
    // Multi-branch callers must scope queries to ctx.branchIds when no branch is selected.
    return undefined;
  }
  if (!ctx.isSuperAdmin && !ctx.branchIds.includes(requestedBranchId)) {
    throw new TenantAccessError(`Access denied for branch "${requestedBranchId}".`);
  }
  return requestedBranchId;
}
