export function buildDynamicRecordTenantScope(
  tenantId: string,
  modelCode: string,
  branchIds: readonly string[],
  activeBranchId?: string,
  isSuperAdmin = false,
) {
  return {
    tenantId,
    modelCode,
    ...(activeBranchId
      ? { branchId: activeBranchId }
      : isSuperAdmin
        ? {}
        : { branchId: { in: [...branchIds] } }),
  };
}
