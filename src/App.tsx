import React, { useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { BiometricLockScreen } from './components/BiometricLockScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { PayInstallmentModal } from './components/PayInstallmentModal';
import { SplashScreen } from './components/SplashScreen';
import { TransactionModal } from './components/TransactionModal';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { PrivacyProvider } from './context/PrivacyContext';
import { AccountsPage } from './pages/AccountsPage';
import { DashboardPage } from './pages/DashboardPage';
import { InstallmentsPage } from './pages/InstallmentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import type { ExpenseMode, Installment, NavTab, TransactionType } from './types/finance';

const AppShell: React.FC = () => {
  const { user, authReady, biometricLocked } = useFinance();

  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [txDefaultExpenseMode, setTxDefaultExpenseMode] = useState<ExpenseMode>('single');
  const [payingInstallment, setPayingInstallment] = useState<Installment | null>(null);
  const [accountAddTrigger, setAccountAddTrigger] = useState(0);

  if (!authReady) {
    return (
      <>
        {showSplash && <SplashScreen ready={false} onFinish={() => setShowSplash(false)} />}
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3">
            <img src="/logo-k.png" alt="KelolaKeu" className="w-12 h-12 object-contain animate-pulse" />
            <p className="text-xs font-medium text-slate-600">Memuat KelolaKeu...</p>
          </div>
        </div>
      </>
    );
  }

  if (!user) {
    return (
      <>
        {showSplash && <SplashScreen ready={authReady} onFinish={() => setShowSplash(false)} />}
        <AuthScreen />
      </>
    );
  }

  if (biometricLocked) {
    return (
      <>
        {showSplash && <SplashScreen ready={authReady} onFinish={() => setShowSplash(false)} />}
        <BiometricLockScreen />
      </>
    );
  }

  const openTransactionModal = (
    defaultType: TransactionType = 'expense',
    defaultExpenseMode: ExpenseMode = 'single'
  ) => {
    setTxDefaultType(defaultType);
    setTxDefaultExpenseMode(defaultExpenseMode);
    setTxModalOpen(true);
  };

  const handleRequestAddAccount = () => {
    setActiveTab('accounts');
    setAccountAddTrigger((n) => n + 1);
  };

  return (
    <>
      {showSplash && <SplashScreen ready={authReady} onFinish={() => setShowSplash(false)} />}
      <Layout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAddTransaction={() => openTransactionModal('expense', 'single')}
      >
      {activeTab === 'dashboard' && (
        <DashboardPage
          onNavigate={setActiveTab}
          onOpenAddTransaction={() => openTransactionModal('expense', 'single')}
          onOpenCollectiveTransaction={() => openTransactionModal('expense', 'collective')}
          onOpenTransfer={() => openTransactionModal('transfer', 'single')}
          onQuickPayInstallment={(inst) => setPayingInstallment(inst)}
        />
      )}

      {activeTab === 'accounts' && (
        <AccountsPage
          onOpenTransfer={() => openTransactionModal('transfer', 'single')}
          openAddTrigger={accountAddTrigger}
        />
      )}

      {activeTab === 'transactions' && (
        <TransactionsPage onOpenAddTransaction={() => openTransactionModal('expense', 'single')} />
      )}

      {activeTab === 'installments' && (
        <InstallmentsPage onPayInstallment={(inst) => setPayingInstallment(inst)} />
      )}

      {activeTab === 'reports' && <ReportsPage />}

      <TransactionModal
        open={txModalOpen}
        defaultType={txDefaultType}
        defaultExpenseMode={txDefaultExpenseMode}
        onClose={() => setTxModalOpen(false)}
        onRequestAddAccount={handleRequestAddAccount}
      />

      <PayInstallmentModal
        installment={payingInstallment}
        onClose={() => setPayingInstallment(null)}
      />
      </Layout>
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PrivacyProvider>
        <FinanceProvider>
          <AppShell />
        </FinanceProvider>
      </PrivacyProvider>
    </ErrorBoundary>
  );
}
