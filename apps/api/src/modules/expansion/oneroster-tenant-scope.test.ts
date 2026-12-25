import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOneRosterAssessmentScope,
  buildOneRosterBranchScope,
  buildOneRosterEnrollmentScope,
  buildOneRosterGradeScope,
  buildOneRosterStudentScope,
} from './oneroster-tenant-scope';

const tenantId = 'tenant-a';
const branchScope = { organization: { tenantId } };

test('OneRoster branch and student queries are scoped to the token tenant', () => {
  assert.deepEqual(buildOneRosterBranchScope(tenantId), branchScope);
  assert.deepEqual(buildOneRosterStudentScope(tenantId), { branch: branchScope });
});

test('OneRoster enrollment queries constrain the enrollment and both related records', () => {
  assert.deepEqual(buildOneRosterEnrollmentScope(tenantId), {
    branch: branchScope,
    student: { branch: branchScope },
    section: { branch: branchScope },
  });
});

test('OneRoster assessment and grade queries constrain every tenant-owned relation', () => {
  assert.deepEqual(buildOneRosterAssessmentScope(tenantId), {
    examination: { branch: branchScope },
    subject: { organization: { tenantId } },
  });
  assert.deepEqual(buildOneRosterGradeScope(tenantId), {
    student: { branch: branchScope },
    assessment: { examination: { branch: branchScope } },
    subject: { organization: { tenantId } },
  });
});
