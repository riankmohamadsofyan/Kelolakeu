import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  Camera,
  Fingerprint,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MailCheck,
  Plus,
  ReceiptText,
  Save,
  ShieldCheck,
  Trash2,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import type { NavTab } from '../types/finance';
import { isPlatformBiometricAvailable } from '../utils/biometric';
import { compressAvatarFile } from '../utils/image';
import { HideSaldoButton } from './HideSaldoButton';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddTransaction: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'accounts', label: 'Akun', icon: Wallet },
  { id: 'transactions', label: 'Transaksi', icon: ReceiptText },
  { id: 'installments', label: 'Cicilan', icon: CalendarClock },
  { id: 'reports', label: 'Laporan', icon: BarChart3 },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  onOpenAddTransaction,
  children,
}) => {
  const {
    user,
    profileDisplayName,
    profilePhotoUrl,
    isEmailVerified,
    biometricEnabled,
    enableBiometric,
    disableBiometric,
    lockWithBiometric,
    accounts,
    transactions,
    installments,
    toast,
    dismissToast,
    showToast,
    updateUserProfile,
    sendPasswordReset,
    resendVerificationEmail,
    signOutUser,
    clearAllData,
  } = useFinance();

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhoto, setEditPhoto] = useState<string | null>(null); // null = unchanged
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [bioAvailable, setBioAvailable] = useState<boolean | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioErr, setBioErr] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (showAccountModal) {
      setEditName(profileDisplayName);
      setEditPhoto(null);
      setProfileErr('');
      setBioErr('');
      void isPlatformBiometricAvailable().then(setBioAvailable).catch(() => setBioAvailable(false));
    }
  }, [showAccountModal, profileDisplayName]);

  const unpaidPatunganCount = transactions.filter(
    (t) => t.type === 'expense' && t.expenseMode === 'collective' && t.collectiveStatus === 'unpaid'
  ).length;

  const hasAnyData = accounts.length > 0 || transactions.length > 0 || installments.length > 0;
  const displayName = profileDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Pengguna';
  const previewPhoto = editPhoto !== null ? editPhoto : profilePhotoUrl;

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileErr('');
    try {
      const compressed = await compressAvatarFile(file);
      setEditPhoto(compressed);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editName.trim();
    if (!clean) {
      setProfileErr('Nama tidak boleh kosong.');
      return;
    }
    setProfileErr('');
    setSavingProfile(true);
    try {
      await updateUserProfile({
        displayName: clean,
        ...(editPhoto !== null ? { photoDataUrl: editPhoto } : {}),
      });
      setEditPhoto(null);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendReset = async () => {
    if (!user?.email) return;
    setBusyAction(true);
    try {
      await sendPasswordReset(user.email);
      showToast(`Tautan ganti kata sandi dikirim ke ${user.email}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim email reset.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleClear = async () => {
    setBusyAction(true);
    try {
      await clearAllData();
      setConfirmClear(false);
      setShowAccountModal(false);
    } finally {
      setBusyAction(false);
    }
  };

  const handleResendVerify = async () => {
    setBusyAction(true);
    try {
      await resendVerificationEmail();
      showToast('Email verifikasi telah dikirim. Cek kotak masuk atau folder Spam.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim email verifikasi.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleBiometric = async () => {
    setBioErr('');
    if (biometricEnabled) {
      disableBiometric();
      return;
    }
    setBioBusy(true);
    try {
      await enableBiometric();
    } catch (err) {
      setBioErr(err instanceof Error ? err.message : 'Gagal mengaktifkan sidik jari.');
    } finally {
      setBioBusy(false);
    }
  };

  const handleLockNow = () => {
    setShowAccountModal(false);
    lockWithBiometric();
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 batik-sidebar border-r border-blue-100/90 shadow-[4px_0_24px_rgba(11,59,105,0.04)] z-30">
        <div className="h-15 px-5 flex items-center border-b border-blue-100/70">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img src="/logo-k.png" alt="Logo KelolaKeu" className="w-7.5 h-7.5 object-contain shrink-0" />
            <span className="font-display text-base font-extrabold tracking-tight">
              <span className="text-[#0B3B69]">Kelola</span>
              <span className="text-[#10B981]">Keu</span>
            </span>
          </button>
        </div>

        <div className="p-3.5">
          <button
            type="button"
            onClick={onOpenAddTransaction}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-xs font-semibold hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Transaksi Baru</span>
          </button>
        </div>

        <nav className="flex-1 px-2.5 space-y-0.5" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50/90 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'dashboard' && unpaidPatunganCount > 0 && (
                  <span className="text-[11px] font-mono font-semibold text-amber-700 tabular-nums">
                    {unpaidPatunganCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Profile & PWA Section */}
        <div className="p-3.5 border-t border-slate-100 space-y-2">
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-blue-100/90 bg-white/70 hover:bg-white/95 transition-colors flex items-center gap-2.5 text-left cursor-pointer"
          >
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt={displayName}
                className="w-8 h-8 rounded-full object-cover ring-1 ring-blue-200 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0B3B69] to-[#0F766E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-800 truncate">{displayName}</p>
              <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Smooth Top Header (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] pt-safe batik-hero text-white px-3.5 flex items-center justify-between gap-2 shadow-[0_2px_14px_rgba(10,46,82,0.18)]">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className="flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <img src="/logo-k.png" alt="Logo KelolaKeu" className="w-7 h-7 object-contain shrink-0" />
          <span className="font-display text-sm font-extrabold tracking-tight">
            <span className="text-white">Kelola</span>
            <span className="text-[#34D399]">Keu</span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <HideSaldoButton variant="dark" />
          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="min-h-[38px] min-w-[38px] p-1 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            aria-label="Profil dan keamanan akun"
          >
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt={displayName}
                className="w-7 h-7 rounded-full object-cover ring-1 ring-white/40"
              />
            ) : (
              <UserCircle2 className="w-4.5 h-4.5" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Desktop Top Contextual Bar */}
        <header className="hidden lg:flex h-15 sticky top-0 z-20 bg-white/65 backdrop-blur-md border-b border-blue-100/80 px-7 items-center justify-between gap-6">
          <div className="text-sm font-semibold text-[#0B3B69] whitespace-nowrap shrink-0">
            {NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Dashboard'}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <HideSaldoButton variant="light" showLabel />
            <button
              type="button"
              onClick={onOpenAddTransaction}
              className="min-h-[38px] px-3.5 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Transaksi</span>
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-7 py-3.5 sm:py-5 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Compact Quick Action Button (+ Catat) in Thumb Zone */}
      <button
        type="button"
        onClick={onOpenAddTransaction}
        className="lg:hidden fixed bottom-[72px] right-3.5 z-30 h-11 px-3.5 rounded-2xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white shadow-lg shadow-slate-900/20 flex items-center gap-1.5 text-xs font-semibold active:scale-95 transition-transform"
        aria-label="Tambah transaksi baru"
      >
        <Plus className="w-4 h-4" />
        <span>Transaksi</span>
      </button>

      {/* Mobile Sleek Bottom Navigation Bar (5 Main Menus) */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/92 backdrop-blur-md border-t border-blue-100/90 pb-safe shadow-[0_-4px_18px_rgba(11,59,105,0.06)]"
      >
        <div className="grid grid-cols-5 h-[58px] items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-[#0B3B69]' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <Icon className={`w-[19px] h-[19px] transition-transform ${isActive ? 'scale-105' : ''}`} />
                <span className={`text-[10px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-14 lg:top-18 right-3.5 z-50 max-w-xs sm:max-w-sm">
          <div
            className={`rounded-xl px-3.5 py-2.5 shadow-lg border text-xs font-medium flex items-center justify-between gap-2.5 ${
              toast.variant === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : toast.variant === 'info'
                  ? 'bg-slate-900 border-slate-800 text-white'
                  : 'bg-emerald-950 border-emerald-900 text-white'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={dismissToast}
              className="opacity-70 hover:opacity-100 p-1"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <OfflineIndicator />

      {/* Account, Privacy & Security Modal */}
      {showAccountModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => {
            setShowAccountModal(false);
            setConfirmClear(false);
          }}
        >
          <div
            className="batik-card w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl p-5 shadow-xl border space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-9 h-1 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Profil &amp; Keamanan</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Atur foto profil, nama tampilan &amp; keamanan akun
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAccountModal(false);
                  setConfirmClear(false);
                }}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white/70 cursor-pointer"
                aria-label="Tutup pengaturan akun"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Editable Avatar & Display Name Form */}
            <form onSubmit={handleSaveProfile} className="rounded-2xl border border-blue-100/90 bg-white/75 p-3.5 space-y-3">
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  {previewPhoto ? (
                    <img
                      src={previewPhoto}
                      alt={editName || displayName}
                      className="w-16 h-16 rounded-full object-cover ring-2 ring-sky-200 shadow-xs"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#0B3B69] to-[#0F766E] text-white text-xl font-bold flex items-center justify-center ring-2 ring-sky-200">
                      {(editName || displayName).charAt(0).toUpperCase()}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#0B3B69] text-white flex items-center justify-center shadow-md ring-2 ring-white hover:bg-[#0d4d88] cursor-pointer"
                    aria-label="Ubah foto profil"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePickPhoto}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <label htmlFor="profile-name" className="block text-[11px] font-semibold text-slate-600">
                    Nama Tampilan
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    maxLength={100}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Nama Anda"
                    className="w-full min-h-[38px] rounded-xl border border-blue-200/80 bg-white px-3 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-semibold text-[#0B3B69] hover:underline cursor-pointer"
                  >
                    {previewPhoto ? 'Ganti Foto' : 'Upload Foto'}
                  </button>
                  {previewPhoto && (
                    <>
                      <span className="text-slate-300">·</span>
                      <button
                        type="button"
                        onClick={() => setEditPhoto('')}
                        className="text-[11px] font-medium text-red-600 hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={
                    savingProfile ||
                    (editName.trim() === profileDisplayName.trim() && editPhoto === null)
                  }
                  className="min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-45 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
                </button>
              </div>

              {profileErr && (
                <p className="text-[11px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                  {profileErr}
                </p>
              )}

              <div className="flex items-start gap-2 text-[11px] text-teal-800 bg-teal-50/80 border border-teal-100 rounded-xl px-3 py-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Akses data dibatasi ketat hanya untuk akun Anda (UID pribadi). Pengguna lain maupun pemilik aplikasi tidak dapat melihat data keuangan Anda.
                </span>
              </div>
              {!isEmailVerified && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-amber-800 bg-amber-50/90 border border-amber-200/80 rounded-xl px-3 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <MailCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Email belum diverifikasi</span>
                  </span>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleResendVerify}
                    className="font-semibold text-amber-900 underline underline-offset-2 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Kirim ulang
                  </button>
                </div>
              )}
            </form>

            {/* Sidik Jari & Sesi Otomatis */}
            <div className="rounded-2xl border border-blue-100/90 bg-white/75 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      biometricEnabled
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                        : 'bg-sky-50 text-[#0B3B69] border border-sky-200/70'
                    }`}
                  >
                    <Fingerprint className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">Sidik Jari &amp; Sesi Otomatis</p>
                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {biometricEnabled
                        ? 'Aktif di perangkat ini'
                        : bioAvailable === false
                          ? 'Sensor biometrik tidak terdeteksi di browser ini'
                          : 'Belum aktif di perangkat ini'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bioBusy}
                  onClick={handleToggleBiometric}
                  className={`flex-1 min-h-[38px] px-3 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                    biometricEnabled
                      ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      : 'bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white hover:opacity-95'
                  }`}
                >
                  <Fingerprint className="w-3.5 h-3.5" />
                  <span>
                    {bioBusy
                      ? 'Memproses...'
                      : biometricEnabled
                        ? 'Nonaktifkan'
                        : 'Aktifkan Sidik Jari'}
                  </span>
                </button>

                {biometricEnabled && (
                  <button
                    type="button"
                    onClick={handleLockNow}
                    className="min-h-[38px] px-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-amber-100/80 transition-colors cursor-pointer"
                  >
                    <LockKeyhole className="w-3.5 h-3.5" />
                    <span>Kunci Sekarang</span>
                  </button>
                )}
              </div>

              {bioErr && (
                <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 leading-relaxed">
                  {bioErr}
                </p>
              )}

              <p className="text-[10.5px] text-slate-500 leading-relaxed">
                Sesi otomatis terkunci / keluar setelah 5 menit tidak digunakan.
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={handleSendReset}
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Kirim Tautan Ganti Kata Sandi ke Email Saya</span>
              </button>

              <div className="lg:hidden">
                <PWAInstallButton />
              </div>

              {hasAnyData && !confirmClear && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => setConfirmClear(true)}
                  className="w-full min-h-[40px] px-3.5 rounded-xl border border-red-200 bg-red-50/60 text-xs font-semibold text-red-700 hover:bg-red-100/60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset / Hapus Semua Data Saya</span>
                </button>
              )}

              {hasAnyData && confirmClear && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleClear}
                  className="w-full min-h-[40px] px-3.5 rounded-xl bg-red-600 text-xs font-semibold text-white hover:bg-red-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{busyAction ? 'Menghapus...' : 'Konfirmasi Hapus Semua Data'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setShowAccountModal(false);
                }}
                className="w-full min-h-[42px] rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar dari Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
