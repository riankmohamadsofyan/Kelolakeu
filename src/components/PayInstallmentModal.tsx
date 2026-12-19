import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import type { Installment } from '../types/finance';
import { formatNumberInput, getTodayISO, parseRupiahInput } from '../utils/format';

interface PayInstallmentModalProps {
  installment: Installment | null;
  onClose: () => void;
}

export const PayInstallmentModal: React.FC<PayInstallmentModalProps> = ({ installment, onClose }) => {
  const { accounts, payInstallment } = useFinance();
  const { formatAmount } = usePrivacy();

  const [accountId, setAccountId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!installment) return;
    const defaultPay = Math.min(installment.remainingAmount, installment.monthlyPayment || installment.remainingAmount);
    setAmountText(formatNumberInput(String(Math.round(defaultPay))));
    setAccountId(accounts[0]?.id ?? '');
    setDate(getTodayISO());
    setNote(
      `Cicilan ke-${Math.min(installment.totalTenor, installment.paidTenor + 1)}/${installment.totalTenor}: ${installment.name}`
    );
  }, [installment, accounts]);

  if (!installment) return null;

  const numericPay = parseRupiahInput(amountText);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId || numericPay <= 0) return;
    setSubmitting(true);
    try {
      await payInstallment({
        installment,
        accountId,
        amount: numericPay,
        date,
        note,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Bayar Cicilan</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {installment.name} · Sisa {formatAmount(installment.remainingAmount)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup modal bayar cicilan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {accounts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">
            Tambahkan akun bank atau dompet terlebih dahulu sebelum membayar cicilan.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="pay-inst-acc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Potong dari Akun
              </label>
              <select
                id="pay-inst-acc"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatAmount(acc.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="pay-inst-amt" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nominal Bayar
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-500">
                    Rp
                  </span>
                  <input
                    id="pay-inst-amt"
                    type="text"
                    inputMode="numeric"
                    value={amountText}
                    onChange={(e) => setAmountText(formatNumberInput(e.target.value))}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-9 pr-3 font-mono text-sm font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pay-inst-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tanggal Bayar
                </label>
                <input
                  id="pay-inst-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pay-inst-note" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan Transaksi
              </label>
              <input
                id="pay-inst-note"
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Pembayaran otomatis memotong saldo akun terpilih, mengurangi sisa pokok cicilan, menambah progres tenor, dan mencatat transaksi pengeluaran kategori Cicilan.
            </p>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || numericPay <= 0}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Memproses...' : 'Konfirmasi Bayar'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
