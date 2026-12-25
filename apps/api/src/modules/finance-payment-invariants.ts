import type { Prisma } from '@manara/database';

export function buildInvoicePaymentCompareAndSet(invoiceId: string, expectedPaidAmount: Prisma.Decimal) {
  return {
    where: { id: invoiceId, paidAmount: expectedPaidAmount },
  };
}
