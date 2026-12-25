import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { buildInvoicePaymentCompareAndSet } from './finance-payment-invariants';

test('payment update uses the previously observed invoice balance as a compare-and-set guard', () => {
  const expectedPaidAmount = new Prisma.Decimal('125.00');
  assert.deepEqual(
    buildInvoicePaymentCompareAndSet('invoice-a', expectedPaidAmount),
    { where: { id: 'invoice-a', paidAmount: expectedPaidAmount } },
  );
});
