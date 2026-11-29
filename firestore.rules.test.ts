/**
 * Phase 0 Reference Test Suite for Firestore Security Rules.
 * Validates the 12 adversarial payloads documented in security_spec.md.
 */

export const DIRTY_DOZEN_CASES = [
  { name: '01_unauthenticated_invoice_read', path: '/users/u1/invoices/inv-1', expected: 'PERMISSION_DENIED' },
  { name: '02_unverified_email_spoof', path: '/users/u1/invoices/inv-1', emailVerified: false, expected: 'PERMISSION_DENIED' },
  { name: '03_cross_tenant_invoice_list', path: '/users/u2/invoices', actor: 'u1', expected: 'PERMISSION_DENIED' },
  { name: '04_self_assigned_admin_role', path: '/users/u1', payload: { role: 'Admin' }, expected: 'PERMISSION_DENIED' },
  { name: '05_shadow_field_injection', path: '/users/u1', payload: { isSuperAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: '06_mismatched_owner_uid', path: '/users/u1/invoices/inv-1', payload: { ownerUid: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: '07_forged_client_timestamp', path: '/users/u1/invoices/inv-1', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: '08_oversized_document_id', path: `/users/u1/invoices/${'x'.repeat(200)}`, expected: 'PERMISSION_DENIED' },
  { name: '09_unbounded_line_items_array', path: '/users/u1/invoices/inv-1', payload: { lineItemsCount: 30 }, expected: 'PERMISSION_DENIED' },
  { name: '10_immutable_owner_mutation', path: '/users/u1/invoices/inv-1', payload: { ownerUid: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: '11_terminal_duplicate_status_override', path: '/users/u1/invoices/inv-dup', payload: { status: 'Matched' }, expected: 'PERMISSION_DENIED' },
  { name: '12_cross_tenant_pii_read', path: '/users/u2/notifications/notif-1', actor: 'u1', expected: 'PERMISSION_DENIED' },
] as const;
