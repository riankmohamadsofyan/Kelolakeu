import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  ensureFirestoreUserProfile,
  FirestoreFinanceRepository,
  updateFirestoreUserProfile,
  type CreateAccountInput,
  type CreateInstallmentInput,
  type CreateTransactionInput,
  type PayInstallmentInput,
  type SettleParticipantInput,
  type UpdateAccountInput,
} from '../services/financeRepository';
import type { Account, Installment, Transaction } from '../types/finance';
import {
  clearSavedBiometric,
  getSavedBiometric,
  registerBiometricForUser,
  verifyBiometric,
} from '../utils/biometric';

const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const LAST_ACTIVE_KEY = 'kelolakeu_last_active_v1';

function readLastActive(): number | null {
  try {
    const raw = localStorage.getItem(LAST_ACTIVE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeLastActive(ts: number): void {
  try {
    localStorage.setItem(LAST_ACTIVE_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

function clearLastActive(): void {
  try {
    localStorage.removeItem(LAST_ACTIVE_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'success' | 'error' | 'info';
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak sesuai. Periksa kembali atau gunakan Lupa Kata Sandi.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa Kata Sandi.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'AUTH_EMAIL_DISABLED';
    case 'auth/popup-blocked':
      return 'Jendela login Google diblokir oleh browser. Izinkan pop-up lalu coba lagi.';
    case 'auth/unauthorized-domain':
      return 'Domain aplikasi belum diizinkan di Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
    default:
      return error instanceof Error ? error.message : 'Terjadi kesalahan autentikasi.';
  }
}

interface FinanceContextValue {
  user: User | null;
  profileDisplayName: string;
  profilePhotoUrl: string;
  authReady: boolean;
  isEmailVerified: boolean;
  biometricEnabled: boolean;
  biometricLocked: boolean;
  sessionNotice: string;
  clearSessionNotice: () => void;
  enableBiometric: () => Promise<void>;
  disableBiometric: () => void;
  lockWithBiometric: () => void;
  unlockWithBiometric: () => Promise<void>;
  loading: boolean;
  accounts: Account[];
  transactions: Transaction[];
  installments: Installment[];
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (text: string, variant?: ToastMessage['variant']) => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  updateUserProfile: (input: { displayName: string; photoDataUrl?: string }) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  createAccount: (input: CreateAccountInput) => Promise<void>;
  updateAccount: (input: UpdateAccountInput) => Promise<void>;
  deleteAccount: (accountId: string) => Promise<void>;
  createTransaction: (input: CreateTransactionInput) => Promise<void>;
  deleteTransaction: (tx: Transaction) => Promise<void>;
  settleCollectiveParticipant: (input: SettleParticipantInput) => Promise<void>;
  createInstallment: (input: CreateInstallmentInput) => Promise<void>;
  payInstallment: (input: PayInstallmentInput) => Promise<void>;
  deleteInstallment: (installmentId: string) => Promise<void>;
  clearAllData: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profileDisplayName, setProfileDisplayName] = useState('');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricLocked, setBiometricLocked] = useState(false);
  const [sessionNotice, setSessionNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const lastActiveRef = useRef<number>(Date.now());
  const idleTriggeredRef = useRef(false);

  const showToast = useCallback((text: string, variant: ToastMessage['variant'] = 'success') => {
    setToast({ id: String(Date.now()), text, variant });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);
  const clearSessionNotice = useCallback(() => setSessionNotice(''), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        const savedBio = getSavedBiometric(nextUser.uid);
        const lastActive = readLastActive();
        const isExpired = lastActive !== null && Date.now() - lastActive >= IDLE_TIMEOUT_MS;

        if (isExpired && !savedBio) {
          clearLastActive();
          setBiometricEnabled(false);
          setBiometricLocked(false);
          setSessionNotice('Sesi berakhir otomatis setelah 5 menit tidak aktif. Silakan masuk kembali.');
          setUser(null);
          setAccounts([]);
          setTransactions([]);
          setInstallments([]);
          setLoading(false);
          setAuthReady(true);
          void signOut(auth).catch(() => {});
          return;
        }

        if (isExpired && savedBio) {
          setBiometricLocked(true);
        } else {
          const now = Date.now();
          lastActiveRef.current = now;
          writeLastActive(now);
          setBiometricLocked(false);
        }

        idleTriggeredRef.current = false;
        setBiometricEnabled(Boolean(savedBio));
        setUser(nextUser);
        setIsEmailVerified(nextUser.emailVerified);
        const fallbackName = nextUser.displayName || nextUser.email?.split('@')[0] || 'Pengguna';
        setProfileDisplayName(fallbackName);
        setProfilePhotoUrl(nextUser.photoURL || '');
        try {
          const prof = await ensureFirestoreUserProfile(nextUser);
          setProfileDisplayName(prof.displayName || fallbackName);
          setProfilePhotoUrl(prof.photoDataUrl || nextUser.photoURL || '');
        } catch (err) {
          console.error('Gagal menyiapkan profil pengguna:', err);
        }
      } else {
        setUser(null);
        setProfileDisplayName('');
        setProfilePhotoUrl('');
        setIsEmailVerified(false);
        setBiometricEnabled(false);
        setBiometricLocked(false);
        setAccounts([]);
        setTransactions([]);
        setInstallments([]);
        setLoading(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // 5-minute inactivity auto-lock (if Fingerprint enabled) or auto-logout
  useEffect(() => {
    if (!user || biometricLocked) return;

    idleTriggeredRef.current = false;
    const initialLast = readLastActive();
    if (initialLast === null) {
      const now = Date.now();
      lastActiveRef.current = now;
      writeLastActive(now);
    } else {
      lastActiveRef.current = initialLast;
    }

    let timeoutId: number | undefined;
    let lastWriteAt = 0;

    const triggerTimeout = () => {
      if (idleTriggeredRef.current) return;
      idleTriggeredRef.current = true;
      const savedBio = getSavedBiometric(user.uid);
      if (savedBio) {
        setBiometricEnabled(true);
        setBiometricLocked(true);
      } else {
        clearLastActive();
        setBiometricLocked(false);
        setSessionNotice('Sesi berakhir otomatis setelah 5 menit tidak aktif. Silakan masuk kembali.');
        void signOut(auth).catch(() => {});
      }
    };

    const scheduleTimer = (elapsedMs = 0) => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      const remaining = Math.max(0, IDLE_TIMEOUT_MS - elapsedMs);
      timeoutId = window.setTimeout(triggerTimeout, remaining);
    };

    const checkExpiry = () => {
      const stored = readLastActive() ?? lastActiveRef.current;
      const elapsed = Date.now() - stored;
      if (elapsed >= IDLE_TIMEOUT_MS) {
        triggerTimeout();
      } else {
        lastActiveRef.current = stored;
        scheduleTimer(elapsed);
      }
    };

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastWriteAt < 1000) return;
      lastWriteAt = now;
      lastActiveRef.current = now;
      writeLastActive(now);
      scheduleTimer(0);
    };

    checkExpiry();

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'touchstart',
      'scroll',
      'mousemove',
    ];
    events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));
    window.addEventListener('focus', checkExpiry);
    document.addEventListener('visibilitychange', checkExpiry);
    const intervalId = window.setInterval(checkExpiry, 15000);

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      window.removeEventListener('focus', checkExpiry);
      document.removeEventListener('visibilitychange', checkExpiry);
    };
  }, [user, biometricLocked]);

  const repository = useMemo(() => {
    if (user) {
      return new FirestoreFinanceRepository(user.uid);
    }
    return null;
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    if (!repository) {
      setAccounts([]);
      setTransactions([]);
      setInstallments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let receivedAccounts = false;
    let receivedTx = false;
    let receivedInst = false;

    const checkDone = () => {
      if (receivedAccounts && receivedTx && receivedInst) {
        setLoading(false);
      }
    };

    const unsub = repository.subscribe({
      onAccounts: (list) => {
        setAccounts(list);
        receivedAccounts = true;
        checkDone();
      },
      onTransactions: (list) => {
        setTransactions(list);
        receivedTx = true;
        checkDone();
      },
      onInstallments: (list) => {
        setInstallments(list);
        receivedInst = true;
        checkDone();
      },
      onError: (err) => {
        setLoading(false);
        setFatalError(err);
      },
    });

    return () => {
      unsub();
    };
  }, [authReady, repository]);

  if (fatalError) {
    throw fatalError;
  }

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        writeLastActive(Date.now());
        setSessionNotice('');
        setBiometricLocked(false);
        const cred = await signInWithEmailAndPassword(auth, email, password);
        writeLastActive(Date.now());
        await ensureFirestoreUserProfile(cred.user);
        showToast('Berhasil masuk ke akun Anda.', 'success');
      } catch (error) {
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    [showToast]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        writeLastActive(Date.now());
        setSessionNotice('');
        setBiometricLocked(false);
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        writeLastActive(Date.now());
        await updateProfile(cred.user, { displayName: name });
        const prof = await ensureFirestoreUserProfile(cred.user);
        setProfileDisplayName(prof.displayName || name);
        setProfilePhotoUrl(prof.photoDataUrl || cred.user.photoURL || '');
        // Send verification email softly in background without blocking account use
        void sendEmailVerification(cred.user).catch(() => {
          // Ignore verification email send failures silently
        });
        setUser(cred.user);
        setIsEmailVerified(cred.user.emailVerified);
        showToast('Akun baru berhasil dibuat! Selamat datang di KelolaKeu.', 'success');
      } catch (error) {
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    [showToast]
  );

  const updateUserProfile = useCallback(
    async (input: { displayName: string; photoDataUrl?: string }) => {
      const current = auth.currentUser;
      if (!current) return;
      const cleanName = input.displayName.trim();
      if (!cleanName) {
        throw new Error('Nama tampilan tidak boleh kosong.');
      }
      try {
        await updateFirestoreUserProfile(current.uid, {
          displayName: cleanName,
          ...(typeof input.photoDataUrl === 'string' ? { photoDataUrl: input.photoDataUrl } : {}),
        });
        await updateProfile(current, { displayName: cleanName }).catch(() => {});
        setProfileDisplayName(cleanName);
        if (typeof input.photoDataUrl === 'string') {
          setProfilePhotoUrl(input.photoDataUrl || current.photoURL || '');
        }
        showToast('Profil berhasil diperbarui.', 'success');
      } catch (err) {
        showToast(
          err instanceof Error && err.message.includes('permission')
            ? 'Gagal memperbarui profil karena izin database.'
            : 'Gagal menyimpan perubahan profil.',
          'error'
        );
        throw err;
      }
    },
    [showToast]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error));
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error));
    }
  }, []);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    if (auth.currentUser.emailVerified) {
      await auth.currentUser.getIdToken(true);
      await ensureFirestoreUserProfile(auth.currentUser);
      setIsEmailVerified(true);
      showToast('Email terverifikasi! Selamat datang di KelolaKeu.', 'success');
      return true;
    }
    return false;
  }, [showToast]);

  const signInWithGoogle = useCallback(async () => {
    try {
      writeLastActive(Date.now());
      setSessionNotice('');
      setBiometricLocked(false);
      const cred = await signInWithPopup(auth, googleProvider);
      writeLastActive(Date.now());
      const prof = await ensureFirestoreUserProfile(cred.user);
      setProfileDisplayName(prof.displayName || cred.user.displayName || cred.user.email?.split('@')[0] || 'Pengguna');
      setProfilePhotoUrl(prof.photoDataUrl || cred.user.photoURL || '');
      showToast('Berhasil masuk dengan Google.', 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        throw new Error(mapFirebaseAuthError(error));
      }
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    try {
      clearLastActive();
      setBiometricLocked(false);
      setSessionNotice('');
      await signOut(auth);
      setAccounts([]);
      setTransactions([]);
      setInstallments([]);
      showToast('Anda telah keluar dari akun.', 'info');
    } catch {
      showToast('Gagal keluar dari akun.', 'error');
    }
  }, [showToast]);

  const enableBiometric = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Silakan masuk ke akun Anda terlebih dahulu.');
    }
    await registerBiometricForUser({
      uid: current.uid,
      email: current.email || '',
      displayName: profileDisplayName || current.displayName || current.email?.split('@')[0] || 'Pengguna',
    });
    setBiometricEnabled(true);
    showToast('Login sidik jari aktif di perangkat ini.', 'success');
  }, [profileDisplayName, showToast]);

  const disableBiometric = useCallback(() => {
    clearSavedBiometric();
    setBiometricEnabled(false);
    setBiometricLocked(false);
    showToast('Login sidik jari dinonaktifkan di perangkat ini.', 'info');
  }, [showToast]);

  const lockWithBiometric = useCallback(() => {
    if (!user || !getSavedBiometric(user.uid)) return;
    setBiometricLocked(true);
  }, [user]);

  const unlockWithBiometric = useCallback(async () => {
    if (!user) {
      throw new Error('Sesi akun tidak ditemukan. Silakan masuk manual.');
    }
    const saved = getSavedBiometric(user.uid);
    if (!saved) {
      throw new Error('Data sidik jari tidak ditemukan di perangkat ini.');
    }
    const ok = await verifyBiometric(saved);
    if (!ok) {
      throw new Error('Verifikasi sidik jari gagal.');
    }
    const now = Date.now();
    lastActiveRef.current = now;
    writeLastActive(now);
    idleTriggeredRef.current = false;
    setBiometricLocked(false);
    showToast('Berhasil membuka kunci dengan sidik jari.', 'success');
  }, [user, showToast]);

  const requireRepo = (): FirestoreFinanceRepository => {
    if (!repository) {
      throw new Error('Silakan masuk ke akun Anda terlebih dahulu.');
    }
    return repository;
  };

  const wrapAction = useCallback(
    async (fn: () => Promise<void>, successMsg: string) => {
      try {
        await fn();
        showToast(successMsg, 'success');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan data.';
        showToast(
          message.includes('permission')
            ? 'Akses ditolak oleh aturan keamanan database.'
            : 'Gagal menyimpan perubahan.',
          'error'
        );
        throw err;
      }
    },
    [showToast]
  );

  const value: FinanceContextValue = {
    user,
    profileDisplayName: profileDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Pengguna',
    profilePhotoUrl,
    authReady,
    isEmailVerified,
    biometricEnabled,
    biometricLocked,
    sessionNotice,
    clearSessionNotice,
    enableBiometric,
    disableBiometric,
    lockWithBiometric,
    unlockWithBiometric,
    loading,
    accounts,
    transactions,
    installments,
    toast,
    dismissToast,
    showToast,
    signInWithEmail,
    registerWithEmail,
    updateUserProfile,
    sendPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    signInWithGoogle,
    signOutUser,
    createAccount: (input) => wrapAction(() => requireRepo().createAccount(input), 'Akun baru berhasil ditambahkan.'),
    updateAccount: (input) => wrapAction(() => requireRepo().updateAccount(input), 'Perubahan akun berhasil disimpan.'),
    deleteAccount: (id) => wrapAction(() => requireRepo().deleteAccount(id), 'Akun berhasil dihapus.'),
    createTransaction: (input) =>
      wrapAction(
        () => requireRepo().createTransaction(input),
        input.type === 'transfer'
          ? 'Transfer antar akun berhasil dicatat.'
          : input.type === 'income'
            ? 'Pemasukan berhasil dicatat.'
            : input.expenseMode === 'collective'
              ? 'Patungan kolektif berhasil dicatat.'
              : 'Pengeluaran berhasil dicatat.'
      ),
    deleteTransaction: (tx) =>
      wrapAction(() => requireRepo().deleteTransaction(tx), 'Transaksi dihapus dan saldo disesuaikan.'),
    settleCollectiveParticipant: (input) =>
      wrapAction(
        () => requireRepo().settleCollectiveParticipant(input),
        'Pelunasan dicatat dan saldo akun penerima bertambah.'
      ),
    createInstallment: (input) =>
      wrapAction(() => requireRepo().createInstallment(input), 'Cicilan/utang berhasil ditambahkan.'),
    payInstallment: (input) =>
      wrapAction(
        () => requireRepo().payInstallment(input),
        'Cicilan berhasil dibayar dan saldo dipotong.'
      ),
    deleteInstallment: (id) => wrapAction(() => requireRepo().deleteInstallment(id), 'Cicilan berhasil dihapus.'),
    clearAllData: () =>
      wrapAction(
        () => requireRepo().clearAllData({ accounts, transactions, installments }),
        'Seluruh data akun Anda berhasil dibersihkan.'
      ),
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}
