import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { usePrivacy } from '../context/PrivacyContext';

interface HideSaldoButtonProps {
  variant?: 'light' | 'dark';
  showLabel?: boolean;
}

export const HideSaldoButton: React.FC<HideSaldoButtonProps> = ({
  variant = 'light',
  showLabel = false,
}) => {
  const { hideBalance, toggleHideBalance } = usePrivacy();

  const baseClass =
    'inline-flex items-center justify-center gap-2 min-h-[40px] min-w-[40px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500';

  const toneClass =
    variant === 'dark'
      ? 'bg-white/10 text-white hover:bg-white/20 px-3'
      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 px-3';

  return (
    <button
      type="button"
      onClick={toggleHideBalance}
      className={`${baseClass} ${toneClass}`}
      aria-label={hideBalance ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
      title={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
    >
      {hideBalance ? <EyeOff className="w-4 h-4 shrink-0" /> : <Eye className="w-4 h-4 shrink-0" />}
      {showLabel && <span>{hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}</span>}
    </button>
  );
};
