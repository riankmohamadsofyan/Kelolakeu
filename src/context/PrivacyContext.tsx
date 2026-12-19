import React, { createContext, useContext, useEffect, useState } from 'react';
import { formatRupiah } from '../utils/format';

const PRIVACY_STORAGE_KEY = 'kelolakeu_hide_balance';

interface PrivacyContextValue {
  hideBalance: boolean;
  toggleHideBalance: () => void;
  formatAmount: (amount: number, options?: { showSign?: boolean }) => string;
}

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hideBalance, setHideBalance] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVACY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(PRIVACY_STORAGE_KEY, String(hideBalance));
    } catch {
      // Ignore storage write errors in restricted browsing modes
    }
  }, [hideBalance]);

  const toggleHideBalance = () => setHideBalance((prev) => !prev);
  const formatAmount = (amount: number, options?: { showSign?: boolean }) =>
    formatRupiah(amount, hideBalance, options);

  return (
    <PrivacyContext.Provider value={{ hideBalance, toggleHideBalance, formatAmount }}>
      {children}
    </PrivacyContext.Provider>
  );
};

export function usePrivacy(): PrivacyContextValue {
  const ctx = useContext(PrivacyContext);
  if (!ctx) {
    throw new Error('usePrivacy must be used inside PrivacyProvider');
  }
  return ctx;
}
