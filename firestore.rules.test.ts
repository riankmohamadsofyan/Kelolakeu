/**
 * Security Rules Verification Suite (Phase 0 TDD — Dirty Dozen)
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when auditing locally.
 */

export const DIRTY_DOZEN_TEST_CASES = [
  {
    id: 1,
    name: 'Cross-user account read denied',
    operation: 'GET /users/victimUid/accounts/acc-bca',
    auth: { uid: 'attackerUid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'OwnerId spoofing on account create denied',
    operation: 'CREATE /users/attackerUid/accounts/acc-1',
    payload: { ownerId: 'victimUid', name: 'BCA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email write denied',
    operation: 'CREATE /users/user1/accounts/acc-1',
    auth: { uid: 'user1', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow/ghost field injection denied',
    operation: 'CREATE /users/user1/accounts/acc-1',
    payload: { ownerId: 'user1', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client-forged createdAt timestamp denied',
    operation: 'CREATE /users/user1/accounts/acc-1',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable ownerId mutation denied',
    operation: 'UPDATE /users/user1/accounts/acc-1',
    payload: { ownerId: 'otherUser' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning with invalid characters denied',
    operation: 'CREATE /users/user1/accounts/bad id $$$',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Oversized note string (>300 chars) denied',
    operation: 'CREATE /users/user1/transactions/tx-1',
    payload: { note: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unbounded participants list (>20 items) denied',
    operation: 'CREATE /users/user1/transactions/tx-1',
    payload: { participants: Array.from({ length: 25 }, () => ({})) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal settled collectiveStatus reversal denied',
    operation: 'UPDATE /users/user1/transactions/tx-settled',
    payload: { collectiveStatus: 'unpaid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal paid_off installment reversal denied',
    operation: 'UPDATE /users/user1/installments/inst-paid',
    payload: { status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-user list query scraping denied',
    operation: 'LIST /users/victimUid/transactions',
    auth: { uid: 'attackerUid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
