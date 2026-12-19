import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createSeedDataset } from '../data/seedData';
import {
  SCHEMA_LIMITS,
  type Account,
  type AccountIcon,
  type AccountType,
  type CollectiveParticipant,
  type ExpenseMode,
  type Installment,
  type InstallmentCategory,
  type SplitMethod,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import { clampString, generateSafeId, getTodayISO } from '../utils/format';

export interface CreateAccountInput {
  name: string;
  type: AccountType;
  lastFourDigits: string;
  color: string;
  icon: AccountIcon;
  initialBalance: number;
}

export interface UpdateAccountInput {
  id: string;
  name: string;
  type: AccountType;
  lastFourDigits: string;
  color: string;
  icon: AccountIcon;
  balance?: number;
}

export interface CreateTransactionInput {
  type: TransactionType;
  expenseMode: ExpenseMode;
  amount: number;
  personalShare: number;
  accountId: string;
  toAccountId?: string;
  category: string;
  date: string;
  note: string;
  installmentId?: string;
  splitMethod?: SplitMethod;
  participants?: CollectiveParticipant[];
}

export interface CreateInstallmentInput {
  name: string;
  category: InstallmentCategory;
  totalAmount: number;
  remainingAmount: number;
  monthlyPayment: number;
  totalTenor: number;
  paidTenor: number;
  dueDay: number;
  note: string;
}

export interface PayInstallmentInput {
  installment: Installment;
  accountId: string;
  amount: number;
  date: string;
  note?: string;
}

export interface SettleParticipantInput {
  transaction: Transaction;
  participantId: string;
  receivedAccountId: string;
  date: string;
}

export interface SubscriptionHandlers {
  onAccounts: (accounts: Account[]) => void;
  onTransactions: (transactions: Transaction[]) => void;
  onInstallments: (installments: Installment[]) => void;
  onError: (err: Error) => void;
}

/**
 * Database-agnostic FinanceRepository abstraction.
 * Allows swapping between Firebase Firestore, LocalStorage demo mode,
 * or another provider (e.g. Supabase) without changing any UI components.
 */
export interface FinanceRepository {
  readonly mode: 'cloud' | 'local';
  subscribe(handlers: SubscriptionHandlers): Unsubscribe;
  createAccount(input: CreateAccountInput): Promise<void>;
  updateAccount(input: UpdateAccountInput): Promise<void>;
  deleteAccount(accountId: string): Promise<void>;
  createTransaction(input: CreateTransactionInput): Promise<void>;
  deleteTransaction(tx: Transaction): Promise<void>;
  settleCollectiveParticipant(input: SettleParticipantInput): Promise<void>;
  createInstallment(input: CreateInstallmentInput): Promise<void>;
  payInstallment(input: PayInstallmentInput): Promise<void>;
  deleteInstallment(installmentId: string): Promise<void>;
  seedDemoData(): Promise<void>;
  clearAllData(current: { accounts: Account[]; transactions: Transaction[]; installments: Installment[] }): Promise<void>;
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

function sanitizeLastFour(raw: string): string {
  return raw.replace(/[^0-9]/g, '').slice(0, 4);
}

function sanitizeParticipants(list: CollectiveParticipant[] | undefined): CollectiveParticipant[] {
  if (!list || list.length === 0) return [];
  return list.slice(0, SCHEMA_LIMITS.PARTICIPANTS_MAX).map((p, idx) => ({
    id: clampString(p.id || `p-${idx + 1}`, 64).replace(/[^a-zA-Z0-9_-]/g, '') || `p-${idx + 1}`,
    name: clampString(p.name || (p.isMe ? 'Saya' : `Teman ${idx}`), SCHEMA_LIMITS.PARTICIPANT_NAME_MAX) || 'Peserta',
    amount: Math.max(0, Math.round(Number(p.amount) || 0)),
    isMe: Boolean(p.isMe),
    isPaid: Boolean(p.isPaid),
    paidAt: clampString(p.paidAt || '', 20),
    receivedAccountId: clampString(p.receivedAccountId || '', SCHEMA_LIMITS.ID_MAX),
  }));
}

export interface UserProfileData {
  displayName: string;
  photoDataUrl: string;
}

const pendingProfileSync = new Map<string, Promise<UserProfileData>>();

export async function ensureFirestoreUserProfile(user: User): Promise<UserProfileData> {
  const existingPromise = pendingProfileSync.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = async (): Promise<UserProfileData> => {
    const userPath = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const fallbackName = clampString(user.displayName || user.email?.split('@')[0] || 'Pengguna', 100);
    const email = clampString(user.email || 'user@kelolakeu.app', 200);

    try {
      const snap = await getDoc(ref);

      if (!snap.exists()) {
        await setDoc(ref, {
          uid: user.uid,
          displayName: fallbackName,
          email,
          photoDataUrl: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { displayName: fallbackName, photoDataUrl: '' };
      } else {
        const existing = snap.data();
        const savedName = clampString(String(existing.displayName || fallbackName), 100) || fallbackName;
        const savedPhoto = typeof existing.photoDataUrl === 'string' ? existing.photoDataUrl : '';
        // Only sync email changes automatically so custom user displayName & photo are preserved
        if (existing.email !== email) {
          await updateDoc(ref, {
            email,
            updatedAt: serverTimestamp(),
          });
        }
        return { displayName: savedName, photoDataUrl: savedPhoto };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
      return { displayName: fallbackName, photoDataUrl: '' };
    } finally {
      pendingProfileSync.delete(user.uid);
    }
  };

  const p = run();
  pendingProfileSync.set(user.uid, p);
  return p;
}

export async function updateFirestoreUserProfile(
  uid: string,
  input: { displayName: string; photoDataUrl?: string }
): Promise<void> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = {
    displayName: clampString(input.displayName.trim() || 'Pengguna', 100),
    updatedAt: serverTimestamp(),
  };
  if (typeof input.photoDataUrl === 'string') {
    payload.photoDataUrl = input.photoDataUrl;
  }
  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export class FirestoreFinanceRepository implements FinanceRepository {
  readonly mode = 'cloud' as const;
  private readonly uid: string;

  constructor(uid: string) {
    this.uid = uid;
  }

  subscribe(handlers: SubscriptionHandlers): Unsubscribe {
    const accPath = `users/${this.uid}/accounts`;
    const txPath = `users/${this.uid}/transactions`;
    const instPath = `users/${this.uid}/installments`;

    const accQuery = query(collection(db, accPath), where('ownerId', '==', this.uid), limit(100));
    const txQuery = query(collection(db, txPath), where('ownerId', '==', this.uid), limit(250));
    const instQuery = query(collection(db, instPath), where('ownerId', '==', this.uid), limit(100));

    const unsubAcc = onSnapshot(
      accQuery,
      (snap) => {
        const list: Account[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? this.uid),
            name: String(data.name ?? ''),
            type: (data.type as AccountType) ?? 'bank',
            lastFourDigits: String(data.lastFourDigits ?? ''),
            color: String(data.color ?? '#0F766E'),
            icon: (data.icon as AccountIcon) ?? 'landmark',
            initialBalance: Number(data.initialBalance ?? 0),
            balance: Number(data.balance ?? 0),
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        handlers.onAccounts(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, accPath);
        } catch (err) {
          handlers.onError(err as Error);
        }
      }
    );

    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const list: Transaction[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? this.uid),
            type: (data.type as TransactionType) ?? 'expense',
            expenseMode: (data.expenseMode as ExpenseMode) ?? 'single',
            amount: Number(data.amount ?? 0),
            personalShare: Number(data.personalShare ?? 0),
            accountId: String(data.accountId ?? ''),
            toAccountId: String(data.toAccountId ?? ''),
            category: String(data.category ?? 'Lainnya'),
            date: String(data.date ?? getTodayISO()),
            note: String(data.note ?? ''),
            installmentId: String(data.installmentId ?? ''),
            splitMethod: (data.splitMethod as SplitMethod) ?? 'equal',
            collectiveStatus: (data.collectiveStatus as Transaction['collectiveStatus']) ?? 'none',
            participants: Array.isArray(data.participants) ? (data.participants as CollectiveParticipant[]) : [],
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
        handlers.onTransactions(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, txPath);
        } catch (err) {
          handlers.onError(err as Error);
        }
      }
    );

    const unsubInst = onSnapshot(
      instQuery,
      (snap) => {
        const list: Installment[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? this.uid),
            name: String(data.name ?? ''),
            category: (data.category as InstallmentCategory) ?? 'pinjaman',
            totalAmount: Number(data.totalAmount ?? 0),
            remainingAmount: Number(data.remainingAmount ?? 0),
            monthlyPayment: Number(data.monthlyPayment ?? 0),
            totalTenor: Number(data.totalTenor ?? 1),
            paidTenor: Number(data.paidTenor ?? 0),
            dueDay: Number(data.dueDay ?? 1),
            status: (data.status as Installment['status']) ?? 'active',
            note: String(data.note ?? ''),
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        list.sort((a, b) => a.dueDay - b.dueDay);
        handlers.onInstallments(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, instPath);
        } catch (err) {
          handlers.onError(err as Error);
        }
      }
    );

    return () => {
      unsubAcc();
      unsubTx();
      unsubInst();
    };
  }

  async createAccount(input: CreateAccountInput): Promise<void> {
    const id = generateSafeId('acc');
    const path = `users/${this.uid}/accounts/${id}`;
    const safeBalance = Math.round(Number(input.initialBalance) || 0);
    try {
      await setDoc(doc(db, 'users', this.uid, 'accounts', id), {
        ownerId: this.uid,
        name: clampString(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX),
        type: input.type,
        lastFourDigits: sanitizeLastFour(input.lastFourDigits),
        color: clampString(input.color || '#0F766E', 20),
        icon: input.icon,
        initialBalance: safeBalance,
        balance: safeBalance,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async updateAccount(input: UpdateAccountInput): Promise<void> {
    const path = `users/${this.uid}/accounts/${input.id}`;
    const payload: Record<string, unknown> = {
      name: clampString(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX),
      type: input.type,
      lastFourDigits: sanitizeLastFour(input.lastFourDigits),
      color: clampString(input.color || '#0F766E', 20),
      icon: input.icon,
      updatedAt: serverTimestamp(),
    };
    if (typeof input.balance === 'number' && Number.isFinite(input.balance)) {
      payload.balance = Math.round(input.balance);
    }
    try {
      await updateDoc(doc(db, 'users', this.uid, 'accounts', input.id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async deleteAccount(accountId: string): Promise<void> {
    const path = `users/${this.uid}/accounts/${accountId}`;
    try {
      await deleteDoc(doc(db, 'users', this.uid, 'accounts', accountId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async createTransaction(input: CreateTransactionInput): Promise<void> {
    const id = generateSafeId('tx');
    const path = `users/${this.uid}/transactions/${id}`;
    const amount = Math.max(1, Math.round(Number(input.amount) || 0));
    const expenseMode: ExpenseMode = input.type === 'expense' ? input.expenseMode : 'single';
    const participants = expenseMode === 'collective' ? sanitizeParticipants(input.participants) : [];
    const hasUnpaid = participants.some((p) => !p.isPaid);
    const collectiveStatus: Transaction['collectiveStatus'] =
      expenseMode === 'collective' ? (hasUnpaid ? 'unpaid' : 'settled') : 'none';
    const personalShare =
      input.type === 'expense'
        ? Math.min(amount, Math.max(0, Math.round(Number(input.personalShare) || 0)))
        : 0;

    const batch = writeBatch(db);
    const txRef = doc(db, 'users', this.uid, 'transactions', id);
    const fromAccRef = doc(db, 'users', this.uid, 'accounts', input.accountId);

    batch.set(txRef, {
      ownerId: this.uid,
      type: input.type,
      expenseMode,
      amount,
      personalShare,
      accountId: input.accountId,
      toAccountId: input.type === 'transfer' ? input.toAccountId || '' : '',
      category: clampString(
        input.type === 'transfer' ? 'Transfer' : input.category || 'Lainnya',
        SCHEMA_LIMITS.CATEGORY_MAX
      ),
      date: SCHEMA_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayISO(),
      note: clampString(input.note || '', SCHEMA_LIMITS.NOTE_MAX),
      installmentId: clampString(input.installmentId || '', SCHEMA_LIMITS.ID_MAX),
      splitMethod: input.splitMethod || 'equal',
      collectiveStatus,
      participants,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.type === 'expense') {
      batch.update(fromAccRef, {
        balance: increment(-amount),
        updatedAt: serverTimestamp(),
      });
    } else if (input.type === 'income') {
      batch.update(fromAccRef, {
        balance: increment(amount),
        updatedAt: serverTimestamp(),
      });
    } else if (input.type === 'transfer' && input.toAccountId) {
      const toAccRef = doc(db, 'users', this.uid, 'accounts', input.toAccountId);
      batch.update(fromAccRef, {
        balance: increment(-amount),
        updatedAt: serverTimestamp(),
      });
      batch.update(toAccRef, {
        balance: increment(amount),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async settleCollectiveParticipant(input: SettleParticipantInput): Promise<void> {
    const { transaction, participantId, receivedAccountId, date } = input;
    const path = `users/${this.uid}/transactions/${transaction.id}`;
    const target = transaction.participants.find((p) => p.id === participantId);
    if (!target || target.isPaid) return;

    const updatedParticipants = sanitizeParticipants(
      transaction.participants.map((p) =>
        p.id === participantId
          ? {
              ...p,
              isPaid: true,
              paidAt: SCHEMA_LIMITS.DATE_PATTERN.test(date) ? date : getTodayISO(),
              receivedAccountId,
            }
          : p
      )
    );

    const allPaid = updatedParticipants.every((p) => p.isPaid);
    const batch = writeBatch(db);
    const txRef = doc(db, 'users', this.uid, 'transactions', transaction.id);
    const accRef = doc(db, 'users', this.uid, 'accounts', receivedAccountId);

    batch.update(txRef, {
      participants: updatedParticipants,
      collectiveStatus: allPaid ? 'settled' : 'unpaid',
      updatedAt: serverTimestamp(),
    });

    batch.update(accRef, {
      balance: increment(target.amount),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async deleteTransaction(tx: Transaction): Promise<void> {
    const path = `users/${this.uid}/transactions/${tx.id}`;
    const batch = writeBatch(db);
    const txRef = doc(db, 'users', this.uid, 'transactions', tx.id);
    batch.delete(txRef);

    // Aggregate account balance reversals cleanly so each account is updated once in the batch
    const deltas = new Map<string, number>();
    const addDelta = (accId: string, delta: number) => {
      if (!accId || delta === 0) return;
      deltas.set(accId, (deltas.get(accId) ?? 0) + delta);
    };

    if (tx.type === 'expense') {
      addDelta(tx.accountId, tx.amount);
      if (tx.expenseMode === 'collective') {
        for (const p of tx.participants) {
          if (!p.isMe && p.isPaid && p.receivedAccountId) {
            addDelta(p.receivedAccountId, -p.amount);
          }
        }
      }
    } else if (tx.type === 'income') {
      addDelta(tx.accountId, -tx.amount);
    } else if (tx.type === 'transfer') {
      addDelta(tx.accountId, tx.amount);
      if (tx.toAccountId) {
        addDelta(tx.toAccountId, -tx.amount);
      }
    }

    for (const [accId, delta] of deltas.entries()) {
      if (delta !== 0) {
        const accRef = doc(db, 'users', this.uid, 'accounts', accId);
        batch.update(accRef, {
          balance: increment(delta),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async createInstallment(input: CreateInstallmentInput): Promise<void> {
    const id = generateSafeId('inst');
    const path = `users/${this.uid}/installments/${id}`;
    const totalAmount = Math.max(1, Math.round(Number(input.totalAmount) || 0));
    const remainingAmount = Math.min(totalAmount, Math.max(0, Math.round(Number(input.remainingAmount) || 0)));
    const totalTenor = Math.min(600, Math.max(1, Math.round(Number(input.totalTenor) || 1)));
    const paidTenor = Math.min(totalTenor, Math.max(0, Math.round(Number(input.paidTenor) || 0)));

    try {
      await setDoc(doc(db, 'users', this.uid, 'installments', id), {
        ownerId: this.uid,
        name: clampString(input.name, SCHEMA_LIMITS.INSTALLMENT_NAME_MAX),
        category: input.category,
        totalAmount,
        remainingAmount,
        monthlyPayment: Math.max(0, Math.round(Number(input.monthlyPayment) || 0)),
        totalTenor,
        paidTenor,
        dueDay: Math.min(31, Math.max(1, Math.round(Number(input.dueDay) || 1))),
        status: remainingAmount <= 0 ? 'paid_off' : 'active',
        note: clampString(input.note || '', SCHEMA_LIMITS.NOTE_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async payInstallment(input: PayInstallmentInput): Promise<void> {
    const { installment, accountId, amount, date, note } = input;
    const payAmount = Math.min(installment.remainingAmount, Math.max(1, Math.round(amount)));
    const nextRemaining = Math.max(0, installment.remainingAmount - payAmount);
    const nextPaidTenor = Math.min(installment.totalTenor, installment.paidTenor + 1);
    const nextStatus = nextRemaining <= 0 ? 'paid_off' : 'active';
    const txId = generateSafeId('tx-cicilan');
    const path = `users/${this.uid}/installments/${installment.id}`;

    const batch = writeBatch(db);
    const instRef = doc(db, 'users', this.uid, 'installments', installment.id);
    const accRef = doc(db, 'users', this.uid, 'accounts', accountId);
    const txRef = doc(db, 'users', this.uid, 'transactions', txId);

    batch.update(instRef, {
      remainingAmount: nextRemaining,
      paidTenor: nextPaidTenor,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    batch.update(accRef, {
      balance: increment(-payAmount),
      updatedAt: serverTimestamp(),
    });

    batch.set(txRef, {
      ownerId: this.uid,
      type: 'expense',
      expenseMode: 'single',
      amount: payAmount,
      personalShare: payAmount,
      accountId,
      toAccountId: '',
      category: 'Cicilan',
      date: SCHEMA_LIMITS.DATE_PATTERN.test(date) ? date : getTodayISO(),
      note: clampString(
        note || `Cicilan ke-${nextPaidTenor}/${installment.totalTenor}: ${installment.name}`,
        SCHEMA_LIMITS.NOTE_MAX
      ),
      installmentId: installment.id,
      splitMethod: 'equal',
      collectiveStatus: 'none',
      participants: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async deleteInstallment(installmentId: string): Promise<void> {
    const path = `users/${this.uid}/installments/${installmentId}`;
    try {
      await deleteDoc(doc(db, 'users', this.uid, 'installments', installmentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async seedDemoData(): Promise<void> {
    const seed = createSeedDataset(this.uid);
    const batch = writeBatch(db);

    for (const acc of seed.accounts) {
      batch.set(doc(db, 'users', this.uid, 'accounts', acc.id), {
        ownerId: this.uid,
        name: acc.name,
        type: acc.type,
        lastFourDigits: acc.lastFourDigits,
        color: acc.color,
        icon: acc.icon,
        initialBalance: acc.initialBalance,
        balance: acc.balance,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const tx of seed.transactions) {
      batch.set(doc(db, 'users', this.uid, 'transactions', tx.id), {
        ownerId: this.uid,
        type: tx.type,
        expenseMode: tx.expenseMode,
        amount: tx.amount,
        personalShare: tx.personalShare,
        accountId: tx.accountId,
        toAccountId: tx.toAccountId,
        category: tx.category,
        date: tx.date,
        note: tx.note,
        installmentId: tx.installmentId,
        splitMethod: tx.splitMethod,
        collectiveStatus: tx.collectiveStatus,
        participants: tx.participants,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const inst of seed.installments) {
      batch.set(doc(db, 'users', this.uid, 'installments', inst.id), {
        ownerId: this.uid,
        name: inst.name,
        category: inst.category,
        totalAmount: inst.totalAmount,
        remainingAmount: inst.remainingAmount,
        monthlyPayment: inst.monthlyPayment,
        totalTenor: inst.totalTenor,
        paidTenor: inst.paidTenor,
        dueDay: inst.dueDay,
        status: inst.status,
        note: inst.note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${this.uid}/seed`);
    }
  }

  async clearAllData(current: {
    accounts: Account[];
    transactions: Transaction[];
    installments: Installment[];
  }): Promise<void> {
    const batch = writeBatch(db);
    for (const tx of current.transactions) {
      batch.delete(doc(db, 'users', this.uid, 'transactions', tx.id));
    }
    for (const inst of current.installments) {
      batch.delete(doc(db, 'users', this.uid, 'installments', inst.id));
    }
    for (const acc of current.accounts) {
      batch.delete(doc(db, 'users', this.uid, 'accounts', acc.id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${this.uid}/clear`);
    }
  }
}

// --- LocalStorage Fallback / Demo Repository ---
const LOCAL_STORAGE_KEY = 'kelolakeu_local_store_v1';

interface LocalStoreShape {
  accounts: Account[];
  transactions: Transaction[];
  installments: Installment[];
}

export class LocalStorageFinanceRepository implements FinanceRepository {
  readonly mode = 'local' as const;
  private listeners = new Set<SubscriptionHandlers>();

  private load(): LocalStoreShape {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalStoreShape;
        if (parsed && Array.isArray(parsed.accounts)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed data
    }
    const seed = createSeedDataset('demo-user');
    this.save(seed);
    return seed;
  }

  private save(data: LocalStoreShape): void {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
    this.emit(data);
  }

  private emit(data: LocalStoreShape): void {
    const sortedTx = [...data.transactions].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    );
    const sortedInst = [...data.installments].sort((a, b) => a.dueDay - b.dueDay);
    for (const listener of this.listeners) {
      listener.onAccounts([...data.accounts]);
      listener.onTransactions(sortedTx);
      listener.onInstallments(sortedInst);
    }
  }

  subscribe(handlers: SubscriptionHandlers): Unsubscribe {
    this.listeners.add(handlers);
    const data = this.load();
    this.emit(data);
    return () => {
      this.listeners.delete(handlers);
    };
  }

  async createAccount(input: CreateAccountInput): Promise<void> {
    const data = this.load();
    const now = new Date().toISOString();
    const safeBalance = Math.round(Number(input.initialBalance) || 0);
    data.accounts.push({
      id: generateSafeId('acc'),
      ownerId: 'demo-user',
      name: clampString(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX),
      type: input.type,
      lastFourDigits: sanitizeLastFour(input.lastFourDigits),
      color: clampString(input.color || '#0F766E', 20),
      icon: input.icon,
      initialBalance: safeBalance,
      balance: safeBalance,
      createdAt: now,
      updatedAt: now,
    });
    this.save(data);
  }

  async updateAccount(input: UpdateAccountInput): Promise<void> {
    const data = this.load();
    const now = new Date().toISOString();
    data.accounts = data.accounts.map((acc) =>
      acc.id === input.id
        ? {
            ...acc,
            name: clampString(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX),
            type: input.type,
            lastFourDigits: sanitizeLastFour(input.lastFourDigits),
            color: clampString(input.color || '#0F766E', 20),
            icon: input.icon,
            balance: typeof input.balance === 'number' ? Math.round(input.balance) : acc.balance,
            updatedAt: now,
          }
        : acc
    );
    this.save(data);
  }

  async deleteAccount(accountId: string): Promise<void> {
    const data = this.load();
    data.accounts = data.accounts.filter((a) => a.id !== accountId);
    this.save(data);
  }

  async createTransaction(input: CreateTransactionInput): Promise<void> {
    const data = this.load();
    const now = new Date().toISOString();
    const amount = Math.max(1, Math.round(Number(input.amount) || 0));
    const expenseMode: ExpenseMode = input.type === 'expense' ? input.expenseMode : 'single';
    const participants = expenseMode === 'collective' ? sanitizeParticipants(input.participants) : [];
    const hasUnpaid = participants.some((p) => !p.isPaid);
    const collectiveStatus: Transaction['collectiveStatus'] =
      expenseMode === 'collective' ? (hasUnpaid ? 'unpaid' : 'settled') : 'none';
    const personalShare =
      input.type === 'expense'
        ? Math.min(amount, Math.max(0, Math.round(Number(input.personalShare) || 0)))
        : 0;

    const tx: Transaction = {
      id: generateSafeId('tx'),
      ownerId: 'demo-user',
      type: input.type,
      expenseMode,
      amount,
      personalShare,
      accountId: input.accountId,
      toAccountId: input.type === 'transfer' ? input.toAccountId || '' : '',
      category: clampString(
        input.type === 'transfer' ? 'Transfer' : input.category || 'Lainnya',
        SCHEMA_LIMITS.CATEGORY_MAX
      ),
      date: SCHEMA_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayISO(),
      note: clampString(input.note || '', SCHEMA_LIMITS.NOTE_MAX),
      installmentId: clampString(input.installmentId || '', SCHEMA_LIMITS.ID_MAX),
      splitMethod: input.splitMethod || 'equal',
      collectiveStatus,
      participants,
      createdAt: now,
      updatedAt: now,
    };

    data.transactions.unshift(tx);
    data.accounts = data.accounts.map((acc) => {
      if (input.type === 'expense' && acc.id === input.accountId) {
        return { ...acc, balance: acc.balance - amount, updatedAt: now };
      }
      if (input.type === 'income' && acc.id === input.accountId) {
        return { ...acc, balance: acc.balance + amount, updatedAt: now };
      }
      if (input.type === 'transfer') {
        if (acc.id === input.accountId) {
          return { ...acc, balance: acc.balance - amount, updatedAt: now };
        }
        if (acc.id === input.toAccountId) {
          return { ...acc, balance: acc.balance + amount, updatedAt: now };
        }
      }
      return acc;
    });

    this.save(data);
  }

  async settleCollectiveParticipant(input: SettleParticipantInput): Promise<void> {
    const data = this.load();
    const now = new Date().toISOString();
    const targetTx = data.transactions.find((t) => t.id === input.transaction.id);
    if (!targetTx) return;
    const participant = targetTx.participants.find((p) => p.id === input.participantId);
    if (!participant || participant.isPaid) return;

    const updatedParticipants = targetTx.participants.map((p) =>
      p.id === input.participantId
        ? {
            ...p,
            isPaid: true,
            paidAt: SCHEMA_LIMITS.DATE_PATTERN.test(input.date) ? input.date : getTodayISO(),
            receivedAccountId: input.receivedAccountId,
          }
        : p
    );
    const allPaid = updatedParticipants.every((p) => p.isPaid);

    data.transactions = data.transactions.map((t) =>
      t.id === targetTx.id
        ? {
            ...t,
            participants: updatedParticipants,
            collectiveStatus: allPaid ? 'settled' : 'unpaid',
            updatedAt: now,
          }
        : t
    );

    data.accounts = data.accounts.map((acc) =>
      acc.id === input.receivedAccountId
        ? { ...acc, balance: acc.balance + participant.amount, updatedAt: now }
        : acc
    );

    this.save(data);
  }

  async deleteTransaction(tx: Transaction): Promise<void> {
    const data = this.load();
    const now = new Date().toISOString();
    data.transactions = data.transactions.filter((t) => t.id !== tx.id);

    const deltas = new Map<string, number>();
    const addDelta = (accId: string, delta: number) => {
      if (!accId || delta === 0) return;
      deltas.set(accId, (deltas.get(accId) ?? 0) + delta);
    };

    if (tx.type === 'expense') {
      addDelta(tx.accountId, tx.amount);
      if (tx.expenseMode === 'collective') {
        for (const p of tx.participants) {
          if (!p.isMe && p.isPaid && p.receivedAccountId) {
            addDelta(p.receivedAccountId, -p.amount);
          }
        }
      }
    } else if (tx.type === 'income') {
      addDelta(tx.accountId, -tx.amount);
    } else if (tx.type === 'transfer') {
      addDelta(tx.accountId, tx.amount);
      if (tx.toAccountId) addDelta(tx.toAccountId, -tx.amount);
    }

    data.accounts = data.accounts.map((acc) => {
      const delta = deltas.get(acc.id);
      return delta ? { ...acc, balance: acc.balance + delta, updatedAt: now } : acc;
    });

    this.save(data);
  }

  async createInstallment(input: CreateInstallmentInput): Promise<void> {
    const data = this.load();
    const now = new Date().toISOString();
    const totalAmount = Math.max(1, Math.round(Number(input.totalAmount) || 0));
    const remainingAmount = Math.min(totalAmount, Math.max(0, Math.round(Number(input.remainingAmount) || 0)));
    const totalTenor = Math.min(600, Math.max(1, Math.round(Number(input.totalTenor) || 1)));
    const paidTenor = Math.min(totalTenor, Math.max(0, Math.round(Number(input.paidTenor) || 0)));

    data.installments.push({
      id: generateSafeId('inst'),
      ownerId: 'demo-user',
      name: clampString(input.name, SCHEMA_LIMITS.INSTALLMENT_NAME_MAX),
      category: input.category,
      totalAmount,
      remainingAmount,
      monthlyPayment: Math.max(0, Math.round(Number(input.monthlyPayment) || 0)),
      totalTenor,
      paidTenor,
      dueDay: Math.min(31, Math.max(1, Math.round(Number(input.dueDay) || 1))),
      status: remainingAmount <= 0 ? 'paid_off' : 'active',
      note: clampString(input.note || '', SCHEMA_LIMITS.NOTE_MAX),
      createdAt: now,
      updatedAt: now,
    });
    this.save(data);
  }

  async payInstallment(input: PayInstallmentInput): Promise<void> {
    const data = this.load();
    const now = new Date().toISOString();
    const { installment, accountId, amount, date, note } = input;
    const payAmount = Math.min(installment.remainingAmount, Math.max(1, Math.round(amount)));
    const nextRemaining = Math.max(0, installment.remainingAmount - payAmount);
    const nextPaidTenor = Math.min(installment.totalTenor, installment.paidTenor + 1);
    const nextStatus = nextRemaining <= 0 ? 'paid_off' : 'active';

    data.installments = data.installments.map((inst) =>
      inst.id === installment.id
        ? {
            ...inst,
            remainingAmount: nextRemaining,
            paidTenor: nextPaidTenor,
            status: nextStatus,
            updatedAt: now,
          }
        : inst
    );

    data.accounts = data.accounts.map((acc) =>
      acc.id === accountId ? { ...acc, balance: acc.balance - payAmount, updatedAt: now } : acc
    );

    data.transactions.unshift({
      id: generateSafeId('tx-cicilan'),
      ownerId: 'demo-user',
      type: 'expense',
      expenseMode: 'single',
      amount: payAmount,
      personalShare: payAmount,
      accountId,
      toAccountId: '',
      category: 'Cicilan',
      date: SCHEMA_LIMITS.DATE_PATTERN.test(date) ? date : getTodayISO(),
      note: clampString(
        note || `Cicilan ke-${nextPaidTenor}/${installment.totalTenor}: ${installment.name}`,
        SCHEMA_LIMITS.NOTE_MAX
      ),
      installmentId: installment.id,
      splitMethod: 'equal',
      collectiveStatus: 'none',
      participants: [],
      createdAt: now,
      updatedAt: now,
    });

    this.save(data);
  }

  async deleteInstallment(installmentId: string): Promise<void> {
    const data = this.load();
    data.installments = data.installments.filter((i) => i.id !== installmentId);
    this.save(data);
  }

  async seedDemoData(): Promise<void> {
    const seed = createSeedDataset('demo-user');
    this.save(seed);
  }

  async clearAllData(): Promise<void> {
    this.save({ accounts: [], transactions: [], installments: [] });
  }
}
