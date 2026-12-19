export type AccountType = 'bank' | 'cash' | 'ewallet';
export type AccountIcon = 'landmark' | 'credit-card' | 'wallet' | 'banknote' | 'smartphone';

export interface Account {
  id: string;
  ownerId: string;
  name: string;
  type: AccountType;
  lastFourDigits: string;
  color: string;
  icon: AccountIcon;
  initialBalance: number;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType = 'expense' | 'income' | 'transfer';
export type ExpenseMode = 'single' | 'collective';
export type SplitMethod = 'equal' | 'custom' | 'itemized';
export type CollectiveStatus = 'none' | 'unpaid' | 'settled';

export interface CollectiveParticipant {
  id: string;
  name: string;
  amount: number;
  isMe: boolean;
  isPaid: boolean;
  paidAt: string;
  receivedAccountId: string;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  expenseMode: ExpenseMode;
  amount: number;
  personalShare: number;
  accountId: string;
  toAccountId: string;
  category: string;
  date: string; // YYYY-MM-DD
  note: string;
  installmentId: string;
  splitMethod: SplitMethod;
  collectiveStatus: CollectiveStatus;
  participants: CollectiveParticipant[];
  createdAt: string;
  updatedAt: string;
}

export type InstallmentCategory = 'kpr' | 'kendaraan' | 'pinjaman' | 'pribadi' | 'kartu_kredit';
export type InstallmentStatus = 'active' | 'paid_off';

export interface Installment {
  id: string;
  ownerId: string;
  name: string;
  category: InstallmentCategory;
  totalAmount: number;
  remainingAmount: number;
  monthlyPayment: number;
  totalTenor: number;
  paidTenor: number;
  dueDay: number;
  status: InstallmentStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export type NavTab = 'dashboard' | 'accounts' | 'transactions' | 'installments' | 'reports';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  ACCOUNT_NAME_MAX: 80,
  LAST_FOUR_PATTERN: /^[0-9]{0,4}$/,
  CATEGORY_MAX: 60,
  NOTE_MAX: 300,
  PARTICIPANT_NAME_MAX: 80,
  PARTICIPANTS_MAX: 20,
  INSTALLMENT_NAME_MAX: 100,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export const EXPENSE_CATEGORIES = [
  'Makan & Minum',
  'Belanja Harian',
  'Transportasi',
  'Tagihan & Utilitas',
  'Patungan',
  'Cicilan',
  'Hiburan',
  'Kesehatan',
  'Pendidikan',
  'Lainnya',
] as const;

export const INCOME_CATEGORIES = [
  'Gaji',
  'Bonus',
  'Freelance',
  'Usaha',
  'Investasi',
  'Hadiah',
  'Lainnya',
] as const;

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Bank / ATM',
  cash: 'Dompet Tunai',
  ewallet: 'E-Wallet',
};

export const INSTALLMENT_CATEGORY_LABELS: Record<InstallmentCategory, string> = {
  kpr: 'KPR / Rumah',
  kendaraan: 'Cicilan Kendaraan',
  pinjaman: 'Pinjaman Bank/Koperasi',
  pribadi: 'Utang Pribadi',
  kartu_kredit: 'Cicilan Kartu Kredit',
};

export const ACCOUNT_COLOR_PRESETS = [
  { label: 'Emerald', value: '#0F766E' },
  { label: 'BCA Blue', value: '#1D4ED8' },
  { label: 'Mandiri Navy', value: '#1E3A8A' },
  { label: 'Amber Gold', value: '#B45309' },
  { label: 'Slate Charcoal', value: '#334155' },
  { label: 'Forest Green', value: '#047857' },
  { label: 'Crimson', value: '#B91C1C' },
  { label: 'Indigo', value: '#4338CA' },
] as const;
