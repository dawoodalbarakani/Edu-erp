export function buildGuardianTenantScope(guardianId: string, tenantId: string) {
  return {
    where: { id: guardianId, tenantId },
    select: { id: true },
  } as const;
}
