import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import { SettleParticipantModal } from '../components/SettleParticipantModal';
import type { CollectiveParticipant, Transaction } from '../types/finance';
import { formatDateID } from '../utils/format';

interface TransactionsPageProps {
  onOpenAddTransaction: () => void;
}

type FilterKind = 'all' | 'expense' | 'income' | 'transfer' | 'collective';

export const TransactionsPage: React.FC<TransactionsPageProps> = ({ onOpenAddTransaction }) => {
  const { accounts, transactions, deleteTransaction } = useFinance();
  const { formatAmount } = usePrivacy();

  const [filterKind, setFilterKind] = useState<FilterKind>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [settlingTarget, setSettlingTarget] = useState<{
    tx: Transaction;
    participant: CollectiveParticipant;
  } | null>(null);

  const accountMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      map.set(acc.id, acc.name);
    }
    return map;
  }, [accounts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterKind === 'collective') {
        if (!(tx.type === 'expense' && tx.expenseMode === 'collective')) return false;
      } else if (filterKind !== 'all' && tx.type !== filterKind) {
        return false;
      }

      if (accountFilter !== 'all') {
        if (tx.accountId !== accountFilter && tx.toAccountId !== accountFilter) return false;
      }

      if (q) {
        const hay = [
          tx.note,
          tx.category,
          accountMap.get(tx.accountId) || '',
          accountMap.get(tx.toAccountId) || '',
          ...tx.participants.map((p) => p.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [transactions, filterKind, accountFilter, searchQuery, accountMap]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Transaksi Harian</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pengeluaran, patungan, pemasukan &amp; transfer
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddTransaction}
          className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-xs font-semibold hover:opacity-95 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Catat</span>
        </button>
      </section>

      {/* Filter Bar */}
      <section className="batik-card rounded-2xl border p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari catatan, kategori, atau teman patungan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[38px] rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            aria-label="Filter berdasarkan akun"
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">Semua Akun</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
        </div>

        {/* Interactive Segmented Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'expense', label: 'Pengeluaran' },
              { key: 'income', label: 'Pemasukan' },
              { key: 'transfer', label: 'Transfer' },
              { key: 'collective', label: 'Patungan Kolektif' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterKind(tab.key)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterKind === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Transaction List */}
      <section className="batik-card rounded-2xl border overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">Tidak ada transaksi ditemukan</p>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau catat transaksi baru untuk mulai melacak arus kas.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((tx) => {
              const isExpense = tx.type === 'expense';
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';
              const fromName = accountMap.get(tx.accountId) || 'Akun';
              const toName = tx.toAccountId ? accountMap.get(tx.toAccountId) || 'Akun' : '';

              return (
                <div key={tx.id} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/40 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          isIncome
                            ? 'bg-emerald-50 text-emerald-700'
                            : isTransfer
                              ? 'bg-blue-50 text-blue-700'
                              : tx.expenseMode === 'collective'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="w-4.5 h-4.5" />
                        ) : isTransfer ? (
                          <ArrowRightLeft className="w-4.5 h-4.5" />
                        ) : tx.expenseMode === 'collective' ? (
                          <Users className="w-4.5 h-4.5" />
                        ) : (
                          <ArrowUpRight className="w-4.5 h-4.5" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {tx.note || tx.category}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {tx.category} · {formatDateID(tx.date)} ·{' '}
                          {isTransfer ? `${fromName} → ${toName}` : fromName}
                          {isExpense && (
                            <>
                              {' '}
                              ·{' '}
                              <span
                                className={
                                  tx.expenseMode === 'collective'
                                    ? tx.collectiveStatus === 'settled'
                                      ? 'text-emerald-700 font-medium'
                                      : 'text-amber-700 font-medium'
                                    : ''
                                }
                              >
                                {tx.expenseMode === 'collective'
                                  ? `Kolektif (${tx.collectiveStatus === 'settled' ? 'Lunas' : 'Belum Lunas'})`
                                  : 'Single'}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 shrink-0">
                      <div className="text-right">
                        <p
                          className={`font-mono text-sm font-bold tabular-nums ${
                            isIncome
                              ? 'text-emerald-700'
                              : isTransfer
                                ? 'text-blue-700'
                                : 'text-slate-900'
                          }`}
                        >
                          {isIncome
                            ? formatAmount(tx.amount, { showSign: true })
                            : isTransfer
                              ? formatAmount(tx.amount)
                              : formatAmount(-tx.amount)}
                        </p>
                        {isExpense && tx.expenseMode === 'collective' && (
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            Porsi Saya {formatAmount(tx.personalShare)}
                          </p>
                        )}
                      </div>

                      {confirmDeleteId === tx.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteTransaction(tx);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[34px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                        >
                          Hapus?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          aria-label="Hapus transaksi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Collective Participants Breakdown */}
                  {isExpense && tx.expenseMode === 'collective' && tx.participants.length > 0 && (
                    <div className="sm:pl-13 pt-1">
                      <div className="rounded-xl bg-slate-50 border border-slate-200/70 divide-y divide-slate-200/60">
                        {tx.participants.map((p) => (
                          <div
                            key={p.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {p.isPaid ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSettlingTarget({ tx, participant: p })}
                                  className="w-5 h-5 rounded-md border-2 border-slate-300 hover:border-teal-600 flex items-center justify-center shrink-0 cursor-pointer"
                                  aria-label={`Tandai ${p.name} lunas`}
                                >
                                  <Check className="w-3 h-3 text-transparent hover:text-teal-600" />
                                </button>
                              )}
                              <div className="min-w-0">
                                <span className="font-medium text-slate-800">{p.name}</span>
                                <span className="text-slate-500">
                                  {' '}
                                  ·{' '}
                                  {p.isMe
                                    ? 'Beban Pribadi'
                                    : p.isPaid
                                      ? `Lunas ke ${accountMap.get(p.receivedAccountId) || 'Akun'}`
                                      : 'Belum Lunas'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono font-semibold tabular-nums text-slate-800">
                                {formatAmount(p.amount)}
                              </span>
                              {!p.isPaid && (
                                <button
                                  type="button"
                                  onClick={() => setSettlingTarget({ tx, participant: p })}
                                  className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                                >
                                  Lunasi
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <SettleParticipantModal
        transaction={settlingTarget?.tx ?? null}
        participant={settlingTarget?.participant ?? null}
        onClose={() => setSettlingTarget(null)}
      />
    </div>
  );
};
