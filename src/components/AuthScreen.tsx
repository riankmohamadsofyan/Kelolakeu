import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { useFinance } from '../context/FinanceContext';
import { PWAInstallButton } from './PWAInstallButton';

const FIREBASE_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

type AuthView = 'login' | 'register' | 'forgot';

export const AuthScreen: React.FC = () => {
  const {
    sessionNotice,
    clearSessionNotice,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    signInWithGoogle,
  } = useFinance();

  const [view, setView] = useState<AuthView>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resetSentTo, setResetSentTo] = useState('');

  const switchView = (next: AuthView) => {
    setView(next);
    setErrorMsg('');
    setResetSentTo('');
    clearSessionNotice();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Masukkan alamat email Anda.');
      return;
    }

    if (view === 'forgot') {
      setSubmitting(true);
      try {
        await sendPasswordReset(cleanEmail);
        setResetSentTo(cleanEmail);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim tautan reset kata sandi.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    if (view === 'register') {
      if (!name.trim()) {
        setErrorMsg('Masukkan nama lengkap Anda.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (view === 'login') {
        await signInWithEmail(cleanEmail, password);
      } else {
        await registerWithEmail(name.trim(), cleanEmail, password);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    clearSessionNotice();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between relative overflow-hidden"
      style={{
        backgroundImage:
          'url("/batik-wm-right.png"), url("/batik-wm-hero.png"), radial-gradient(circle at 18% 12%, rgba(56, 189, 248, 0.3) 0%, transparent 45%), radial-gradient(circle at 86% 86%, rgba(16, 185, 129, 0.16) 0%, transparent 42%), linear-gradient(155deg, #072646 0%, #0D4476 38%, #D8E9F8 38.5%, #E7F1FB 70%, #D4E8F0 100%)',
        backgroundRepeat: 'no-repeat, no-repeat, no-repeat, no-repeat, no-repeat',
        backgroundPosition: 'left -24px top 24px, right -28px top 110px, center, center, center',
        backgroundSize: '185px auto, 260px auto, cover, cover, cover',
      }}
    >
      {/* Compact m-banking style top header */}
      <div className="text-white px-5 pt-10 pb-20 sm:pt-12 sm:pb-24">
        <div className="max-w-md mx-auto flex flex-col items-center text-center">
          <img
            src="/logo-k.png"
            alt="KelolaKeu"
            className="w-16 h-16 sm:w-18 sm:h-18 object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.3)]"
          />
          <h1 className="mt-2.5 font-display text-2xl sm:text-[26px] font-extrabold tracking-tight leading-none">
            <span className="text-white">Kelola</span>
            <span className="text-[#34D399]">Keu</span>
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-sky-100/85 max-w-xs">
            Catat rekening, dompet tunai, patungan, dan cicilan secara pribadi &amp; aman.
          </p>
        </div>
      </div>

      {/* Main Auth Card overlapping header smoothly */}
      <div className="flex-1 px-4 -mt-14 pb-8">
        <div className="batik-card max-w-md mx-auto rounded-3xl border p-5 sm:p-6 space-y-5">
          {sessionNotice && (
            <div className="rounded-2xl bg-amber-50/95 border border-amber-200/90 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-950 leading-relaxed">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span className="flex-1">{sessionNotice}</span>
              <button
                type="button"
                onClick={clearSessionNotice}
                className="text-[11px] font-semibold text-amber-800 hover:underline shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {view !== 'forgot' ? (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => switchView('login')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  view === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => switchView('register')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  view === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Daftar Akun Baru
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => switchView('login')}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Kembali ke halaman masuk"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h2 className="text-base font-bold text-slate-900">Reset Kata Sandi</h2>
                <p className="text-[11px] text-slate-500">
                  Tautan reset hanya dikirim ke email akun Anda
                </p>
              </div>
            </div>
          )}

          {view !== 'forgot' && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogle}
                className="w-full min-h-[46px] rounded-xl border border-blue-200/90 bg-sky-50/70 hover:bg-sky-50 active:scale-[0.99] text-xs sm:text-sm font-semibold text-[#0B3B69] flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 cursor-pointer shadow-2xs"
              >
                <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                  />
                </svg>
                <span>Masuk / Daftar Cepat dengan Google</span>
              </button>

              <div className="relative flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-[11px] text-slate-400">atau gunakan email &amp; kata sandi</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>
            </>
          )}

          {resetSentTo ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900 space-y-1">
                  <p className="font-semibold">Tautan reset kata sandi terkirim</p>
                  <p className="leading-relaxed">
                    Jika <strong>{resetSentTo}</strong> terdaftar, tautan ganti kata sandi hanya akan masuk ke kotak masuk (atau folder Spam) email tersebut.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => switchView('login')}
                className="w-full min-h-[42px] rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Kembali ke Halaman Masuk
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {view === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      maxLength={100}
                      placeholder="Nama Anda"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition-colors"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition-colors"
                  />
                </div>
              </div>

              {view !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-pass" className="text-xs font-semibold text-slate-700">
                      Kata Sandi
                    </label>
                    {view === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchView('forgot')}
                        className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                      >
                        Lupa Kata Sandi?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={view === 'login' ? 'current-password' : 'new-password'}
                      placeholder="Minimal 6 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-11 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {view === 'register' && (
                <div>
                  <label htmlFor="auth-pass2" className="block text-xs font-semibold text-slate-700 mb-1">
                    Ulangi Kata Sandi
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-pass2"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Ketik ulang kata sandi"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition-colors"
                    />
                  </div>
                </div>
              )}

              {errorMsg === 'AUTH_EMAIL_DISABLED' ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200/90 p-3.5 space-y-2.5 text-xs text-amber-950">
                  <p className="font-semibold leading-snug">
                    Login Email/Password perlu diaktifkan 1× di Firebase Console
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] text-amber-900 leading-relaxed">
                    <li>Klik tombol di bawah untuk membuka halaman Sign-in method</li>
                    <li>Klik tombol biru <strong>Add new provider</strong></li>
                    <li>Pilih <strong>Email/Password</strong>, geser <strong>Enable</strong>, lalu klik <strong>Save</strong></li>
                  </ol>
                  <div className="flex flex-col sm:flex-row gap-2 pt-0.5">
                    <a
                      href={FIREBASE_PROVIDERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Aktifkan di Firebase</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleGoogle}
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-white border border-amber-300 text-amber-950 text-[11px] font-semibold hover:bg-amber-100/60 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Pakai Google Saja
                    </button>
                  </div>
                </div>
              ) : errorMsg ? (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
                  {errorMsg}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-sm font-semibold hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer"
              >
                {submitting
                  ? 'Memproses...'
                  : view === 'login'
                    ? 'Masuk dengan Email'
                    : view === 'register'
                      ? 'Buat Akun Baru'
                      : 'Kirim Tautan Reset ke Email'}
              </button>
            </form>
          )}

          {/* Privacy & Isolation Guarantee */}
          <div className="pt-2 border-t border-slate-100 flex items-start gap-2.5 text-[11px] text-slate-500 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <span>
              Langsung aktif setelah daftar dengan 0 data awal. Ruang data setiap pengguna terisolasi ketat, dan reset kata sandi hanya dikirim ke email pemilik akun.
            </span>
          </div>

          <div className="pt-1">
            <PWAInstallButton />
          </div>
        </div>
      </div>
    </div>
  );
};

export const EmailVerificationScreen: React.FC = () => {
  const { user, resendVerificationEmail, refreshVerificationStatus, signOutUser } = useFinance();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleCheck = async () => {
    setChecking(true);
    setStatusMsg('');
    try {
      const verified = await refreshVerificationStatus();
      if (!verified) {
        setStatusMsg('Email belum terverifikasi. Klik tautan di kotak masuk atau folder Spam Anda terlebih dahulu.');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setStatusMsg('');
    try {
      await resendVerificationEmail();
      setStatusMsg('Email verifikasi baru telah dikirim. Periksa kotak masuk atau folder Spam Anda.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengirim ulang email verifikasi.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-6 space-y-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
          <Mail className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-slate-900">Verifikasi Email Anda</h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Untuk menjaga keamanan data keuangan pribadi, kami telah mengirim tautan verifikasi ke{' '}
            <strong className="text-slate-900">{user?.email}</strong>.
          </p>
        </div>

        {statusMsg && (
          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
            {statusMsg}
          </p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheck}
            className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Memeriksa...' : 'Saya Sudah Verifikasi (Masuk)'}</span>
          </button>

          <button
            type="button"
            disabled={resending}
            onClick={handleResend}
            className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            {resending ? 'Mengirim ulang...' : 'Kirim Ulang Tautan Verifikasi'}
          </button>

          <button
            type="button"
            onClick={signOutUser}
            className="w-full min-h-[40px] rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar / Ganti Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
};
