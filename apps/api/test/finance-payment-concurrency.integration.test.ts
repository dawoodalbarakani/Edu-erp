import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@manara/database';
import { PrismaService } from '../src/infrastructure/database/prisma.service';
import { buildInvoicePaymentCompareAndSet } from '../src/modules/finance-payment-invariants';

test('concurrent invoice payments cannot move the paid balance above the invoice total', {
  skip: !process.env.DATABASE_URL,
}, async (t) => {
  const prisma = new PrismaService();
  await prisma.$connect();
  t.after(async () => prisma.$disconnect());

  const student = await prisma.student.findFirst({ select: { id: true, branchId: true } });
  if (!student) {
    t.skip('The integration database has no student fixture.');
    return;
  }

  const invoice = await prisma.studentInvoice.create({
    data: {
      invoiceNo: `PAY-RACE-${randomUUID()}`,
      branchId: student.branchId,
      studentId: student.id,
      dueDate: new Date(),
      subtotal: new Prisma.Decimal('100.00'),
      totalAmount: new Prisma.Decimal('100.00'),
      paidAmount: new Prisma.Decimal('0.00'),
    },
  });

  try {
    const attempts = await Promise.allSettled([1, 2].map(() => prisma.$transaction(async (tx) => {
      const current = await tx.studentInvoice.findUniqueOrThrow({ where: { id: invoice.id } });
      const paid = Number(current.paidAmount);
      const applied = Math.min(70, Math.max(0, Number(current.totalAmount) - paid));
      if (applied <= 0) return 0;

      const nextPaid = new Prisma.Decimal((paid + applied).toFixed(2));
      const updated = await tx.studentInvoice.updateMany({
        ...buildInvoicePaymentCompareAndSet(invoice.id, current.paidAmount),
        data: {
          paidAmount: nextPaid,
          status: Number(nextPaid) >= Number(current.totalAmount) ? 'paid' : 'partial',
        },
      });
      if (updated.count !== 1) throw new Error('Invoice balance changed during concurrent payment.');
      return applied;
    })));

    const acceptedAmount = attempts.reduce((sum, attempt) => sum + (attempt.status === 'fulfilled' ? attempt.value : 0), 0);
    const persisted = await prisma.studentInvoice.findUniqueOrThrow({ where: { id: invoice.id } });
    assert.ok(Number(persisted.paidAmount) <= Number(persisted.totalAmount));
    assert.equal(Number(persisted.paidAmount), acceptedAmount);
    assert.ok(attempts.some((attempt) => attempt.status === 'fulfilled'));
  } finally {
    await prisma.studentInvoice.delete({ where: { id: invoice.id } });
  }
});
