export function buildDocumentTenantScope(documentId: string, tenantId: string) {
  return {
    id: documentId,
    organization: { tenantId },
  };
}
