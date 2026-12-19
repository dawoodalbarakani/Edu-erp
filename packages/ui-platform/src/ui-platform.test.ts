import assert from 'node:assert/strict';
import test from 'node:test';
import {
  UiDocumentRegistry,
  uiDocumentSchema,
  validateUiDocumentAgainstModel,
  type UiDocumentSchema,
} from './index';

const document: UiDocumentSchema = {
  id: 'ui-test-students',
  code: 'school.students.test',
  tenantId: 'test-tenant',
  moduleCode: 'school',
  modelCode: 'school.student',
  viewType: 'list',
  version: 1,
  status: 'draft',
  titleEn: 'Students',
  titleAr: 'الطلاب',
  layout: { frame: 'fluid' },
  dataSource: { endpoint: '/api/v1/students' },
  actions: [],
  nodes: [
    {
      type: 'data_table',
      id: 'students-table',
      columns: [{ field: 'studentNo', sortable: true }],
    },
  ],
  updatedAt: '2026-12-19T00:00:00.000Z',
};

test('UI document package exports a working schema and validator', () => {
  assert.equal(uiDocumentSchema.safeParse(document).success, true);
  assert.deepEqual(validateUiDocumentAgainstModel(document), { valid: true, errors: [] });
});

test('UI document registry saves and publishes versions', () => {
  const registry = new UiDocumentRegistry();
  const draft = registry.saveDraft(document);

  assert.equal(draft.status, 'draft');
  assert.equal(registry.listVersions(document.tenantId, document.code).length, 1);

  const published = registry.publishVersion(document.tenantId, document.code, draft.version);
  assert.equal(published.status, 'published');
  assert.equal(registry.getPublished(document.tenantId, document.code)?.version, draft.version);
});
