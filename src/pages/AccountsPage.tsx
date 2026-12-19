import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import { AccountIconBadge } from '../components/AccountIconBadge';
import { HideSaldoButton } from '../components/HideSaldoButton';
import {
  ACCOUNT_COLOR_PRESETS,
  ACCOUNT_TYPE_LABELS,
  SCHEMA_LIMITS,
  type Account,
  type AccountIcon,
  type AccountType,
} from '../types/finance';
import { formatNumberInput, parseRupiahInput } from '../utils/format';

interface AccountsPageProps {
  onOpenTransfer: () => void;
  openAddTrigger?: number;
}

const ICON_OPTIONS: { value: AccountIcon; label: string }[] = [
  { value: 'landmark', label: 'Bank' },
  { value: 'credit-card', label: 'Kartu ATM' },
  { value: 'wallet', label: 'Dompet' },
  { value: 'banknote', label: 'Tunai' },
  { value: 'smartphone', label: 'E-Wallet' },
];

export const AccountsPage: React.FC<AccountsPageProps> = ({ onOpenTransfer, openAddTrigger }) => {
  const { accounts, createAccount, updateAccount, deleteAccount } = useFinance();
  const { formatAmount } = usePrivacy();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [lastFourDigits, setLastFourDigits] = useState('');
  const [balanceText, setBalanceText] = useState('');
  const [color, setColor] = useState<string>(ACCOUNT_COLOR_PRESETS[0].value);
  const [icon, setIcon] = useState<AccountIcon>('landmark');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  React.useEffect(() => {
    if (openAddTrigger && openAddTrigger > 0) {
      openCreateModal();
    }
  }, [openAddTrigger]);

  const openCreateModal = () => {
    setEditingAccount(null);
    setName('');
    setType('bank');
    setLastFourDigits('');
    setBalanceText('');
    setColor(ACCOUNT_COLOR_PRESETS[0].value);
    setIcon('landmark');
    setModalOpen(true);
  };

  const openEditModal = (acc: Account) => {
    setEditingAccount(acc);
    setName(acc.name);
    setType(acc.type);
    setLastFourDigits(acc.lastFourDigits);
    setBalanceText(formatNumberInput(String(Math.max(0, Math.round(acc.balance)))));
    setColor(acc.color);
    setIcon(acc.icon);
    setModalOpen(true);
  };

  const handleTypeSelect = (nextType: AccountType) => {
    setType(nextType);
    if (!editingAccount) {
      if (nextType === 'bank') setIcon('landmark');
      else if (nextType === 'cash') setIcon('wallet');
      else setIcon('smartphone');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    const numericBalance = parseRupiahInput(balanceText);
    try {
      if (editingAccount) {
        await updateAccount({
          id: editingAccount.id,
          name: name.trim(),
          type,
          lastFourDigits,
          color,
          icon,
          balance: numericBalance,
        });
      } else {
        await createAccount({
          name: name.trim(),
          type,
          lastFourDigits,
          color,
          icon,
          initialBalance: numericBalance,
        });
      }
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const grouped = useMemo(() => {
    const groups: { type: AccountType; title: string; items: Account[]; total: number }[] = [
      { type: 'bank', title: 'Bank / ATM', items: [], total: 0 },
      { type: 'cash', title: 'Dompet Tunai / Cash', items: [], total: 0 },
      { type: 'ewallet', title: 'E-Wallet', items: [], total: 0 },
    ];
    for (const acc of accounts) {
      const target = groups.find((g) => g.type === acc.type) ?? groups[0];
      target.items.push(acc);
      target.total += acc.balance;
    }
    return groups;
  }, [accounts]);

  const grandTotal = useMemo(() => accounts.reduce((sum, a) => sum + a.balance, 0), [accounts]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Toolbar with Quick Hide Saldo & Primary Actions */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Akun &amp; Dompet</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Total saldo:{' '}
            <strong className="font-mono tabular-nums text-slate-900">{formatAmount(grandTotal)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HideSaldoButton variant="light" />
          <button
            type="button"
            onClick={onOpenTransfer}
            disabled={accounts.length < 2}
            className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-xs font-semibold hover:opacity-95 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Akun</span>
          </button>
        </div>
      </section>

      {/* Account Groups */}
      {accounts.length === 0 ? (
        <section className="batik-card rounded-2xl border p-7 text-center space-y-2.5">
          <p className="text-sm font-semibold text-slate-800">Belum ada rekening atau dompet</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            Tambahkan rekening Bank/ATM (BCA, Mandiri, BRI), Dompet Saku tunai, atau E-Wallet agar seluruh saldo terpantau otomatis.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-1 min-h-[40px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 cursor-pointer"
          >
            + Tambah Akun Pertama
          </button>
        </section>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          {grouped
            .filter((g) => g.items.length > 0)
            .map((group) => (
              <section key={group.type} className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-3 px-0.5">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-800">
                    {group.title}{' '}
                    <span className="font-normal text-slate-400">({group.items.length})</span>
                  </h2>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-600">
                    {formatAmount(group.total)}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {group.items.map((acc) => (
                    <article
                      key={acc.id}
                      className="batik-card rounded-2xl border p-4 flex flex-col justify-between gap-3 hover:border-sky-300 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AccountIconBadge icon={acc.icon} color={acc.color} size="md" />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 truncate">{acc.name}</h3>
                            <p className="text-[11px] text-slate-500 truncate">
                              {ACCOUNT_TYPE_LABELS[acc.type]}
                              {acc.lastFourDigits ? ` · •••• ${acc.lastFourDigits}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(acc)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            aria-label={`Edit ${acc.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {deletingId === acc.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteAccount(acc.id);
                                setDeletingId(null);
                              }}
                              className="px-2 h-8 rounded-lg bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 cursor-pointer"
                            >
                              Hapus?
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeletingId(acc.id)}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              aria-label={`Hapus ${acc.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between gap-2">
                        <span className="text-xs text-slate-500">Saldo Real-Time</span>
                        <span
                          className={`font-mono text-lg font-bold tabular-nums ${
                            acc.balance < 0 ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {formatAmount(acc.balance)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
        </div>
      )}

      {/* Add / Edit Account Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingAccount ? 'Edit Akun' : 'Tambah Akun Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Tutup form akun"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">Jenis Akun</span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      { key: 'bank', label: 'Bank / ATM' },
                      { key: 'cash', label: 'Cash' },
                      { key: 'ewallet', label: 'E-Wallet' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleTypeSelect(item.key)}
                      className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                        type === item.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="acc-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Akun
                </label>
                <input
                  id="acc-name"
                  type="text"
                  maxLength={SCHEMA_LIMITS.ACCOUNT_NAME_MAX}
                  placeholder={
                    type === 'bank'
                      ? 'Misal: BCA Utama, BRI Tabungan'
                      : type === 'cash'
                        ? 'Misal: Dompet Saku, Uang Kas'
                        : 'Misal: GoPay, OVO, DANA'
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-balance" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {editingAccount ? 'Saldo Saat Ini' : 'Saldo Awal'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-500">
                      Rp
                    </span>
                    <input
                      id="acc-balance"
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={balanceText}
                      onChange={(e) => setBalanceText(formatNumberInput(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-9 pr-3 font-mono text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="acc-digits" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    4 Digit Akhir (Opsional)
                  </label>
                  <input
                    id="acc-digits"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4821"
                    value={lastFourDigits}
                    onChange={(e) => setLastFourDigits(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">Warna Pembeda</span>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCOUNT_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setColor(preset.value)}
                      className={`w-8 h-8 rounded-lg transition-transform cursor-pointer ${
                        color === preset.value ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : ''
                      }`}
                      style={{ backgroundColor: preset.value }}
                      aria-label={`Pilih warna ${preset.label}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">Ikon</span>
                <div className="grid grid-cols-5 gap-2">
                  {ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setIcon(opt.value)}
                      className={`min-h-[44px] rounded-xl border text-[11px] font-medium flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                        icon === opt.value
                          ? 'border-teal-600 bg-teal-50 text-teal-800 font-semibold'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : editingAccount ? 'Simpan Perubahan' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
