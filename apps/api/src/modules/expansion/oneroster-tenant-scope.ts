const branchTenant = (tenantId: string) => ({ organization: { tenantId } });

export function buildOneRosterBranchScope(tenantId: string) {
  return branchTenant(tenantId);
}

export function buildOneRosterStudentScope(tenantId: string) {
  return { branch: branchTenant(tenantId) };
}

export function buildOneRosterEnrollmentScope(tenantId: string) {
  return {
    branch: branchTenant(tenantId),
    student: { branch: branchTenant(tenantId) },
    section: { branch: branchTenant(tenantId) },
  };
}

export function buildOneRosterAssessmentScope(tenantId: string) {
  return {
    examination: { branch: branchTenant(tenantId) },
    subject: { organization: { tenantId } },
  };
}

export function buildOneRosterGradeScope(tenantId: string) {
  return {
    student: { branch: branchTenant(tenantId) },
    assessment: { examination: { branch: branchTenant(tenantId) } },
    subject: { organization: { tenantId } },
  };
}
