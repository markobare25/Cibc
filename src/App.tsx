import React from 'react';
import { TradingProvider, useTrading } from './context/TradingContext';
import { AuthPage } from './components/auth/AuthPage';
import { PublicHomepage } from './components/home/PublicHomepage';
import { TopBar } from './components/navigation/TopBar';
import { BottomNav } from './components/navigation/BottomNav';
import { DesktopSidebar } from './components/navigation/DesktopSidebar';
import { AccountsView } from './components/accounts/AccountsView';
import { TradeView } from './components/trade/TradeView';
import { IndividualTradingScreen } from './components/trade/IndividualTradingScreen';
import { InsightsView } from './components/insights/InsightsView';
import { PerformanceView } from './components/performance/PerformanceView';
import { ProfileView } from './components/profile/ProfileView';

// Modals
import { DepositModal } from './components/modals/DepositModal';
import { WithdrawModal } from './components/modals/WithdrawModal';
import { TransferModal } from './components/modals/TransferModal';
import { CopyTradingModal } from './components/modals/CopyTradingModal';
import { LiveChatWidget } from './components/modals/LiveChatWidget';
import { NotificationDrawer } from './components/modals/NotificationDrawer';
import { ActivityClockDrawer } from './components/modals/ActivityClockDrawer';
import { AccountSettingsModal } from './components/modals/AccountSettingsModal';
import { SupportTicketModal } from './components/modals/SupportTicketModal';
import { IdentityVerificationModal } from './components/modals/IdentityVerificationModal';
import { AddDemoBalanceModal } from './components/modals/AddDemoBalanceModal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { PWAProvider } from './context/PWAContext';
import { PWAInstallModal } from './components/common/PWAInstallModal';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { TopAppDownloadBanner } from './components/common/TopAppDownloadBanner';
import { ShieldAlert, ArrowRight } from 'lucide-react';

const MainAppContent: React.FC = () => {
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const refCode = urlParams.get('ref');
      if (refCode) {
        localStorage.setItem('apex_referral_code', refCode.trim().toUpperCase());
      }
    }
  }, []);

  const {
    isAuthenticated,
    currentUser,
    activeTab,
    selectedInstrument,
    setSelectedInstrument,
    setIsKycModalOpen,
    isAdminRoute,
    setIsAdminRoute,
    isAddDemoBalanceOpen,
    setIsAddDemoBalanceOpen,
  } = useTrading();

  const [publicView, setPublicView] = React.useState<'home' | 'login' | 'register'>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path === '/login' || path === '/signin') return 'login';
      if (path === '/register' || path === '/signup') return 'register';
    }
    return 'home';
  });

  // Public Homepage & Authentication Route Guard Middleware
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const enforceRouteProtection = () => {
      const path = window.location.pathname.toLowerCase();

      // Skip admin route handling (managed by isAdminRoute state)
      if (path.startsWith('/admin')) {
        return;
      }

      const isLoginRoute = path === '/login' || path === '/signin';
      const isRegisterRoute = path === '/register' || path === '/signup';
      const isAuthRoute = isLoginRoute || isRegisterRoute;

      if (!isAuthenticated) {
        if (isRegisterRoute) {
          setPublicView('register');
        } else if (isLoginRoute) {
          setPublicView('login');
        } else {
          setPublicView('home');
          // Normalize unknown protected routes back to public homepage '/'
          if (path !== '/' && window.location.protocol !== 'file:') {
            try {
              window.history.replaceState(null, '', '/');
            } catch {
              // ignore in restricted WebViews
            }
          }
        }
      } else {
        // Authenticated users attempting to access /login or /register are redirected to dashboard
        if (isAuthRoute && window.location.protocol !== 'file:') {
          try {
            window.history.replaceState(null, '', '/');
          } catch {
            // ignore in restricted WebViews
          }
        }
      }
    };

    enforceRouteProtection();
    window.addEventListener('popstate', enforceRouteProtection);
    return () => window.removeEventListener('popstate', enforceRouteProtection);
  }, [isAuthenticated]);

  const navigatePublicAuth = React.useCallback((tab: 'signin' | 'signup') => {
    const nextView = tab === 'signup' ? 'register' : 'login';
    const targetPath = tab === 'signup' ? '/register' : '/login';
    setPublicView(nextView);
    if (typeof window !== 'undefined') {
      if (window.location.protocol !== 'file:') {
        try {
          window.history.pushState(null, '', targetPath);
        } catch {
          // ignore in restricted WebViews
        }
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const navigateBackHome = React.useCallback(() => {
    setPublicView('home');
    if (typeof window !== 'undefined') {
      if (window.location.protocol !== 'file:') {
        try {
          window.history.pushState(null, '', '/');
        } catch {
          // ignore in restricted WebViews
        }
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  // Route to Admin Dashboard at /admin
  if (isAdminRoute) {
    return (
      <AdminDashboard
        onBackToApp={() => {
          window.history.pushState(null, '', '/');
          setIsAdminRoute(false);
        }}
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
        <TopAppDownloadBanner />
        <div className="flex-1 flex flex-col">
          {publicView === 'home' ? (
            <PublicHomepage onNavigateAuth={navigatePublicAuth} />
          ) : (
            <AuthPage
              initialTab={publicView === 'register' ? 'signup' : 'signin'}
              onBackToHome={navigateBackHome}
            />
          )}
        </div>
        <LiveChatWidget />
        <IdentityVerificationModal />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col">
      <TopAppDownloadBanner />
      <div className="flex-1 flex min-w-0">
        {/* Desktop Sidebar (visible on md: and above) */}
        <DesktopSidebar />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 max-w-4xl mx-auto w-full">
        {/* Top Header if not in full individual trading screen on mobile */}
        {!selectedInstrument && <TopBar />}

        {/* Global Verification Required Alert Banner if unverified */}
        {!currentUser.isVerified && (
          <div className="mx-4 sm:mx-6 md:mx-8 mb-2 p-3 sm:p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-amber-500/20 text-amber-700 rounded-xl">
                <ShieldAlert size={18} />
              </div>
              <div>
                <span className="font-bold text-slate-900 block sm:inline mr-1">
                  Identity Verification Required:
                </span>
                <span className="text-slate-600">
                  Complete your verification to unlock live trading, crypto deposits, and withdrawals.
                </span>
              </div>
            </div>

            <button
              onClick={() => setIsKycModalOpen(true)}
              className="px-3.5 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs shrink-0 flex items-center gap-1 transition-transform active:scale-95 cursor-pointer"
            >
              <span>Verify Now</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}

        {/* View Switcher */}
        <div className="flex-1 px-4 sm:px-6 md:px-8 py-2">
          {selectedInstrument ? (
            <IndividualTradingScreen
              instrument={selectedInstrument}
              onBack={() => setSelectedInstrument(null)}
            />
          ) : (
            <>
              {activeTab === 'accounts' && <AccountsView />}
              {activeTab === 'trade' && <TradeView />}
              {activeTab === 'insights' && <InsightsView />}
              {activeTab === 'performance' && <PerformanceView />}
              {activeTab === 'profile' && <ProfileView />}
            </>
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      {!selectedInstrument && <BottomNav />}
      </div>

      {/* Global Modals & Drawers */}
      <DepositModal />
      <WithdrawModal />
      <TransferModal />
      <CopyTradingModal />
      <LiveChatWidget />
      <NotificationDrawer />
      <ActivityClockDrawer />
      <AccountSettingsModal />
      <SupportTicketModal />
      <IdentityVerificationModal />
      <AddDemoBalanceModal
        isOpen={isAddDemoBalanceOpen}
        onClose={() => setIsAddDemoBalanceOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <PWAProvider>
      <TradingProvider>
        <MainAppContent />
        <PWAInstallModal />
        <OfflineIndicator />
      </TradingProvider>
    </PWAProvider>
  );
}
