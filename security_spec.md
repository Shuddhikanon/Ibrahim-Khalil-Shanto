# Security Specification: Smart Hisab Accounting & Business ERP

## 1. Data Invariants
1. Every document across all 14 collections (`businesses`, `accounts`, `accountTransfers`, `parties`, `products`, `stockReceives`, `sales`, `sales/{saleId}/items`, `payments`, `ledgerEntries`, `couriers`, `manufacturingBatches`, `employees`, `auditLogs`) belongs strictly to a verified Firebase Auth user (`ownerId == request.auth.uid` and `email_verified == true`).
2. `businesses/{businessId}` requires `businessId == request.auth.uid`, isolating shop settings, PIN hash, language, role, and custom category/courier lists per user, with bounded array sizes (`<= 30`).
3. `AccountTransfer` requires both `fromAccountId` and `toAccountId` to exist in `accounts` and belong to `request.auth.uid`, and enforces `fromAccountId != toAccountId`.
4. `SaleLineItem` at `sales/{saleId}/items/{itemId}` enforces the Master Gate (`sales/{saleId}` exists or is created in the same atomic batch with `ownerId == request.auth.uid`) and validates `products/{productId}` ownership.
5. `StockReceive` and `ManufacturingBatch` verify via `exists()` and `get()` that the referenced `productId` exists and is owned by `request.auth.uid`.
6. `createdAt` and `ownerId` are immutable on all updates; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
7. Terminal state locks: Returned sales (`isReturned == true` / `paymentStatus == 'returned'`), delivered/cancelled tokens, already-settled couriers (`isSettled == true`), and already-restocked courier returns (`returnRestocked == true`) cannot be re-executed or reverted.
8. `auditLogs/{logId}` is append-only (create/read by owner only; updates and deletes are permanently denied).
9. Every collection enforces strict `keys().hasAll(...) && keys().hasOnly(...)`, `affectedKeys().hasOnly(...)`, `.size()` limits on all strings/arrays, valid ID regex (`^[a-zA-Z0-9_\-]+$`), and owner-scoped `list` queries via `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Account Create**: `auth: null`, create `/accounts/a1` -> Denied by Master Gate.
2. **Unverified Email Create**: `auth: { uid: 'u1', token: { email_verified: false } }`, create `/products/p1` -> Denied by `isVerifiedUser()`.
3. **Identity Spoofing on Courier**: `auth: u1`, create `/couriers/c1` with `ownerId: 'u2'` -> Denied by `data.ownerId == request.auth.uid`.
4. **Shadow Field Injection on Sale**: `auth: u1`, create `/sales/s1` with extra `isAdminApproved: true` -> Denied by `keys().hasOnly(...)`.
5. **Cross-User Business Profile Read/Write**: `auth: u1`, read/write `/businesses/u2` -> Denied by `businessId == request.auth.uid`.
6. **Self-Transfer or Hijacked Wallet Transfer**: `auth: u1`, create `/accountTransfers/t1` with `fromAccountId == toAccountId` or referencing `u2`'s account -> Denied by `fromAccountId != toAccountId` and `get()` ownership check.
7. **Orphaned ManufacturingBatch**: `auth: u1`, create `/manufacturingBatches/m1` referencing missing/other-user `productId` -> Denied by `exists()`/`get()`.
8. **Orphaned SaleLineItem**: `auth: u1`, create `/sales/nonexistent/items/i1` -> Denied by `getAfter` / `get` on parent sale.
9. **Path ID Poisoning**: `auth: u1`, create `/products/invalid$id*with spaces` -> Denied by `isValidId(productId)`.
10. **AuditLog Tampering**: `auth: u1`, update or delete `/auditLogs/log1` -> Denied by immutable append-only rules.
11. **Returned Sale Re-Mutation**: `auth: u1`, update `/sales/s1` when `existing().isReturned == true` -> Denied by terminal state lock.
12. **Blanket List Query Scraping**: `auth: u1`, list `/employees` or `/couriers` without `where('ownerId', '==', 'u1')` -> Denied by `allow list: if isOwnerData(existing())`.
