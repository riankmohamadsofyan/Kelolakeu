import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Calculator, Minus, Percent, Plus, Users, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SCHEMA_LIMITS,
  type CollectiveParticipant,
  type ExpenseMode,
  type SplitMethod,
  type TransactionType,
} from '../types/finance';
import { formatNumberInput, formatRupiah, getTodayISO, parseRupiahInput } from '../utils/format';

interface TransactionModalProps {
  open: boolean;
  defaultType?: TransactionType;
  defaultExpenseMode?: ExpenseMode;
  onClose: () => void;
  onRequestAddAccount?: () => void;
}

interface ParticipantDraft {
  id: string;
  name: string;
  amountText: string; // Used as original item price in 'itemized' mode, or custom final amount in 'custom' mode
  isMe: boolean;
}

type DiscountKind = 'discount_pct' | 'pay_pct' | 'voucher_rp';

function distributeEqually(total: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({ length: count }, (_, idx) => (idx === 0 ? base + remainder : base));
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  defaultType = 'expense',
  defaultExpenseMode = 'single',
  onClose,
  onRequestAddAccount,
}) => {
  const { accounts, createTransaction } = useFinance();
  const { formatAmount } = usePrivacy();

  const [type, setType] = useState<TransactionType>(defaultType);
  const [expenseMode, setExpenseMode] = useState<ExpenseMode>(defaultExpenseMode);
  const [amountText, setAmountText] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');

  // Collective split-bill states
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('itemized');
  const [discountKind, setDiscountKind] = useState<DiscountKind>('discount_pct');
  const [discountValueText, setDiscountValueText] = useState('');
  const [ppnPctText, setPpnPctText] = useState('');
  const [shippingFeeText, setShippingFeeText] = useState('');
  const [adminFeeText, setAdminFeeText] = useState('');

  const [participants, setParticipants] = useState<ParticipantDraft[]>([
    { id: 'p-1', name: 'Saya', amountText: '', isMe: true },
    { id: 'p-2', name: '', amountText: '', isMe: false },
  ]);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType(defaultType);
    setExpenseMode(defaultType === 'expense' ? defaultExpenseMode : 'single');
    setAmountText('');
    setDate(getTodayISO());
    setNote('');
    setErrorMsg('');
    setSplitMethod('itemized');
    setDiscountKind('discount_pct');
    setDiscountValueText('');
    setPpnPctText('');
    setShippingFeeText('');
    setAdminFeeText('');
    setCategory(
      defaultType === 'income'
        ? INCOME_CATEGORIES[0]
        : defaultExpenseMode === 'collective'
          ? 'Patungan'
          : EXPENSE_CATEGORIES[0]
    );
    setParticipants([
      { id: 'p-1', name: 'Saya', amountText: '', isMe: true },
      { id: 'p-2', name: '', amountText: '', isMe: false },
    ]);
    if (accounts.length > 0) {
      setAccountId(accounts[0].id);
      setToAccountId(accounts.length > 1 ? accounts[1].id : '');
    }
  }, [open, defaultType, defaultExpenseMode, accounts]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setErrorMsg('');
    if (nextType === 'expense') {
      setCategory(expenseMode === 'collective' ? 'Patungan' : EXPENSE_CATEGORIES[0]);
    } else if (nextType === 'income') {
      setCategory(INCOME_CATEGORIES[0]);
      setExpenseMode('single');
    } else {
      setCategory('Transfer');
      setExpenseMode('single');
      if (accounts.length > 1 && (!toAccountId || toAccountId === accountId)) {
        const alt = accounts.find((a) => a.id !== accountId);
        if (alt) setToAccountId(alt.id);
      }
    }
  };

  const manualTotalAmount = useMemo(() => parseRupiahInput(amountText), [amountText]);
  const shippingFee = useMemo(() => parseRupiahInput(shippingFeeText), [shippingFeeText]);
  const adminFee = useMemo(() => parseRupiahInput(adminFeeText), [adminFeeText]);
  const totalExtraFees = shippingFee + adminFee;

  const ppnPct = useMemo(
    () => Math.min(100, Math.max(0, Number.parseFloat(ppnPctText.replace(',', '.')) || 0)),
    [ppnPctText]
  );

  // Compute per-participant breakdown for all 3 split methods (itemized, equal, custom)
  const itemizedCalc = useMemo(() => {
    const rawItems = participants.map((p) => parseRupiahInput(p.amountText));
    const rawSubtotal = rawItems.reduce((sum, v) => sum + v, 0);

    let payMultiplier = 1;
    let effectiveDiscountPct = 0;

    if (discountKind === 'discount_pct') {
      const pct = Math.min(100, Math.max(0, Number.parseFloat(discountValueText.replace(',', '.')) || 0));
      effectiveDiscountPct = pct;
      payMultiplier = (100 - pct) / 100;
    } else if (discountKind === 'pay_pct') {
      const pct = Math.min(100, Math.max(0, Number.parseFloat(discountValueText.replace(',', '.')) || 100));
      payMultiplier = pct / 100;
      effectiveDiscountPct = Math.max(0, 100 - pct);
    } else {
      const voucher = Math.min(rawSubtotal, parseRupiahInput(discountValueText));
      if (rawSubtotal > 0) {
        payMultiplier = (rawSubtotal - voucher) / rawSubtotal;
        effectiveDiscountPct = Math.round((voucher / rawSubtotal) * 1000) / 10;
      }
    }

    const extraPerPersonList = distributeEqually(totalExtraFees, participants.length);

    const rows = participants.map((p, idx) => {
      const rawPrice = rawItems[idx] ?? 0;
      const afterDiscount = Math.round(rawPrice * payMultiplier);
      const ppnAmount = Math.round(afterDiscount * (ppnPct / 100));
      const extraShare = extraPerPersonList[idx] ?? 0;
      const finalAmount = afterDiscount + ppnAmount + extraShare;
      return {
        ...p,
        rawPrice,
        afterDiscount,
        ppnAmount,
        extraShare,
        numericAmount: finalAmount,
      };
    });

    const grandTotal = rows.reduce((sum, r) => sum + r.numericAmount, 0);
    const totalAfterDiscount = rows.reduce((sum, r) => sum + r.afterDiscount, 0);
    const totalPpn = rows.reduce((sum, r) => sum + r.ppnAmount, 0);

    return {
      rows,
      rawSubtotal,
      totalAfterDiscount,
      totalPpn,
      ppnPct,
      effectiveDiscountPct,
      payPctDisplay: Math.round(payMultiplier * 1000) / 10,
      extraPerPerson: participants.length > 0 ? Math.round(totalExtraFees / participants.length) : 0,
      grandTotal,
    };
  }, [participants, discountKind, discountValueText, ppnPct, totalExtraFees]);

  const computedParticipants = useMemo(() => {
    if (type !== 'expense' || expenseMode !== 'collective') return [];
    if (splitMethod === 'itemized') {
      return itemizedCalc.rows;
    }
    if (splitMethod === 'equal') {
      const shares = distributeEqually(manualTotalAmount, participants.length);
      return participants.map((p, idx) => ({
        ...p,
        rawPrice: shares[idx] ?? 0,
        afterDiscount: shares[idx] ?? 0,
        ppnAmount: 0,
        extraShare: 0,
        numericAmount: shares[idx] ?? 0,
      }));
    }
    return participants.map((p) => {
      const val = parseRupiahInput(p.amountText);
      return {
        ...p,
        rawPrice: val,
        afterDiscount: val,
        ppnAmount: 0,
        extraShare: 0,
        numericAmount: val,
      };
    });
  }, [type, expenseMode, splitMethod, itemizedCalc.rows, manualTotalAmount, participants]);

  const effectiveTotalAmount =
    type === 'expense' && expenseMode === 'collective' && splitMethod === 'itemized'
      ? itemizedCalc.grandTotal
      : manualTotalAmount;

  const customSum = useMemo(
    () => computedParticipants.reduce((acc, p) => acc + p.numericAmount, 0),
    [computedParticipants]
  );

  const myShare = computedParticipants[0]?.numericAmount ?? 0;
  const friendsReceivable = Math.max(0, effectiveTotalAmount - myShare);

  const handleParticipantCountDelta = (delta: number) => {
    setParticipants((prev) => {
      const nextCount = Math.min(SCHEMA_LIMITS.PARTICIPANTS_MAX, Math.max(2, prev.length + delta));
      if (nextCount === prev.length) return prev;
      if (nextCount > prev.length) {
        const added = Array.from({ length: nextCount - prev.length }, (_, i) => ({
          id: `p-${prev.length + i + 1}-${Date.now().toString(36).slice(-3)}`,
          name: '',
          amountText: '',
          isMe: false,
        }));
        return [...prev, ...added];
      }
      return prev.slice(0, nextCount);
    });
  };

  const handleSplitMethodChange = (nextMethod: SplitMethod) => {
    if (nextMethod === 'custom' && splitMethod === 'equal' && manualTotalAmount > 0) {
      const shares = distributeEqually(manualTotalAmount, participants.length);
      setParticipants((prev) =>
        prev.map((p, idx) => ({
          ...p,
          amountText: shares[idx] ? formatNumberInput(String(shares[idx])) : '',
        }))
      );
    }
    setSplitMethod(nextMethod);
    setErrorMsg('');
  };

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!accountId) {
      setErrorMsg('Pilih akun terlebih dahulu.');
      return;
    }
    if (effectiveTotalAmount <= 0) {
      setErrorMsg(
        type === 'expense' && expenseMode === 'collective' && splitMethod === 'itemized'
          ? 'Masukkan harga pesanan peserta terlebih dahulu.'
          : 'Masukkan nominal transaksi yang valid (lebih dari Rp 0).'
      );
      return;
    }
    if (type === 'transfer') {
      if (!toAccountId) {
        setErrorMsg('Pilih akun tujuan transfer.');
        return;
      }
      if (toAccountId === accountId) {
        setErrorMsg('Akun sumber dan akun tujuan tidak boleh sama.');
        return;
      }
    }

    let finalParticipants: CollectiveParticipant[] = [];
    let personalShare = type === 'expense' ? effectiveTotalAmount : 0;
    let finalNote = note.trim();

    if (type === 'expense' && expenseMode === 'collective') {
      if (splitMethod === 'custom' && customSum !== effectiveTotalAmount) {
        setErrorMsg(
          `Total pembagian (${formatRupiah(customSum)}) harus sama dengan Total Tagihan (${formatRupiah(effectiveTotalAmount)}).`
        );
        return;
      }

      const missingName = computedParticipants.find((p, idx) => idx > 0 && !p.name.trim());
      if (missingName) {
        setErrorMsg('Isi nama semua peserta patungan terlebih dahulu.');
        return;
      }

      if (splitMethod === 'itemized' && (itemizedCalc.effectiveDiscountPct > 0 || ppnPct > 0 || totalExtraFees > 0)) {
        const metaParts: string[] = [];
        if (discountKind === 'pay_pct' && discountValueText) {
          metaParts.push(`Bayar ${itemizedCalc.payPctDisplay}%`);
        } else if (itemizedCalc.effectiveDiscountPct > 0) {
          metaParts.push(`Disc ${itemizedCalc.effectiveDiscountPct}%`);
        }
        if (ppnPct > 0) metaParts.push(`PPN ${ppnPct}%`);
        if (shippingFee > 0) metaParts.push(`Ongkir ${formatRupiah(shippingFee)}`);
        if (adminFee > 0) metaParts.push(`Admin ${formatRupiah(adminFee)}`);
        const summaryTag = metaParts.join(', ');
        finalNote = finalNote ? `${finalNote} (${summaryTag})` : `Patungan (${summaryTag})`;
      }

      personalShare = myShare;
      finalParticipants = computedParticipants.map((p, idx) => ({
        id: p.id,
        name: idx === 0 ? 'Saya' : p.name.trim(),
        amount: p.numericAmount,
        isMe: idx === 0,
        isPaid: idx === 0,
        paidAt: idx === 0 ? date : '',
        receivedAccountId: idx === 0 ? accountId : '',
      }));
    }

    setSubmitting(true);
    try {
      await createTransaction({
        type,
        expenseMode: type === 'expense' ? expenseMode : 'single',
        amount: effectiveTotalAmount,
        personalShare,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : '',
        category: type === 'transfer' ? 'Transfer' : category,
        date,
        note: finalNote,
        splitMethod,
        participants: finalParticipants,
      });
      onClose();
    } catch {
      setErrorMsg('Gagal menyimpan transaksi. Periksa kembali data Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const selectedAccount = accounts.find((a) => a.id === accountId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 pt-3.5 pb-3 border-b border-slate-100 shrink-0">
          <div className="w-9 h-1 bg-slate-200 rounded-full mx-auto mb-2.5 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">Catat Transaksi</h2>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup form transaksi"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          {/* Transaction Type Segmented Control */}
          <div className="mt-2.5 grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { key: 'expense', label: 'Pengeluaran' },
                { key: 'income', label: 'Pemasukan' },
                { key: 'transfer', label: 'Transfer' },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleTypeChange(item.key)}
                className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  type === item.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        {accounts.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Anda belum memiliki rekening bank atau dompet tunai. Buat akun terlebih dahulu sebelum mencatat transaksi.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestAddAccount?.();
              }}
              className="min-h-[42px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              + Tambah Akun Sekarang
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3.5">
            {/* Expense Mode Toggle: Single vs Kolektif */}
            {type === 'expense' && (
              <div>
                <span className="block text-[11px] font-semibold text-slate-600 mb-1">Mode Pengeluaran</span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setExpenseMode('single')}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      expenseMode === 'single'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Single (Pribadi)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExpenseMode('collective');
                      setCategory('Patungan');
                    }}
                    className={`min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      expenseMode === 'collective'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Kolektif (Patungan)</span>
                  </button>
                </div>
              </div>
            )}

            {/* Amount Input (Hidden in itemized collective mode because Total is auto-computed from items + discount + fees) */}
            {!(type === 'expense' && expenseMode === 'collective' && splitMethod === 'itemized') && (
              <div>
                <label htmlFor="tx-amount" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {type === 'expense' && expenseMode === 'collective'
                    ? 'Total Tagihan (setelah diskon)'
                    : 'Nominal'}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-500">
                    Rp
                  </span>
                  <input
                    id="tx-amount"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={amountText}
                    onChange={(e) => setAmountText(formatNumberInput(e.target.value))}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-base font-mono font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            )}

            {/* Account Selector(s) */}
            {type === 'transfer' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="tx-from-acc" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Dari Akun
                  </label>
                  <select
                    id="tx-from-acc"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    required
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatAmount(acc.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tx-to-acc" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Ke Akun Tujuan
                  </label>
                  <select
                    id="tx-to-acc"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    required
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="">Pilih akun tujuan</option>
                    {accounts
                      .filter((a) => a.id !== accountId)
                      .map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({formatAmount(acc.balance)})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="tx-acc" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {type === 'income' ? 'Akun Tujuan' : 'Akun Pembayar'}
                  </label>
                  <select
                    id="tx-acc"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    required
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatAmount(acc.balance)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="tx-cat" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Kategori
                  </label>
                  <select
                    id="tx-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Collective Split-Bill Builder */}
            {type === 'expense' && expenseMode === 'collective' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
                {/* Split Method Selector: Itemized (Gambar 3) | Bagi Rata | Kustom */}
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleSplitMethodChange('itemized')}
                    className={`min-h-[34px] px-1.5 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      splitMethod === 'itemized'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Rinci &amp; PPN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSplitMethodChange('equal')}
                    className={`min-h-[34px] px-1.5 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      splitMethod === 'equal'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bagi Rata
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSplitMethodChange('custom')}
                    className={`min-h-[34px] px-1.5 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      splitMethod === 'custom'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Kustom
                  </button>
                </div>

                {/* Participant Count Stepper */}
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Jumlah Orang (termasuk Saya)</p>
                    <p className="text-[11px] text-slate-500">
                      {splitMethod === 'itemized'
                        ? 'Diskon/PPN per item, ongkir & admin dibagi rata'
                        : 'Maksimal 20 peserta'}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => handleParticipantCountDelta(-1)}
                      disabled={participants.length <= 2}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      aria-label="Kurangi peserta"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-mono font-bold tabular-nums text-slate-900">
                      {participants.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleParticipantCountDelta(1)}
                      disabled={participants.length >= SCHEMA_LIMITS.PARTICIPANTS_MAX}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      aria-label="Tambah peserta"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Discount %, Ongkir, Admin Inputs (Metode Gambar 3) */}
                {splitMethod === 'itemized' && (
                  <div className="rounded-xl bg-white border border-slate-200/90 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                        <Percent className="w-3 h-3 text-teal-700" />
                        <span>Diskon / Promo</span>
                      </span>
                      <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg text-[10px]">
                        {(
                          [
                            { key: 'discount_pct', label: 'Potongan %' },
                            { key: 'pay_pct', label: 'Bayar %' },
                            { key: 'voucher_rp', label: 'Voucher Rp' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setDiscountKind(opt.key);
                              setDiscountValueText('');
                            }}
                            className={`px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                              discountKind === opt.key
                                ? 'bg-white text-teal-800 shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="disc-val" className="block text-[10px] font-medium text-slate-500 mb-1">
                          {discountKind === 'discount_pct'
                            ? 'Potongan (%)'
                            : discountKind === 'pay_pct'
                              ? 'Persen Bayar (%)'
                              : 'Voucher (Rp)'}
                        </label>
                        <input
                          id="disc-val"
                          type="text"
                          inputMode="decimal"
                          placeholder={discountKind === 'pay_pct' ? '45' : '0'}
                          value={discountValueText}
                          onChange={(e) => {
                            if (discountKind === 'voucher_rp') {
                              setDiscountValueText(formatNumberInput(e.target.value));
                            } else {
                              setDiscountValueText(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5));
                            }
                          }}
                          className="w-full min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="ppn-pct" className="text-[10px] font-medium text-slate-500">
                            PPN / Pajak (%)
                          </label>
                          <div className="inline-flex items-center gap-0.5">
                            {(['10', '11', '12'] as const).map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setPpnPctText((cur) => (cur === preset ? '' : preset))}
                                className={`px-1 py-0.5 rounded text-[9px] font-mono font-semibold transition-colors cursor-pointer ${
                                  ppnPctText === preset
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                }`}
                              >
                                {preset}%
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          id="ppn-pct"
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          value={ppnPctText}
                          onChange={(e) => setPpnPctText(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5))}
                          className="w-full min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>

                      <div>
                        <label htmlFor="ship-fee" className="block text-[10px] font-medium text-slate-500 mb-1">
                          Ongkir (Rp)
                        </label>
                        <input
                          id="ship-fee"
                          type="text"
                          inputMode="numeric"
                          placeholder="9.000"
                          value={shippingFeeText}
                          onChange={(e) => setShippingFeeText(formatNumberInput(e.target.value))}
                          className="w-full min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>

                      <div>
                        <label htmlFor="admin-fee" className="block text-[10px] font-medium text-slate-500 mb-1">
                          Admin / Lainnya (Rp)
                        </label>
                        <input
                          id="admin-fee"
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={adminFeeText}
                          onChange={(e) => setAdminFeeText(formatNumberInput(e.target.value))}
                          className="w-full min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-slate-500 pt-0.5">
                      <span>
                        Bayar: <strong className="font-mono text-slate-700">{itemizedCalc.payPctDisplay}%</strong>
                        {ppnPct > 0 && (
                          <>
                            {' · '}PPN: <strong className="font-mono text-sky-700">{ppnPct}%</strong>
                          </>
                        )}
                      </span>
                      <span>
                        Ongkir+Admin/org:{' '}
                        <strong className="font-mono text-teal-700">
                          +{formatRupiah(itemizedCalc.extraPerPerson)}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Participant Rows */}
                <div className="space-y-2">
                  {splitMethod === 'itemized' && (
                    <div className="grid grid-cols-12 gap-1.5 px-1 text-[10px] font-semibold text-slate-500">
                      <span className="col-span-4">Peserta</span>
                      <span className="col-span-4 text-right">Harga Awal</span>
                      <span className="col-span-4 text-right">Total Bayar</span>
                    </div>
                  )}

                  {computedParticipants.map((p, idx) => (
                    <div key={p.id} className="space-y-1">
                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <div className={splitMethod === 'itemized' ? 'col-span-4' : 'col-span-6'}>
                          {idx === 0 ? (
                            <div className="min-h-[36px] px-2.5 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-between text-xs font-semibold text-teal-900">
                              <span>Saya</span>
                            </div>
                          ) : (
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.PARTICIPANT_NAME_MAX}
                              placeholder={`Teman ${idx}`}
                              value={p.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setParticipants((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                                );
                              }}
                              required
                              className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                            />
                          )}
                        </div>

                        {splitMethod === 'itemized' ? (
                          <>
                            <div className="col-span-4">
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="18.000"
                                value={p.amountText}
                                onChange={(e) => {
                                  const val = formatNumberInput(e.target.value);
                                  setParticipants((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, amountText: val } : item))
                                  );
                                }}
                                className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                              />
                            </div>
                            <div className="col-span-4 text-right pr-1">
                              <p className="font-mono text-xs font-bold tabular-nums text-slate-900">
                                {formatRupiah(p.numericAmount)}
                              </p>
                              {(p.rawPrice > 0 || p.ppnAmount > 0 || p.extraShare > 0) && (
                                <p className="font-mono text-[10px] tabular-nums text-slate-400">
                                  {formatNumberInput(String(p.afterDiscount))}
                                  {p.ppnAmount > 0 && ` + ${formatNumberInput(String(p.ppnAmount))}`}
                                  {p.extraShare > 0 && ` + ${formatNumberInput(String(p.extraShare))}`}
                                </p>
                              )}
                            </div>
                          </>
                        ) : splitMethod === 'equal' ? (
                          <div className="col-span-6">
                            <div className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-end font-mono text-xs font-semibold tabular-nums text-slate-800">
                              {formatRupiah(p.numericAmount)}
                            </div>
                          </div>
                        ) : (
                          <div className="col-span-6 relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              placeholder="0"
                              value={p.amountText}
                              onChange={(e) => {
                                const val = formatNumberInput(e.target.value);
                                setParticipants((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, amountText: val } : item))
                                );
                              }}
                              className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white pl-7 pr-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Accounting Summary */}
                <div className="pt-2.5 border-t border-slate-200/80 space-y-1 text-xs">
                  {splitMethod === 'itemized' && (
                    <>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Subtotal (setelah diskon)</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {formatRupiah(itemizedCalc.totalAfterDiscount)}
                        </span>
                      </div>
                      {itemizedCalc.ppnPct > 0 && (
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>PPN ({itemizedCalc.ppnPct}%)</span>
                          <span className="font-mono tabular-nums text-sky-700">
                            +{formatRupiah(itemizedCalc.totalPpn)}
                          </span>
                        </div>
                      )}
                      {totalExtraFees > 0 && (
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>Ongkir + Admin</span>
                          <span className="font-mono tabular-nums text-slate-700">
                            +{formatRupiah(totalExtraFees)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between font-semibold pt-1 border-t border-slate-200/60">
                        <span className="inline-flex items-center gap-1 text-slate-800">
                          <Calculator className="w-3.5 h-3.5 text-teal-700" />
                          <span>Total Tagihan Akhir</span>
                        </span>
                        <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                          {formatRupiah(effectiveTotalAmount)}
                        </span>
                      </div>
                    </>
                  )}
                  {splitMethod === 'custom' && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Total Kustom</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          customSum === effectiveTotalAmount ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {formatRupiah(customSum)} / {formatRupiah(effectiveTotalAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Porsi Pribadi (Saya)</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {formatRupiah(myShare)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Piutang Patungan (Teman)</span>
                    <span className="font-mono font-semibold tabular-nums text-amber-700">
                      {formatRupiah(friendsReceivable)}
                    </span>
                  </div>
                  {selectedAccount && effectiveTotalAmount > 0 && (
                    <p className="text-[11px] text-slate-500 pt-0.5">
                      Saldo {selectedAccount.name} berkurang {formatRupiah(effectiveTotalAmount)}.
                    </p>
                  )}
                </div>
              </div>
            )}

            {type === 'transfer' && (
              <div className="rounded-xl bg-blue-50/70 border border-blue-200/80 px-3 py-2 flex items-center gap-2 text-[11px] text-blue-900">
                <ArrowRightLeft className="w-4 h-4 shrink-0 text-blue-700" />
                <span>Saldo dipindahkan antar akun tanpa dicatat sebagai pemasukan/pengeluaran baru.</span>
              </div>
            )}

            {/* Date & Note */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="tx-date" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tanggal
                </label>
                <input
                  id="tx-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label htmlFor="tx-note" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  id="tx-note"
                  type="text"
                  maxLength={SCHEMA_LIMITS.NOTE_MAX}
                  placeholder={
                    type === 'transfer'
                      ? 'Tarik tunai ATM'
                      : expenseMode === 'collective'
                        ? 'Order GoFood siang'
                        : 'Kopi & makan siang'
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {errorMsg}
              </p>
            )}

            {/* Footer Actions */}
            <div className="flex items-center gap-2.5 pt-1 pb-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[42px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-[42px] rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 transition-all cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Transaksi'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
