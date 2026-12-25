import type { Prisma } from '@prisma/client';

export function buildInvoicePaymentCompareAndSet(invoiceId: string, expectedPaidAmount: Prisma.Decimal) {
  return {
    where: { id: invoiceId, paidAmount: expectedPaidAmount },
  };
}
