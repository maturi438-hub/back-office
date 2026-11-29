# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. All workspace documents (`invoices`, `purchaseOrders`, `auditLogs`, `chatMessages`, `settings`, `notifications`) belong strictly to `/users/{userId}/...` where `ownerUid == request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. PII (`email`, `recipientEmail`, `assignedManagerEmail`) is isolated in `/users/{userId}/private/info` and owner-restricted `/users/{userId}/...` subcollections readable/writable only by the owning user or a verified Admin.
3. Users cannot self-assign `'Admin'` role on `/users/{userId}` creation unless already an Admin; `ownerUid` and `createdAt` are immutable across updates.
4. `auditLogs` and `chatMessages` are append-only (no client update or delete unless Admin).
5. Invoices in terminal `'Duplicate'` state cannot be altered by non-admins; invoices in `'Matched'` state allow updating only `reviewerNote`, `resolvedBy`, `poNumber`, `assignedManager`, `assignedManagerEmail`, and `updatedAt` (unless Admin). Invoices in non-matched states can transition to `'Matched'`, `'Mismatch'`, `'Duplicate'`, `'Missing PO'`, `'Low OCR'`, `'Exception'`, or `'Pending Reconciliation'`.
6. Notification records in `/users/{userId}/notifications/{notificationId}` enforce immutable `id`, `ownerUid`, `invoiceId`, and `createdAt` on updates, and allow updating only delivery state fields (`deliveryChannel`, `deliveryStatus`, `sentAtLabel`, `gmailMessageId`, `errorMessage`, `recipientName`, `recipientEmail`, `updatedAt`).
7. All string lengths, numeric ranges, enum allowlists, and bounded arrays (`lineItems <= 25`, `groundingSources <= 10`) are validated inside `isValid*()` helpers.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write on `/users/u1/invoices/inv-1`.
2. Authenticated read/write with `email_verified: false` (spoofed email claim).
3. Cross-tenant `get` or `list` on `/users/u2/invoices` by user `u1`.
4. Profile creation setting `role: 'Admin'` by non-admin user `u1`.
5. Profile creation with shadow field `{ ..., isSuperAdmin: true }`.
6. Invoice creation with mismatched `ownerUid: 'u2'` while authenticated as `u1`.
7. Invoice creation with forged `createdAt` timestamp (`!= request.time`).
8. Invoice creation with 1.5KB junk document ID (`isValidId` rejection).
9. Invoice creation with oversized `lineItems` array (`size > 25`).
10. Invoice update attempting to change `ownerUid` or `createdAt` (`Immortal Field` violation).
11. Non-admin invoice update attempting to mutate a terminal `'Duplicate'` invoice status back to `'Matched'`.
12. Cross-user PII read on `/users/u2/private/info` or `/users/u2/notifications/notif-1` by non-admin user `u1`.
