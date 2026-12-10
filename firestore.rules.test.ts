/**
 * Security Rule Verification Specification (Dirty Dozen Test Matrix — Smart Hisab)
 * Used to verify Firestore security rules invariants across all 14 collections.
 */

export interface DirtyDozenCase {
  id: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_MATRIX: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    collection: 'accounts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Unauthenticated request blocked by Master Gate',
  },
  {
    id: 'DD-02',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Unverified email blocked by email_verified == true check',
  },
  {
    id: 'DD-03',
    collection: 'couriers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Spoofed ownerId != request.auth.uid rejected',
  },
  {
    id: 'DD-04',
    collection: 'sales',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Shadow field rejected by strict keys().hasOnly()',
  },
  {
    id: 'DD-05',
    collection: 'businesses',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Cross-user business profile read rejected',
  },
  {
    id: 'DD-06',
    collection: 'accountTransfers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Self-transfer or cross-user wallet reference rejected',
  },
  {
    id: 'DD-07',
    collection: 'manufacturingBatches',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Missing or unowned productId rejected by exists()/get()',
  },
  {
    id: 'DD-08',
    collection: 'sales/{saleId}/items',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Orphaned sale line item without owned parent sale rejected',
  },
  {
    id: 'DD-09',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Invalid document ID rejected by isValidId()',
  },
  {
    id: 'DD-10',
    collection: 'auditLogs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Audit logs are immutable append-only records',
  },
  {
    id: 'DD-11',
    collection: 'sales',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Returned sales cannot be modified after terminal return state',
  },
  {
    id: 'DD-12',
    collection: 'employees',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'Unscoped list query without ownerId filter rejected by resource.data check',
  },
];
