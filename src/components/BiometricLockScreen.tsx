import React, { useState } from 'react';
import { Fingerprint, LockKeyhole, LogOut } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export const BiometricLockScreen: React.FC = () => {
  const {
    user,
    profileDisplayName,
    profilePhotoUrl,
    unlockWithBiometric,
    signOutUser,
  } = useFinance();

  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const displayName = profileDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Pengguna';

  const handleUnlock = async () => {
    setErrorMsg('');
    setVerifying(true);
    try {
      await unlockWithBiometric();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka kunci sidik jari.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{
        backgroundImage:
          'url("/batik-wm-left.png"), url("/batik-wm-hero.png"), radial-gradient(circle at 20% 18%, rgba(56, 189, 248, 0.28) 0%, transparent 45%), radial-gradient(circle at 82% 82%, rgba(52, 211, 153, 0.2) 0%, transparent 46%), linear-gradient(150deg, #072646 0%, #0B3B69 48%, #0E6070 100%)',
        backgroundRepeat: 'no-repeat, no-repeat, no-repeat, no-repeat, no-repeat',
        backgroundPosition: 'left -24px top 64px, right -28px bottom 32px, center, center, center',
        backgroundSize: '200px auto, 280px auto, cover, cover, cover',
      }}
    >
      <div className="batik-card w-full max-w-sm rounded-3xl border p-6 text-center space-y-5 shadow-2xl">
        <div className="flex flex-col items-center gap-2">
          <img src="/logo-k.png" alt="KelolaKeu" className="w-11 h-11 object-contain" />
          <p className="font-display text-lg font-extrabold tracking-tight leading-none">
            <span className="text-[#0B3B69]">Kelola</span>
            <span className="text-[#10B981]">Keu</span>
          </p>
        </div>

        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="relative">
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt={displayName}
                className="w-16 h-16 rounded-full object-cover ring-2 ring-sky-200 shadow-sm"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#0B3B69] to-[#0F766E] text-white text-xl font-bold flex items-center justify-center ring-2 ring-sky-200">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center ring-2 ring-white">
              <LockKeyhole className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 truncate">{displayName}</h1>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed max-w-[260px]">
            Sesi dikunci otomatis demi keamanan setelah 5 menit tidak aktif.
          </p>
        </div>

        {errorMsg && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 leading-relaxed">
            {errorMsg}
          </p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={verifying}
            onClick={handleUnlock}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#0B3B69] to-[#0F766E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2.5 hover:opacity-95 active:scale-[0.98] disabled:opacity-55 transition-all shadow-md shadow-[#0B3B69]/20 cursor-pointer"
          >
            <Fingerprint className={`w-5 h-5 ${verifying ? 'animate-pulse' : ''}`} />
            <span>{verifying ? 'Memverifikasi...' : 'Buka dengan Sidik Jari'}</span>
          </button>

          <button
            type="button"
            onClick={signOutUser}
            className="w-full min-h-[40px] rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar &amp; Masuk Manual</span>
          </button>
        </div>
      </div>
    </div>
  );
};
