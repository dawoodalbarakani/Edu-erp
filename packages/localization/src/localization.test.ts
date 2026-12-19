import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalizationRegistry, getDirectionForLanguage, CORE_SYSTEM_MESSAGES } from '../src/index';

test('LocalizationRegistry translates correctly in Arabic (RTL) and English (LTR)', () => {
  const registry = new LocalizationRegistry();
  registry.registerNamespace('erp', {
    en: { welcome: 'Welcome to Momken ERP', students: 'Students' },
    ar: { welcome: 'مرحباً بك في نظام ممكن ERP', students: 'الطلاب' },
  });

  const arText = registry.translate('erp', 'welcome', 'ar');
  const enText = registry.translate('erp', 'welcome', 'en');

  assert.equal(arText, 'مرحباً بك في نظام ممكن ERP');
  assert.equal(enText, 'Welcome to Momken ERP');
  assert.equal(getDirectionForLanguage('ar'), 'rtl');
  assert.equal(getDirectionForLanguage('en'), 'ltr');
});

test('LocalizationRegistry resolves system messages with Arabic font styling support', () => {
  const registry = new LocalizationRegistry();
  const msg = registry.resolveMessage('ERR_RBAC_DENIED', 'ar', CORE_SYSTEM_MESSAGES);

  assert.equal(msg.title, 'صلاحية غير كافية');
  assert.equal(msg.body, 'لا يملك دورك أو مجموعتك صلاحية تنفيذ هذا الإجراء.');
  assert.equal(msg.severity, 'error');
});
