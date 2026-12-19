import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  Eye,
  EyeOff,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import { AccountIconBadge } from '../components/AccountIconBadge';
import { SettleParticipantModal } from '../components/SettleParticipantModal';
import type { CollectiveParticipant, Installment, NavTab, Transaction } from '../types/finance';
import { ACCOUNT_TYPE_LABELS } from '../types/finance';
import { formatDateID, formatMonthYearID, getCurrentMonthPrefix } from '../utils/format';

interface DashboardPageProps {
  onNavigate: (tab: NavTab) => void;
  onOpenAddTransaction: () => void;
  onOpenCollectiveTransaction: () => void;
  onOpenTransfer: () => void;
  onQuickPayInstallment: (installment: Installment) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenAddTransaction,
  onOpenCollectiveTransaction,
  onOpenTransfer,
  onQuickPayInstallment,
}) => {
  const { user, profileDisplayName, profilePhotoUrl, accounts, transactions, installments, loading } = useFinance();
  const { hideBalance, toggleHideBalance, formatAmount } = usePrivacy();

  const [settlingTarget, setSettlingTarget] = useState<{
    tx: Transaction;
    participant: CollectiveParticipant;
  } | null>(null);

  const currentMonth = getCurrentMonthPrefix();
  const firstName = (profileDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Pengguna').split(' ')[0];

  const metrics = useMemo(() => {
    const totalCashAndBank = accounts.reduce((sum, a) => sum + a.balance, 0);
    const totalRemainingDebt = installments
      .filter((i) => i.status === 'active')
      .reduce((sum, i) => sum + i.remainingAmount, 0);
    const netWorth = totalCashAndBank - totalRemainingDebt;

    let monthlyIncome = 0;
    let monthlyExpense = 0;
    let unpaidPatunganTotal = 0;

    for (const tx of transactions) {
      if (tx.date.startsWith(currentMonth)) {
        if (tx.type === 'income') {
          monthlyIncome += tx.amount;
        } else if (tx.type === 'expense') {
          monthlyExpense += tx.expenseMode === 'collective' ? tx.personalShare : tx.amount;
        }
      }

      if (tx.type === 'expense' && tx.expenseMode === 'collective' && tx.collectiveStatus === 'unpaid') {
        for (const p of tx.participants) {
          if (!p.isPaid) {
            unpaidPatunganTotal += p.amount;
          }
        }
      }
    }

    return {
      totalCashAndBank,
      totalRemainingDebt,
      netWorth,
      monthlyIncome,
      monthlyExpense,
      unpaidPatunganTotal,
    };
  }, [accounts, transactions, installments, currentMonth]);

  const unpaidCollectiveTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          tx.type === 'expense' &&
          tx.expenseMode === 'collective' &&
          tx.collectiveStatus === 'unpaid' &&
          tx.participants.some((p) => !p.isPaid)
      ),
    [transactions]
  );

  const upcomingInstallments = useMemo(() => {
    const todayDay = new Date().getDate();
    return installments
      .filter((i) => i.status === 'active' && i.remainingAmount > 0)
      .sort((a, b) => {
        const distA = a.dueDay >= todayDay ? a.dueDay - todayDay : a.dueDay + 31 - todayDay;
        const distB = b.dueDay >= todayDay ? b.dueDay - todayDay : b.dueDay + 31 - todayDay;
        return distA - distB;
      })
      .slice(0, 4);
  }, [installments]);

  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);

  const accountMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      map.set(acc.id, acc.name);
    }
    return map;
  }, [accounts]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-36 rounded-2xl bg-slate-200/80" />
        <div className="grid grid-cols-4 gap-2.5">
          <div className="h-18 rounded-2xl bg-slate-200/70" />
          <div className="h-18 rounded-2xl bg-slate-200/70" />
          <div className="h-18 rounded-2xl bg-slate-200/70" />
          <div className="h-18 rounded-2xl bg-slate-200/70" />
        </div>
        <div className="h-24 rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Smooth M-Banking Floating Balance Card */}
      <section className="-mx-3.5 -mt-3.5 sm:mx-0 sm:mt-0">
        <div className="batik-hero px-3.5 pt-3 pb-14 sm:rounded-t-2xl sm:px-6 sm:pt-5 sm:pb-14 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {profilePhotoUrl ? (
                <img
                  src={profilePhotoUrl}
                  alt={firstName}
                  className="w-8.5 h-8.5 rounded-full object-cover ring-2 ring-white/30 shrink-0"
                />
              ) : (
                <div className="w-8.5 h-8.5 rounded-full bg-white/15 ring-1 ring-white/25 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {firstName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] text-sky-100/80 truncate">Halo, {firstName}</p>
                <p className="text-xs font-semibold text-white truncate">Ringkasan Keuangan Pribadi</p>
              </div>
            </div>
            <span className="text-[11px] text-sky-100/80 shrink-0">{formatMonthYearID(currentMonth)}</span>
          </div>
        </div>

        <div className="px-3.5 sm:px-5 -mt-11">
          <div className="batik-card rounded-2xl border p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">Kekayaan Bersih (Net Worth)</p>
                <h1 className="mt-0.5 font-mono text-xl sm:text-2xl font-bold tabular-nums tracking-tight text-slate-900 truncate">
                  {formatAmount(metrics.netWorth)}
                </h1>
              </div>

              <button
                type="button"
                onClick={toggleHideBalance}
                className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-[#0B3B69] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                aria-label={hideBalance ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
                title={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
              >
                {hideBalance ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
              </button>
            </div>

            {/* Compact 3-Column Sub-metrics inside card */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">Kas &amp; Bank</p>
                <p className="mt-0.5 font-mono text-xs sm:text-sm font-semibold tabular-nums text-slate-900 truncate">
                  {formatAmount(metrics.totalCashAndBank)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">Sisa Cicilan</p>
                <p className="mt-0.5 font-mono text-xs sm:text-sm font-semibold tabular-nums text-red-600 truncate">
                  {formatAmount(metrics.totalRemainingDebt)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">Piutang</p>
                <p className="mt-0.5 font-mono text-xs sm:text-sm font-semibold tabular-nums text-amber-700 truncate">
                  {formatAmount(metrics.unpaidPatunganTotal)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Quick Action Menu (4-Column M-Banking Icon Strip) */}
      <section className="grid grid-cols-4 gap-2 sm:gap-3">
        {[
          {
            label: 'Catat',
            icon: Plus,
            tone: 'bg-teal-50 text-teal-700',
            onClick: onOpenAddTransaction,
          },
          {
            label: 'Patungan',
            icon: Users,
            tone: 'bg-amber-50 text-amber-700',
            onClick: onOpenCollectiveTransaction,
          },
          {
            label: 'Transfer',
            icon: ArrowRightLeft,
            tone: 'bg-blue-50 text-blue-700',
            onClick: onOpenTransfer,
          },
          {
            label: 'Dompet',
            icon: Wallet,
            tone: 'bg-slate-100 text-slate-700',
            onClick: () => onNavigate('accounts'),
          },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className="batik-card rounded-2xl border py-2.5 px-1.5 flex flex-col items-center justify-center gap-1.5 hover:border-sky-300 active:scale-[0.97] transition-all cursor-pointer"
            >
              <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${action.tone}`}>
                <Icon className="w-4.5 h-4.5" />
              </span>
              <span className="text-[11px] font-medium text-slate-700 leading-none whitespace-nowrap">
                {action.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* Compact 2-Column Monthly Cashflow Strip */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <div className="batik-card rounded-2xl border p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-50/90 text-emerald-700 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs text-slate-500 truncate">Pemasukan Bln Ini</p>
            <p className="mt-0.5 font-mono text-xs sm:text-base font-bold tabular-nums text-emerald-700 truncate">
              {formatAmount(metrics.monthlyIncome)}
            </p>
          </div>
        </div>

        <div className="batik-card rounded-2xl border p-3.5 sm:p-4 flex items-center gap-2.5 sm:gap-3">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs text-slate-500 truncate">Pengeluaran Bln Ini</p>
            <p className="mt-0.5 font-mono text-xs sm:text-base font-bold tabular-nums text-red-600 truncate">
              {formatAmount(metrics.monthlyExpense)}
            </p>
          </div>
        </div>
      </section>

      {/* Compact Horizontal Accounts & Wallets Strip */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs sm:text-sm font-bold text-slate-800">Akun &amp; Dompet</h2>
          <button
            type="button"
            onClick={() => onNavigate('accounts')}
            className="text-[11px] font-semibold text-[#0B3B69] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Kelola</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {accounts.length === 0 ? (
          <div className="batik-card rounded-2xl border p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800">Akun masih kosong (0 data)</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Tambahkan rekening Bank/ATM, dompet tunai, atau e-wallet pertama Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="min-h-[36px] px-3 rounded-xl bg-[#0B3B69] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              + Tambah Akun
            </button>
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
            {accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => onNavigate('accounts')}
                className="batik-card min-w-[152px] sm:min-w-[180px] rounded-2xl border p-3 text-left space-y-2 hover:border-sky-300 transition-colors shrink-0 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <AccountIconBadge icon={acc.icon} color={acc.color} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{acc.name}</p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {ACCOUNT_TYPE_LABELS[acc.type]}
                    </p>
                  </div>
                </div>
                <p className="font-mono text-xs sm:text-sm font-bold tabular-nums text-slate-900 truncate">
                  {formatAmount(acc.balance)}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Bar Notifikasi Patungan Belum Lunas */}
      {unpaidCollectiveTransactions.length > 0 && (
        <section
          aria-label="Notifikasi patungan belum lunas"
          className="batik-card-amber rounded-2xl border p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Patungan Belum Lunas</h2>
                <p className="text-[11px] text-slate-600">Ceklis peserta yang sudah ganti dana</p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold tabular-nums text-amber-900 shrink-0">
              {formatAmount(metrics.unpaidPatunganTotal)}
            </span>
          </div>

          <div className="divide-y divide-amber-200/60 bg-white rounded-xl border border-amber-200/70 overflow-hidden">
            {unpaidCollectiveTransactions.map((tx) => {
              const unpaidFriends = tx.participants.filter((p) => !p.isPaid);
              return (
                <div key={tx.id} className="p-3 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs font-semibold text-slate-900 truncate">
                        {tx.note || tx.category}
                      </h3>
                      <p className="text-[10px] text-slate-500">
                        {formatDateID(tx.date)} · {accountMap.get(tx.accountId) || 'Akun'} · Total{' '}
                        <span className="font-mono tabular-nums">{formatAmount(tx.amount)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {unpaidFriends.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => setSettlingTarget({ tx, participant: person })}
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-200/80 hover:border-teal-400 hover:bg-teal-50/40 transition-colors flex items-center justify-between gap-2 text-left group cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-4.5 h-4.5 rounded-md border-2 border-slate-300 group-hover:border-teal-600 flex items-center justify-center shrink-0 transition-colors"
                            aria-hidden="true"
                          >
                            <Check className="w-3 h-3 text-transparent group-hover:text-teal-600" />
                          </span>
                          <span className="text-xs font-medium text-slate-800 truncate">
                            {person.name}
                          </span>
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                            {formatAmount(person.amount)}
                          </span>
                          <span className="text-[11px] font-semibold text-teal-700 whitespace-nowrap">
                            Lunas
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Lower 2-Column Content Grid: Recent Transactions & Upcoming Installments */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Transaksi Terbaru */}
        <div className="batik-card lg:col-span-7 rounded-2xl border overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">Transaksi Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-[11px] font-semibold text-[#0B3B69] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="p-6 text-center space-y-2.5">
              <p className="text-xs text-slate-500">Belum ada transaksi tercatat.</p>
              <button
                type="button"
                onClick={onOpenAddTransaction}
                className="min-h-[38px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                + Catat Transaksi Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const isExpense = tx.type === 'expense';
                const isIncome = tx.type === 'income';
                const isTransfer = tx.type === 'transfer';
                const fromName = accountMap.get(tx.accountId) || 'Akun';
                const toName = tx.toAccountId ? accountMap.get(tx.toAccountId) || 'Akun' : '';

                return (
                  <div
                    key={tx.id}
                    className="px-4 py-3 flex items-center justify-between gap-2.5 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isIncome
                            ? 'bg-emerald-50 text-emerald-700'
                            : isTransfer
                              ? 'bg-blue-50 text-blue-700'
                              : tx.expenseMode === 'collective'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : isTransfer ? (
                          <ArrowRightLeft className="w-4 h-4" />
                        ) : tx.expenseMode === 'collective' ? (
                          <Users className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                          {tx.note || tx.category}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {tx.category} · {formatDateID(tx.date)} ·{' '}
                          {isTransfer ? `${fromName} → ${toName}` : fromName}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xs sm:text-sm font-semibold tabular-nums ${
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
                        <p className="text-[10px] font-mono tabular-nums text-slate-400">
                          Saya {formatAmount(tx.personalShare)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cicilan Terdekat */}
        <div className="batik-card lg:col-span-5 rounded-2xl border overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">Cicilan Terdekat</h2>
            <button
              type="button"
              onClick={() => onNavigate('installments')}
              className="text-[11px] font-semibold text-[#0B3B69] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Kelola</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {upcomingInstallments.length === 0 ? (
            <div className="p-6 text-center space-y-1.5">
              <CalendarClock className="w-6 h-6 text-slate-300 mx-auto" />
              <p className="text-xs text-slate-500">Tidak ada cicilan aktif saat ini.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingInstallments.map((inst) => {
                const progressPct = Math.min(
                  100,
                  Math.round(((inst.totalAmount - inst.remainingAmount) / Math.max(1, inst.totalAmount)) * 100)
                );
                return (
                  <div key={inst.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">{inst.name}</p>
                        <p className="text-[11px] text-slate-500">
                          Tgl {inst.dueDay} · Bulan {inst.paidTenor}/{inst.totalTenor}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickPayInstallment(inst)}
                        className="min-h-[32px] px-3 rounded-lg bg-teal-50 text-teal-800 hover:bg-teal-100 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Bayar
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          Sisa{' '}
                          <strong className="font-mono tabular-nums text-slate-800">
                            {formatAmount(inst.remainingAmount)}
                          </strong>
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatAmount(inst.monthlyPayment)}/bln
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <SettleParticipantModal
        transaction={settlingTarget?.tx ?? null}
        participant={settlingTarget?.participant ?? null}
        onClose={() => setSettlingTarget(null)}
      />
    </div>
  );
};
