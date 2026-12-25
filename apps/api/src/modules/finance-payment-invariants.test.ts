import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInvoicePaymentCompareAndSet } from './finance-payment-invariants';

test('payment update uses the previously observed invoice balance as a compare-and-set guard', () => {
  const expectedPaidAmount = '125.00';
  assert.deepEqual(
    buildInvoicePaymentCompareAndSet('invoice-a', expectedPaidAmount),
    { where: { id: 'invoice-a', paidAmount: expectedPaidAmount } },
  );
});
