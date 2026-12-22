import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePasswordStrength,
  generateMonthlyFinancialPeriods,
  getAuthorizedBranchIds,
  hasRequiredPermissions,
  isSafeRedirectPath,
  maskEmailAddress,
  parseSessionDeviceLabel,
  resolveDefaultLoginContext,
  validateEmailAddress,
  validateFiscalYearRange,
  validateSetupCode,
  validateUsernameOrEmail,
} from './auth-security';

test('evaluatePasswordStrength enforces enterprise complexity rules accurately', () => {
  const empty = evaluatePasswordStrength('');
  assert.equal(empty.score, 0);
  assert.equal(empty.level, 'weak');
  assert.equal(empty.meetsEnterprisePolicy, false);

  const weak = evaluatePasswordStrength('password');
  assert.equal(weak.level, 'weak');
  assert.equal(weak.meetsEnterprisePolicy, false);

  const good = evaluatePasswordStrength('ManaraErp2026');
  assert.equal(good.checks.minLength, true);
  assert.equal(good.checks.hasUpper, true);
  assert.equal(good.checks.hasLower, true);
  assert.equal(good.checks.hasNumber, true);
  assert.equal(good.meetsEnterprisePolicy, true);

  const strong = evaluatePasswordStrength('Manara!Erp#2026');
  assert.equal(strong.score, 4);
  assert.equal(strong.level, 'strong');
  assert.equal(strong.meetsEnterprisePolicy, true);
});

test('validateEmailAddress validates normal emails and rejects malformed values', () => {
  assert.equal(validateEmailAddress('admin@manara.edu.sa'), true);
  assert.equal(validateEmailAddress('invalid-email'), false);
  assert.equal(validateEmailAddress('a@b'), false);
  assert.equal(validateEmailAddress(''), false);
});

test('isSafeRedirectPath prevents open redirects and preserves relative routes', () => {
  assert.equal(isSafeRedirectPath('/sis/students'), '/sis/students');
  assert.equal(isSafeRedirectPath('/admissions?stage=inquiry'), '/admissions?stage=inquiry');
  assert.equal(isSafeRedirectPath('https://evil.example/steal'), '/');
  assert.equal(isSafeRedirectPath('//evil.example/phish'), '/');
  assert.equal(isSafeRedirectPath('/\\evil.example'), '/');
  assert.equal(isSafeRedirectPath('javascript:alert(1)'), '/');
  assert.equal(isSafeRedirectPath(null), '/');
});

test('hasRequiredPermissions and getAuthorizedBranchIds enforce strict RBAC and branch scoping', () => {
  assert.equal(hasRequiredPermissions(['students.read'], ['students.read'], 'teacher'), true);
  assert.equal(hasRequiredPermissions(['students.read'], ['students.write'], 'teacher'), false);
  assert.equal(hasRequiredPermissions([], ['settings.write'], 'super_admin'), true);
  assert.equal(hasRequiredPermissions([], [], 'parent'), true);

  assert.deepEqual(
    getAuthorizedBranchIds(['br-riyadh'], ['br-riyadh', 'br-jeddah'], false),
    ['br-riyadh']
  );
  assert.deepEqual(
    getAuthorizedBranchIds([], ['br-riyadh', 'br-jeddah'], false),
    []
  );
  assert.deepEqual(
    getAuthorizedBranchIds([], ['br-riyadh', 'br-jeddah'], true),
    ['br-riyadh', 'br-jeddah']
  );
});

test('parseSessionDeviceLabel and maskEmailAddress format session info cleanly', () => {
  assert.equal(
    parseSessionDeviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'),
    'Safari · iPhone'
  );
  assert.equal(
    parseSessionDeviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'),
    'Chrome · Windows'
  );
  assert.equal(maskEmailAddress('admin@manara.edu.sa'), 'ad***@manara.edu.sa');
});

test('validateSetupCode, validateUsernameOrEmail, and validateFiscalYearRange enforce clean bounds', () => {
  assert.equal(validateSetupCode('MNR-HQ'), true);
  assert.equal(validateSetupCode('RYD_01'), true);
  assert.equal(validateSetupCode('A'), false);
  assert.equal(validateSetupCode('bad code!'), false);

  assert.equal(validateUsernameOrEmail('admin@manara.edu.sa'), true);
  assert.equal(validateUsernameOrEmail('admin.user'), true);
  assert.equal(validateUsernameOrEmail('ab'), false);
  assert.equal(validateUsernameOrEmail('bad@email'), false);

  assert.equal(validateFiscalYearRange('2026-01-01', '2026-12-31'), true);
  assert.equal(validateFiscalYearRange('2026-12-31', '2026-01-01'), false);
  assert.equal(validateFiscalYearRange('2026-01-01', '2026-01-01'), false);
});

test('generateMonthlyFinancialPeriods creates 12 monthly periods for a calendar fiscal year', () => {
  const periods = generateMonthlyFinancialPeriods('2026-01-01', '2026-12-31');
  assert.equal(periods.length, 12);
  assert.equal(periods[0].code, '2026-01');
  assert.equal(periods[11].code, '2026-12');
});

test('resolveDefaultLoginContext picks last-used FY or current year, first org, and first matching branch', () => {
  const organizations = [{ id: 'org-1' }, { id: 'org-2' }];
  const branches = [
    { id: 'br-2a', organizationId: 'org-2' },
    { id: 'br-1a', organizationId: 'org-1' },
    { id: 'br-1b', organizationId: 'org-1' },
  ];
  const fiscalYears = [
    { id: 'fy-2025', organizationId: 'org-1', code: 'FY-2025', startDate: '2025-01-01', endDate: '2025-12-31' },
    { id: 'fy-2026', organizationId: 'org-1', code: 'FY-2026', startDate: '2026-01-01', endDate: '2026-12-31' },
    { id: 'fy-2027', organizationId: 'org-1', code: 'FY-2027', startDate: '2027-01-01', endDate: '2027-12-31' },
  ];

  // Defaults to first org, first matching branch, and current year when no last-used FY is set
  const current = resolveDefaultLoginContext({
    organizations,
    branches,
    fiscalYears,
    lastUsedFiscalYear: null,
    referenceDate: new Date('2026-06-15T00:00:00Z'),
  });
  assert.deepEqual(current, {
    organizationId: 'org-1',
    branchId: 'br-1a',
    fiscalYearId: 'fy-2026',
  });

  // Prefers valid last-used financial year (by id or code)
  const lastUsed = resolveDefaultLoginContext({
    organizations,
    branches,
    fiscalYears,
    lastUsedFiscalYear: 'FY-2025',
    referenceDate: new Date('2026-06-15T00:00:00Z'),
  });
  assert.deepEqual(lastUsed, {
    organizationId: 'org-1',
    branchId: 'br-1a',
    fiscalYearId: 'fy-2025',
  });

  // Falls back to current year if last-used FY no longer exists
  const stale = resolveDefaultLoginContext({
    organizations,
    branches,
    fiscalYears,
    lastUsedFiscalYear: 'FY-1999',
    referenceDate: new Date('2026-06-15T00:00:00Z'),
  });
  assert.equal(stale.fiscalYearId, 'fy-2026');
});

