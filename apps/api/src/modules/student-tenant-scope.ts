export function buildStudentBranchScope(
  studentId: string,
  branchIds: readonly string[],
  activeBranchId?: string,
) {
  return {
    id: studentId,
    branchId: activeBranchId ? activeBranchId : { in: [...branchIds] },
  };
}
