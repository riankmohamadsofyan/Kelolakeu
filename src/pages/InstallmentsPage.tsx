import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import {
  INSTALLMENT_CATEGORY_LABELS,
  SCHEMA_LIMITS,
  type Installment,
  type InstallmentCategory,
} from '../types/finance';
import { formatNumberInput, parseRupiahInput } from '../utils/format';

interface InstallmentsPageProps {
  onPayInstallment: (installment: Installment) => void;
}

export const InstallmentsPage: React.FC<InstallmentsPageProps> = ({ onPayInstallment }) => {
  const { installments, createInstallment, deleteInstallment } = useFinance();
  const { formatAmount } = usePrivacy();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InstallmentCategory>('kendaraan');
  const [totalAmountText, setTotalAmountText] = useState('');
  const [remainingAmountText, setRemainingAmountText] = useState('');
  const [monthlyPaymentText, setMonthlyPaymentText] = useState('');
  const [totalTenor, setTotalTenor] = useState('12');
  const [paidTenor, setPaidTenor] = useState('0');
  const [dueDay, setDueDay] = useState('25');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const active = installments.filter((i) => i.status === 'active');
    return {
      totalRemaining: active.reduce((sum, i) => sum + i.remainingAmount, 0),
      totalMonthly: active.reduce((sum, i) => sum + i.monthlyPayment, 0),
      activeCount: active.length,
      paidOffCount: installments.length - active.length,
    };
  }, [installments]);

  const openModal = () => {
    setName('');
    setCategory('kendaraan');
    setTotalAmountText('');
    setRemainingAmountText('');
    setMonthlyPaymentText('');
    setTotalTenor('12');
    setPaidTenor('0');
    setDueDay('25');
    setNote('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalAmount = parseRupiahInput(totalAmountText);
    const remainingAmount = remainingAmountText
      ? Math.min(totalAmount, parseRupiahInput(remainingAmountText))
      : totalAmount;
    const monthlyPayment = parseRupiahInput(monthlyPaymentText);
    const parsedTotalTenor = Math.max(1, Number.parseInt(totalTenor, 10) || 1);
    const parsedPaidTenor = Math.min(parsedTotalTenor, Math.max(0, Number.parseInt(paidTenor, 10) || 0));
    const parsedDueDay = Math.min(31, Math.max(1, Number.parseInt(dueDay, 10) || 1));

    if (!name.trim() || totalAmount <= 0) return;

    setSubmitting(true);
    try {
      await createInstallment({
        name: name.trim(),
        category,
        totalAmount,
        remainingAmount,
        monthlyPayment,
        totalTenor: parsedTotalTenor,
        paidTenor: parsedPaidTenor,
        dueDay: parsedDueDay,
        note,
      });
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <section className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Cicilan &amp; Utang</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            KPR, kendaraan, pinjaman &amp; utang pribadi
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-xs font-semibold hover:opacity-95 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah</span>
        </button>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
        <div className="batik-card rounded-2xl border p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-slate-500">Total Sisa Utang</p>
          <p className="mt-1 font-mono text-sm sm:text-xl font-bold tabular-nums text-red-600 truncate">
            {formatAmount(summary.totalRemaining)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-400">Mengurangi Net Worth</p>
        </div>

        <div className="batik-card rounded-2xl border p-3.5 sm:p-4">
          <p className="text-[11px] font-medium text-slate-500">Cicilan / Bulan</p>
          <p className="mt-1 font-mono text-sm sm:text-xl font-bold tabular-nums text-slate-900 truncate">
            {formatAmount(summary.totalMonthly)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-400">Estimasi rutin bulanan</p>
        </div>

        <div className="batik-card col-span-2 md:col-span-1 rounded-2xl border p-3.5 sm:p-4 flex md:block items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Status Kewajiban</p>
            <p className="mt-0.5 font-mono text-sm sm:text-xl font-bold tabular-nums text-teal-700">
              {summary.activeCount} Aktif
            </p>
          </div>
          <p className="text-[11px] text-slate-500 md:mt-0.5">{summary.paidOffCount} sudah lunas</p>
        </div>
      </section>

      {/* Installments Grid */}
      {installments.length === 0 ? (
        <section className="batik-card rounded-2xl border p-10 text-center space-y-3">
          <CalendarClock className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-base font-semibold text-slate-800">Belum ada catatan cicilan atau utang</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Catat KPR, cicilan kendaraan, pinjaman, atau utang pribadi untuk memantau sisa pokok dan tanggal jatuh tempo setiap bulan.
          </p>
          <button
            type="button"
            onClick={openModal}
            className="min-h-[44px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
          >
            + Tambah Cicilan Pertama
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {installments.map((inst) => {
            const paidAmount = Math.max(0, inst.totalAmount - inst.remainingAmount);
            const pct = Math.min(100, Math.round((paidAmount / Math.max(1, inst.totalAmount)) * 100));
            const isPaidOff = inst.status === 'paid_off' || inst.remainingAmount <= 0;

            return (
              <article
                key={inst.id}
                className="batik-card rounded-2xl border p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 truncate">{inst.name}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {INSTALLMENT_CATEGORY_LABELS[inst.category]} · Jatuh tempo tgl {inst.dueDay} ·{' '}
                        <span className={isPaidOff ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                          {isPaidOff ? 'Lunas' : 'Aktif'}
                        </span>
                      </p>
                    </div>

                    {deletingId === inst.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteInstallment(inst.id);
                          setDeletingId(null);
                        }}
                        className="px-2.5 h-8 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer shrink-0"
                      >
                        Hapus?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeletingId(inst.id)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                        aria-label={`Hapus ${inst.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium">
                        Bulan ke-{inst.paidTenor} dari {inst.totalTenor}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-teal-700">{pct}% terbayar</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${isPaidOff ? 'bg-emerald-600' : 'bg-teal-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <p className="text-[11px] text-slate-500">Sisa Pokok</p>
                      <p className="font-mono text-base font-bold tabular-nums text-slate-900">
                        {formatAmount(inst.remainingAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Cicilan / Bulan</p>
                      <p className="font-mono text-base font-semibold tabular-nums text-slate-700">
                        {formatAmount(inst.monthlyPayment)}
                      </p>
                    </div>
                  </div>

                  {inst.note && <p className="text-xs text-slate-500">{inst.note}</p>}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Total kontrak:{' '}
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatAmount(inst.totalAmount)}
                    </span>
                  </span>

                  {isPaidOff ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Sudah Lunas</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPayInstallment(inst)}
                      className="min-h-[40px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Bayar Cicilan
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Add Installment Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Tambah Cicilan / Utang</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Tutup form cicilan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inst-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nama Cicilan / Utang
                  </label>
                  <input
                    id="inst-name"
                    type="text"
                    maxLength={SCHEMA_LIMITS.INSTALLMENT_NAME_MAX}
                    placeholder="Misal: KPR Rumah, Cicilan Motor"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label htmlFor="inst-cat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Jenis Cicilan
                  </label>
                  <select
                    id="inst-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as InstallmentCategory)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {Object.entries(INSTALLMENT_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inst-total" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Total Pinjaman / Kontrak
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                      Rp
                    </span>
                    <input
                      id="inst-total"
                      type="text"
                      inputMode="numeric"
                      placeholder="36.000.000"
                      value={totalAmountText}
                      onChange={(e) => {
                        const formatted = formatNumberInput(e.target.value);
                        setTotalAmountText(formatted);
                        if (!remainingAmountText) setRemainingAmountText(formatted);
                      }}
                      required
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-9 pr-3 font-mono text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="inst-rem" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sisa Utang Saat Ini
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                      Rp
                    </span>
                    <input
                      id="inst-rem"
                      type="text"
                      inputMode="numeric"
                      placeholder="15.000.000"
                      value={remainingAmountText}
                      onChange={(e) => setRemainingAmountText(formatNumberInput(e.target.value))}
                      required
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-9 pr-3 font-mono text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inst-monthly" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Estimasi Cicilan / Bulan
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                      Rp
                    </span>
                    <input
                      id="inst-monthly"
                      type="text"
                      inputMode="numeric"
                      placeholder="1.500.000"
                      value={monthlyPaymentText}
                      onChange={(e) => setMonthlyPaymentText(formatNumberInput(e.target.value))}
                      required
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-9 pr-3 font-mono text-sm font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="inst-due" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tanggal Jatuh Tempo (1–31)
                  </label>
                  <input
                    id="inst-due"
                    type="number"
                    min={1}
                    max={31}
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inst-tenor" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Total Tenor (Bulan)
                  </label>
                  <input
                    id="inst-tenor"
                    type="number"
                    min={1}
                    max={600}
                    value={totalTenor}
                    onChange={(e) => setTotalTenor(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label htmlFor="inst-paid" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sudah Dibayar (Bulan)
                  </label>
                  <input
                    id="inst-paid"
                    type="number"
                    min={0}
                    max={600}
                    value={paidTenor}
                    onChange={(e) => setPaidTenor(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="inst-note" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan (Opsional)
                </label>
                <input
                  id="inst-note"
                  type="text"
                  maxLength={SCHEMA_LIMITS.NOTE_MAX}
                  placeholder="Misal: Autodebit BCA setiap tanggal 25"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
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
                  {submitting ? 'Menyimpan...' : 'Simpan Cicilan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
