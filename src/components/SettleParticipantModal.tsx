import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import type { CollectiveParticipant, Transaction } from '../types/finance';
import { formatDateID, getTodayISO } from '../utils/format';

interface SettleParticipantModalProps {
  transaction: Transaction | null;
  participant: CollectiveParticipant | null;
  onClose: () => void;
}

export const SettleParticipantModal: React.FC<SettleParticipantModalProps> = ({
  transaction,
  participant,
  onClose,
}) => {
  const { accounts, settleCollectiveParticipant } = useFinance();
  const { formatAmount } = usePrivacy();

  const [receivedAccountId, setReceivedAccountId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (transaction && accounts.length > 0) {
      const payerExists = accounts.some((a) => a.id === transaction.accountId);
      setReceivedAccountId(payerExists ? transaction.accountId : accounts[0].id);
      setDate(getTodayISO());
    }
  }, [transaction, accounts]);

  if (!transaction || !participant) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivedAccountId) return;
    setSubmitting(true);
    try {
      await settleCollectiveParticipant({
        transaction,
        participantId: participant.id,
        receivedAccountId,
        date,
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
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Konfirmasi Pelunasan Patungan</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {transaction.note || transaction.category} · {formatDateID(transaction.date)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Tutup modal pelunasan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-emerald-800">Dana ganti diterima dari</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">{participant.name}</p>
          </div>
          <p className="text-lg font-mono font-bold tabular-nums text-emerald-700">
            {formatAmount(participant.amount)}
          </p>
        </div>

        <form onSubmit={handleConfirm} className="mt-4 space-y-4">
          <div>
            <label htmlFor="settle-account" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Masuk ke Akun / Dompet Penerima
            </label>
            <select
              id="settle-account"
              value={receivedAccountId}
              onChange={(e) => setReceivedAccountId(e.target.value)}
              required
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({formatAmount(acc.balance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="settle-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tanggal Pelunasan
            </label>
            <input
              id="settle-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Saldo akun penerima akan bertambah sebesar {formatAmount(participant.amount)} tanpa dicatat sebagai pemasukan ganda.
          </p>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || !receivedAccountId}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-50 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan...' : 'Tandai Lunas'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
