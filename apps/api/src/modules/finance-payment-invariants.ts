export function buildInvoicePaymentCompareAndSet(invoiceId: string, expectedPaidAmount: unknown) {
  return {
    where: { id: invoiceId, paidAmount: expectedPaidAmount },
  };
}
