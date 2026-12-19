import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTenantStorageKey,
  InMemoryObjectStorageAdapter,
  serializeRowsToSafeCsv,
  validateBinaryUpload,
  validateCsvBatchImport,
} from './index';

test('Binary upload validator accepts genuine PDF header and rejects spoofed MIME', async () => {
  const pdfBytes = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n', 'utf8');
  const validated = validateBinaryUpload({
    fileName: '../passport scan.pdf',
    mimeType: 'application/pdf',
    buffer: pdfBytes,
  });
  assert.equal(validated.cleanFileName, 'passport_scan.pdf');
  assert.equal(validated.ext, '.pdf');
  assert.equal(validated.sha256Hash.length, 64);

  assert.throws(() =>
    validateBinaryUpload({
      fileName: 'evil.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('<script>alert(1)</script>', 'utf8'),
    })
  );

  const storage = new InMemoryObjectStorageAdapter();
  const key = buildTenantStorageKey('ten-1', 'school.admissions', 'adm-1', validated.ext);
  assert.equal(key.startsWith('tenants/ten-1/school.admissions/adm-1/'), true);
  await storage.putObject({ key, mimeType: 'application/pdf', buffer: pdfBytes });
  assert.ok(await storage.getObject(key));
});

test('CSV batch validator catches missing fields, duplicates, and formula injection', () => {
  const res = validateCsvBatchImport({
    csvText: 'code,name\nC-01,Valid Row\nC-01,Dup Row\nC-02,=CMD()',
    requiredFields: ['code', 'name'],
    uniqueField: 'code',
  });
  assert.equal(res.totalRows, 3);
  assert.equal(res.validRows.length, 1);
  assert.equal(res.errors.length, 2);

  const csvOut = serializeRowsToSafeCsv(['code', 'formula'], [{ code: '1', formula: '=1+1' }]);
  assert.equal(csvOut.includes("'=1+1"), true);
});
