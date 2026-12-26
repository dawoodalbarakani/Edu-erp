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
