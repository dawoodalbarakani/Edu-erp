export function buildLibraryBookBranchScope(
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  return {
    copies: {
      some: {
        branchId: activeBranchId ? activeBranchId : { in: [...branchIds] },
      },
    },
  };
}

export function buildInventoryItemBranchScope(
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  return {
    movements: {
      some: {
        warehouse: {
          branchId: activeBranchId ? activeBranchId : { in: [...branchIds] },
        },
      },
    },
  };
}

export function buildPayrollLineBranchScope(
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  return {
    employee: {
      branchId: activeBranchId ? activeBranchId : { in: [...branchIds] },
    },
  };
}

export function buildAnnouncementBranchScope(
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  return {
    OR: [
      { branchId: null },
      { branchId: activeBranchId ? activeBranchId : { in: [...branchIds] } },
    ],
  };
}

export function buildMaintenanceBranchScope(
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  return {
    branchId: activeBranchId ? activeBranchId : { in: [...branchIds] },
  };
}

export function buildTransportRouteBranchScope(
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  const branchScope = activeBranchId ? activeBranchId : { in: [...branchIds] };
  return {
    branchId: branchScope,
    OR: [
      { vehicleId: null },
      { vehicle: { is: { branchId: branchScope } } },
    ],
  };
}
