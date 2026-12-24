import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaCoreRepository, type GlobalConfigEntry, type PrismaCoreClient } from '@manara/core';
import { PrismaService } from '../src/infrastructure/database/prisma.service';

test('PrismaCoreRepository persists Core configuration across repository instances', {
  skip: !process.env.DATABASE_URL,
}, async (t) => {
  const prisma = new PrismaService();
  await prisma.$connect();
  t.after(async () => prisma.$disconnect());

  const repository = new PrismaCoreRepository(prisma as unknown as PrismaCoreClient);
  const key = `phase5.integration.${randomUUID()}`;
  const entry: GlobalConfigEntry = {
    id: randomUUID(),
    key,
    category: 'general',
    labelEn: 'Phase 5 persistence verification',
    labelAr: 'التحقق من استمرارية المرحلة الخامسة',
    valueType: 'string',
    value: 'persisted-in-postgresql',
    branchId: 'all',
    isSystem: false,
    updatedAt: new Date().toISOString().slice(0, 10),
  };

  try {
    const saved = await repository.upsertConfig(entry);
    assert.ok(saved.id);

    const reloadedRepository = new PrismaCoreRepository(prisma as unknown as PrismaCoreClient);
    const snapshot = await reloadedRepository.getSnapshot();
    const persisted = snapshot.configs.find((config) => config.key === key);

    assert.equal(persisted?.value, entry.value);
    assert.equal(persisted?.labelEn, entry.labelEn);

    const teacherGrant = snapshot.roleGrants.find((grant) => grant.role === 'teacher');
    assert.ok(teacherGrant?.permissions.academics.includes('view'));
  } finally {
    await repository.deleteConfig(key);
  }
});
