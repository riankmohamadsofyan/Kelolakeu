import type { Account, Installment, Transaction } from '../types/finance';

export interface SeedDataset {
  accounts: Account[];
  transactions: Transaction[];
  installments: Installment[];
}

function getRecentDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createSeedDataset(ownerId: string): SeedDataset {
  const now = new Date().toISOString();

  // Strictly <= 10 total documents (3 Accounts + 5 Transactions + 2 Installments = 10 docs)
  // Balances mathematically reconcile with initialBalance + all seed transaction impacts:
  // BCA Utama: 15.695.000 - 360.000 - 485.000 = 14.850.000
  // Mandiri Payroll: 1.200.000 + 12.500.000 - 500.000 = 13.200.000
  // Dompet Saku: 900.000 + 500.000 - 250.000 = 1.150.000
  const accounts: Account[] = [
    {
      id: 'acc-bca-utama',
      ownerId,
      name: 'BCA Utama',
      type: 'bank',
      lastFourDigits: '4821',
      color: '#1D4ED8',
      icon: 'landmark',
      initialBalance: 15695000,
      balance: 14850000,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc-mandiri-payroll',
      ownerId,
      name: 'Mandiri Payroll',
      type: 'bank',
      lastFourDigits: '9104',
      color: '#1E3A8A',
      icon: 'credit-card',
      initialBalance: 1200000,
      balance: 13200000,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'acc-dompet-saku',
      ownerId,
      name: 'Dompet Saku (Tunai)',
      type: 'cash',
      lastFourDigits: '',
      color: '#0F766E',
      icon: 'wallet',
      initialBalance: 900000,
      balance: 1150000,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx-gaji-bulanan',
      ownerId,
      type: 'income',
      expenseMode: 'single',
      amount: 12500000,
      personalShare: 0,
      accountId: 'acc-mandiri-payroll',
      toAccountId: '',
      category: 'Gaji',
      date: getRecentDate(10),
      note: 'Gaji bulanan bersih',
      installmentId: '',
      splitMethod: 'equal',
      collectiveStatus: 'none',
      participants: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-patungan-makan',
      ownerId,
      type: 'expense',
      expenseMode: 'collective',
      amount: 360000,
      personalShare: 120000,
      accountId: 'acc-bca-utama',
      toAccountId: '',
      category: 'Patungan',
      date: getRecentDate(2),
      note: 'Makan malam bareng tim di Sate Khas',
      installmentId: '',
      splitMethod: 'equal',
      collectiveStatus: 'unpaid',
      participants: [
        {
          id: 'p-saya',
          name: 'Saya',
          amount: 120000,
          isMe: true,
          isPaid: true,
          paidAt: getRecentDate(2),
          receivedAccountId: 'acc-bca-utama',
        },
        {
          id: 'p-budi',
          name: 'Budi Santoso',
          amount: 120000,
          isMe: false,
          isPaid: false,
          paidAt: '',
          receivedAccountId: '',
        },
        {
          id: 'p-citra',
          name: 'Citra Dewi',
          amount: 120000,
          isMe: false,
          isPaid: false,
          paidAt: '',
          receivedAccountId: '',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-patungan-futsal',
      ownerId,
      type: 'expense',
      expenseMode: 'collective',
      amount: 250000,
      personalShare: 100000,
      accountId: 'acc-dompet-saku',
      toAccountId: '',
      category: 'Patungan',
      date: getRecentDate(4),
      note: 'Sewa lapangan futsal mingguan',
      installmentId: '',
      splitMethod: 'custom',
      collectiveStatus: 'unpaid',
      participants: [
        {
          id: 'p-saya-2',
          name: 'Saya',
          amount: 100000,
          isMe: true,
          isPaid: true,
          paidAt: getRecentDate(4),
          receivedAccountId: 'acc-dompet-saku',
        },
        {
          id: 'p-dimas',
          name: 'Dimas Pratama',
          amount: 150000,
          isMe: false,
          isPaid: false,
          paidAt: '',
          receivedAccountId: '',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-belanja-harian',
      ownerId,
      type: 'expense',
      expenseMode: 'single',
      amount: 485000,
      personalShare: 485000,
      accountId: 'acc-bca-utama',
      toAccountId: '',
      category: 'Belanja Harian',
      date: getRecentDate(3),
      note: 'Belanja kebutuhan bulanan supermarket',
      installmentId: '',
      splitMethod: 'equal',
      collectiveStatus: 'none',
      participants: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-tarik-tunai',
      ownerId,
      type: 'transfer',
      expenseMode: 'single',
      amount: 500000,
      personalShare: 0,
      accountId: 'acc-mandiri-payroll',
      toAccountId: 'acc-dompet-saku',
      category: 'Transfer',
      date: getRecentDate(5),
      note: 'Tarik tunai ATM ke Dompet Saku',
      installmentId: '',
      splitMethod: 'equal',
      collectiveStatus: 'none',
      participants: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const installments: Installment[] = [
    {
      id: 'inst-motor-pcx',
      ownerId,
      name: 'Cicilan Motor Honda PCX',
      category: 'kendaraan',
      totalAmount: 36000000,
      remainingAmount: 15000000,
      monthlyPayment: 1500000,
      totalTenor: 24,
      paidTenor: 14,
      dueDay: 25,
      status: 'active',
      note: 'Autodebit atau transfer via BCA',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'inst-pinjaman-renov',
      ownerId,
      name: 'Cicilan Renovasi Dapur',
      category: 'pinjaman',
      totalAmount: 12000000,
      remainingAmount: 4000000,
      monthlyPayment: 1000000,
      totalTenor: 12,
      paidTenor: 8,
      dueDay: 28,
      status: 'active',
      note: 'Pinjaman koperasi karyawan',
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { accounts, transactions, installments };
}
