# KelolaKeu Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every user document (`/users/{userId}`) and all nested financial records (`accounts`, `transactions`, `installments`) may only be read or mutated by the verified authenticated user whose `request.auth.uid == userId` and `email_verified == true`.
2. **Master Gate Parent Sync**: No account, transaction, or installment may be created unless the parent `/users/{userId}` document exists (or exists after the same atomic batch via `existsAfter`).
3. **Referential Account Integrity**: Every transaction creation must reference an existing `accountId` inside `/users/{userId}/accounts` (or `existsAfter` when created atomically).
4. **Temporal & Immutable Field Integrity**: `createdAt` must equal `request.time` on creation and can never change on update. `updatedAt` must equal `request.time` on both create and update. `ownerId` and `uid` are immutable.
5. **Bounded Arrays & String Limits**: `participants` in a collective transaction is strictly bounded (`size() <= 20`) with element type checks; every string has explicit `.size()` bounds; all path IDs match `^[a-zA-Z0-9_\-]+$` and `<= 128` chars.
6. **Terminal State Locking**: Once a collective transaction reaches `collectiveStatus == 'settled'` or an installment reaches `status == 'paid_off'`, state fields cannot be reverted or modified further.
7. **Action-Based Strict Key Whitelisting**: Every update is restricted by `isValid*()` plus explicit `affectedKeys().hasOnly(...)` action branches; no shadow/ghost fields allowed.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Read (`GET /users/victimUid/accounts/acc1`)** by `attackerUid` -> `PERMISSION_DENIED`.
2. **OwnerId Spoofing (`CREATE /users/attackerUid/accounts/acc1` with `ownerId: "victimUid"`)** -> `PERMISSION_DENIED`.
3. **Unverified Email Write (`email_verified: false`)** -> `PERMISSION_DENIED`.
4. **Shadow/Ghost Field Injection (`CREATE /users/uid/accounts/acc1` with extra `isAdmin: true`)** -> `PERMISSION_DENIED`.
5. **Client-Forged Timestamp (`createdAt: "2020-01-01T00:00:00Z"` != `request.time`)** -> `PERMISSION_DENIED`.
6. **Immutable `ownerId` Mutation on Update** -> `PERMISSION_DENIED`.
7. **ID Poisoning (`CREATE /users/uid/accounts/` with 200-char invalid ID containing `$` or spaces)** -> `PERMISSION_DENIED`.
8. **Oversized String DoS (`note` with 5000 chars > 300 maxLength)** -> `PERMISSION_DENIED`.
9. **Unbounded Array Poisoning (`participants` with 25 entries > 20 max or non-map element)** -> `PERMISSION_DENIED`.
10. **Terminal State Reversal (`UPDATE` settled collective transaction back to `collectiveStatus: "unpaid"`)** -> `PERMISSION_DENIED`.
11. **Terminal Installment Reversal (`UPDATE` `paid_off` installment back to `status: "active"`)** -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping (`LIST /users/victimUid/transactions`)** -> `PERMISSION_DENIED`.
