import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { usePrivacy } from '../context/PrivacyContext';
import { formatDateID, formatMonthYearID, formatRupiah, getCurrentMonthPrefix, getTodayISO } from '../utils/format';

type PeriodMode = 'month' | 'range' | 'year';

const CATEGORY_COLORS = [
  '#0F766E',
  '#1D4ED8',
  '#D97706',
  '#DC2626',
  '#4338CA',
  '#047857',
  '#475569',
  '#B45309',
];

function getMonthRange(ym: string): { start: string; end: string } {
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${ym}-01`,
    end: `${ym}-${String(lastDay).padStart(2, '0')}`,
  };
}

export const ReportsPage: React.FC = () => {
  const { accounts, transactions } = useFinance();
  const { hideBalance, formatAmount } = usePrivacy();

  const currentYear = getTodayISO().slice(0, 4);
  const currentMonth = getCurrentMonthPrefix();

  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [rangeStart, setRangeStart] = useState(`${currentMonth}-01`);
  const [rangeEnd, setRangeEnd] = useState(getTodayISO());

  const [tableSearch, setTableSearch] = useState('');
  const [tableCategory, setTableCategory] = useState('all');
  const [tableType, setTableType] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');

  const { startDate, endDate, periodLabel } = useMemo(() => {
    if (periodMode === 'month') {
      const { start, end } = getMonthRange(selectedMonth);
      return { startDate: start, endDate: end, periodLabel: formatMonthYearID(selectedMonth) };
    }
    if (periodMode === 'year') {
      return {
        startDate: `${selectedYear}-01-01`,
        endDate: `${selectedYear}-12-31`,
        periodLabel: `Tahun ${selectedYear}`,
      };
    }
    const safeStart = rangeStart <= rangeEnd ? rangeStart : rangeEnd;
    const safeEnd = rangeStart <= rangeEnd ? rangeEnd : rangeStart;
    return {
      startDate: safeStart,
      endDate: safeEnd,
      periodLabel: `${formatDateID(safeStart)} – ${formatDateID(safeEnd)}`,
    };
  }, [periodMode, selectedMonth, selectedYear, rangeStart, rangeEnd]);

  const accountMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) map.set(acc.id, acc.name);
    return map;
  }, [accounts]);

  // Exact cashflow reconstruction with zero double-counting
  const report = useMemo(() => {
    const currentTotalCash = accounts.reduce((sum, a) => sum + a.balance, 0);

    // Collect every actual account-balance-affecting cash event with its date
    const cashEvents: { date: string; delta: number; isPatunganFlow: boolean }[] = [];
    for (const tx of transactions) {
      if (tx.type === 'income') {
        cashEvents.push({ date: tx.date, delta: tx.amount, isPatunganFlow: false });
      } else if (tx.type === 'expense') {
        if (tx.expenseMode === 'collective') {
          // Personal portion is expense; friend talangan is receivable outflow
          cashEvents.push({ date: tx.date, delta: -tx.personalShare, isPatunganFlow: false });
          const talangan = tx.amount - tx.personalShare;
          if (talangan > 0) {
            cashEvents.push({ date: tx.date, delta: -talangan, isPatunganFlow: true });
          }
          for (const p of tx.participants) {
            if (!p.isMe && p.isPaid) {
              cashEvents.push({
                date: p.paidAt || tx.date,
                delta: p.amount,
                isPatunganFlow: true,
              });
            }
          }
        } else {
          cashEvents.push({ date: tx.date, delta: -tx.amount, isPatunganFlow: false });
        }
      }
      // Transfer moves between accounts -> net cash delta across all accounts is 0
    }

    let deltaAfterEnd = 0;
    let deltaInsidePeriod = 0;
    let patunganDeltaInsidePeriod = 0;

    for (const ev of cashEvents) {
      if (ev.date > endDate) {
        deltaAfterEnd += ev.delta;
      } else if (ev.date >= startDate && ev.date <= endDate) {
        deltaInsidePeriod += ev.delta;
        if (ev.isPatunganFlow) {
          patunganDeltaInsidePeriod += ev.delta;
        }
      }
    }

    const endingBalance = currentTotalCash - deltaAfterEnd;
    const openingBalance = endingBalance - deltaInsidePeriod;

    const periodTransactions = transactions.filter((tx) => tx.date >= startDate && tx.date <= endDate);

    let totalIncome = 0;
    let totalExpense = 0;
    const categoryTotals = new Map<string, number>();
    const seriesMap = new Map<string, { label: string; Pemasukan: number; Pengeluaran: number }>();

    for (const tx of periodTransactions) {
      const bucketKey = periodMode === 'year' ? tx.date.slice(0, 7) : tx.date;
      const bucketLabel =
        periodMode === 'year'
          ? ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][
              Number(tx.date.slice(5, 7)) - 1
            ] || tx.date.slice(5, 7)
          : `${tx.date.slice(8, 10)}/${tx.date.slice(5, 7)}`;

      if (!seriesMap.has(bucketKey)) {
        seriesMap.set(bucketKey, { label: bucketLabel, Pemasukan: 0, Pengeluaran: 0 });
      }
      const bucket = seriesMap.get(bucketKey)!;

      if (tx.type === 'income') {
        totalIncome += tx.amount;
        bucket.Pemasukan += tx.amount;
      } else if (tx.type === 'expense') {
        const personal = tx.expenseMode === 'collective' ? tx.personalShare : tx.amount;
        totalExpense += personal;
        bucket.Pengeluaran += personal;
        categoryTotals.set(tx.category, (categoryTotals.get(tx.category) ?? 0) + personal);
      }
    }

    const categoryBreakdown = Array.from(categoryTotals.entries())
      .map(([name, value], idx) => ({
        name,
        value,
        percent: totalExpense > 0 ? Math.round((value / totalExpense) * 100) : 0,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value);

    const cashflowSeries = Array.from(seriesMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);

    return {
      openingBalance,
      totalIncome,
      totalExpense,
      netDiff: totalIncome - totalExpense,
      endingBalance,
      patunganDeltaInsidePeriod,
      periodTransactions,
      categoryBreakdown,
      cashflowSeries,
    };
  }, [accounts, transactions, startDate, endDate, periodMode]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const tx of report.periodTransactions) set.add(tx.category);
    return Array.from(set).sort();
  }, [report.periodTransactions]);

  const tableRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return report.periodTransactions.filter((tx) => {
      if (tableType !== 'all' && tx.type !== tableType) return false;
      if (tableCategory !== 'all' && tx.category !== tableCategory) return false;
      if (q) {
        const hay = [
          tx.note,
          tx.category,
          accountMap.get(tx.accountId) || '',
          accountMap.get(tx.toAccountId) || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report.periodTransactions, tableType, tableCategory, tableSearch, accountMap]);

  const handleExportCSV = () => {
    const headers = ['Tanggal', 'Tipe', 'Mode', 'Kategori', 'Akun', 'Catatan', 'Nominal Kas', 'Beban Pribadi'];
    const lines = tableRows.map((tx) => {
      const accLabel =
        tx.type === 'transfer'
          ? `${accountMap.get(tx.accountId) || ''} -> ${accountMap.get(tx.toAccountId) || ''}`
          : accountMap.get(tx.accountId) || '';
      const cols = [
        tx.date,
        tx.type === 'income' ? 'Pemasukan' : tx.type === 'transfer' ? 'Transfer' : 'Pengeluaran',
        tx.type === 'expense' ? (tx.expenseMode === 'collective' ? 'Kolektif' : 'Single') : '-',
        tx.category,
        accLabel,
        tx.note.replace(/"/g, '""'),
        String(tx.amount),
        String(tx.type === 'expense' ? (tx.expenseMode === 'collective' ? tx.personalShare : tx.amount) : 0),
      ];
      return cols.map((c) => `"${c}"`).join(',');
    });
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-kelolakeu-${startDate}-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const yearOptions = useMemo(() => {
    const base = Number(currentYear);
    return [String(base), String(base - 1), String(base - 2)];
  }, [currentYear]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header & Period Controls */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Laporan Keuangan</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Periode <strong className="text-slate-700">{periodLabel}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
            {(
              [
                { key: 'month', label: 'Bulan Ini' },
                { key: 'range', label: 'Rentang' },
                { key: 'year', label: 'Tahun' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriodMode(opt.key)}
                className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  periodMode === opt.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {periodMode === 'month' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Pilih bulan laporan"
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          )}

          {periodMode === 'year' && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Pilih tahun laporan"
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
          )}

          {periodMode === 'range' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                aria-label="Tanggal mulai"
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <span className="text-[11px] text-slate-400">s/d</span>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                aria-label="Tanggal akhir"
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          )}
        </div>
      </section>

      {/* 5-Metric Cashflow Summary Strip */}
      <section className="batik-card rounded-2xl border p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">Saldo Awal</p>
            <p className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-slate-900 truncate">
              {formatAmount(report.openingBalance)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">Total Pemasukan</p>
            <p className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-emerald-700 truncate">
              {formatAmount(report.totalIncome, { showSign: true })}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">Total Pengeluaran</p>
            <p className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-red-600 truncate">
              {formatAmount(report.totalExpense)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">Selisih Bersih</p>
            <p
              className={`mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums truncate ${
                report.netDiff >= 0 ? 'text-teal-700' : 'text-red-600'
              }`}
            >
              {formatAmount(report.netDiff, { showSign: true })}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 min-w-0">
            <p className="text-[11px] text-slate-500">Saldo Akhir</p>
            <p className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-slate-900 truncate">
              {formatAmount(report.endingBalance)}
            </p>
          </div>
        </div>

        {report.patunganDeltaInsidePeriod !== 0 && (
          <p className="pt-2.5 border-t border-slate-100 text-xs text-slate-500">
            Catatan rekonsiliasi: terdapat arus kas talangan/pelunasan patungan sebesar{' '}
            <strong className="font-mono tabular-nums text-slate-700">
              {formatAmount(report.patunganDeltaInsidePeriod, { showSign: true })}
            </strong>{' '}
            pada periode ini yang memengaruhi Saldo Akhir tanpa dihitung ganda sebagai beban/pemasukan pribadi.
          </p>
        )}
      </section>

      {/* Charts Row: Expense by Category + Cashflow Bar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pengeluaran per Kategori */}
        <div className="batik-card lg:col-span-5 rounded-2xl border p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Pengeluaran per Kategori</h2>
            <span className="text-xs text-slate-500">Porsi pribadi</span>
          </div>

          {report.categoryBreakdown.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Belum ada pengeluaran pada periode ini.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={report.categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={54}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {report.categoryBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) =>
                        hideBalance ? 'Rp ***' : formatRupiah(Number(val) || 0)
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-slate-100">
                {report.categoryBreakdown.map((item) => (
                  <div key={item.name} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-slate-700 truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                      <span className="text-slate-400">{item.percent}%</span>
                      <span className="font-semibold text-slate-900">{formatAmount(item.value)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Grafik Arus Kas */}
        <div className="batik-card lg:col-span-7 rounded-2xl border p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Grafik Arus Kas</h2>
            <span className="text-xs text-slate-500">Pemasukan vs Pengeluaran</span>
          </div>

          {report.cashflowSeries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Belum ada data arus kas untuk periode ini.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.cashflowSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) =>
                      hideBalance ? '***' : v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}jt` : `${Math.round(v / 1000)}rb`
                    }
                  />
                  <Tooltip
                    formatter={(val: unknown) =>
                      hideBalance ? 'Rp ***' : formatRupiah(Number(val) || 0)
                    }
                  />
                  <Bar dataKey="Pemasukan" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Pengeluaran" fill="#DC2626" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Filterable Transaction History Table */}
      <section className="batik-card rounded-2xl border overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Rincian Riwayat Transaksi</h2>
            <p className="text-xs text-slate-500 mt-0.5">{tableRows.length} transaksi sesuai filter</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari catatan..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-200 pl-8 pr-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <select
              value={tableType}
              onChange={(e) => setTableType(e.target.value as typeof tableType)}
              aria-label="Filter tipe transaksi"
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="all">Semua Tipe</option>
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
              <option value="transfer">Transfer</option>
            </select>

            <select
              value={tableCategory}
              onChange={(e) => setTableCategory(e.target.value)}
              aria-label="Filter kategori"
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="all">Semua Kategori</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={tableRows.length === 0}
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-5">Tanggal</th>
                <th className="py-3 px-4">Keterangan &amp; Kategori</th>
                <th className="py-3 px-4">Akun</th>
                <th className="py-3 px-4 text-right">Nominal Kas</th>
                <th className="py-3 px-5 text-right">Beban Pribadi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Tidak ada transaksi pada periode atau filter yang dipilih.
                  </td>
                </tr>
              ) : (
                tableRows.map((tx) => {
                  const accText =
                    tx.type === 'transfer'
                      ? `${accountMap.get(tx.accountId) || 'Akun'} → ${accountMap.get(tx.toAccountId) || 'Akun'}`
                      : accountMap.get(tx.accountId) || 'Akun';
                  const personalExpense =
                    tx.type === 'expense'
                      ? tx.expenseMode === 'collective'
                        ? tx.personalShare
                        : tx.amount
                      : 0;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateID(tx.date)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{tx.note || tx.category}</p>
                        <p className="text-[11px] text-slate-500">
                          {tx.category} ·{' '}
                          {tx.type === 'income'
                            ? 'Pemasukan'
                            : tx.type === 'transfer'
                              ? 'Transfer'
                              : tx.expenseMode === 'collective'
                                ? `Patungan (${tx.collectiveStatus === 'settled' ? 'Lunas' : 'Belum Lunas'})`
                                : 'Pengeluaran'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{accText}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-emerald-700'
                            : tx.type === 'transfer'
                              ? 'text-blue-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {tx.type === 'income'
                          ? formatAmount(tx.amount, { showSign: true })
                          : tx.type === 'transfer'
                            ? formatAmount(tx.amount)
                            : formatAmount(-tx.amount)}
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {tx.type === 'expense' ? formatAmount(personalExpense) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
