import React from 'react';
import { Banknote, CreditCard, Landmark, Smartphone, Wallet } from 'lucide-react';
import type { AccountIcon } from '../types/finance';

interface AccountIconBadgeProps {
  icon: AccountIcon;
  color: string;
  size?: 'sm' | 'md' | 'lg';
}

export const AccountIconBadge: React.FC<AccountIconBadgeProps> = ({ icon, color, size = 'md' }) => {
  const boxClass =
    size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-11 h-11 rounded-xl' : 'w-10 h-10 rounded-xl';
  const iconClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-4.5 h-4.5';

  const renderIcon = () => {
    switch (icon) {
      case 'credit-card':
        return <CreditCard className={iconClass} />;
      case 'wallet':
        return <Wallet className={iconClass} />;
      case 'banknote':
        return <Banknote className={iconClass} />;
      case 'smartphone':
        return <Smartphone className={iconClass} />;
      case 'landmark':
      default:
        return <Landmark className={iconClass} />;
    }
  };

  return (
    <div
      className={`${boxClass} flex items-center justify-center text-white shrink-0`}
      style={{ backgroundColor: color || '#0F766E' }}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
};
