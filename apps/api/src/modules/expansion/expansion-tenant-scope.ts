export function buildTenantBranchRelationScope(
  tenantId: string,
  branchIds: readonly string[],
  activeBranchId?: string,
  allowAllBranches = false,
) {
  return {
    organization: { tenantId },
    ...(activeBranchId ? { id: activeBranchId } : allowAllBranches ? {} : { id: { in: [...branchIds] } }),
  };
}

export function buildAnnouncementTenantScope(
  tenantId: string,
  branchIds: readonly string[],
  activeBranchId?: string,
  allowAllBranches = false,
) {
  return {
    OR: [
      { branchId: null },
      { branch: buildTenantBranchRelationScope(tenantId, branchIds, activeBranchId, allowAllBranches) },
    ],
  };
}

export function buildActiveTenantUsersScope(tenantId: string) {
  return {
    isActive: true,
    tenantMemberships: { some: { tenantId, status: 'active' } },
  };
}

export function buildTenantTeacherScope(tenantId: string) {
  return {
    employee: { branch: { organization: { tenantId } } },
  };
}
