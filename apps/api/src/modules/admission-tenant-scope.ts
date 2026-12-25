export function buildGuardianTenantScope(guardianId: string, tenantId: string) {
  return {
    where: { id: guardianId, tenantId },
    select: { id: true },
  } as const;
}

export function buildAdmissionBranchScope(
  admissionId: string,
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  return {
    id: admissionId,
    branchId: activeBranchId ? activeBranchId : { in: [...branchIds] },
  };
}
