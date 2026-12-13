import React from 'react';
import { TradingProvider, useTrading } from './context/TradingContext';
import { AuthPage } from './components/auth/AuthPage';
import { PublicHomepage } from './components/home/PublicHomepage';
import { PlayStoreLandingPage } from './components/home/PlayStoreLandingPage';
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
import type { PlatformTab } from './types';

const ALLOWED_DEEP_DESTS = new Set<PlatformTab>(['accounts', 'trade', 'insights', 'performance', 'profile']);

const MainAppContent: React.FC = () => {
  const {
    isAuthenticated,
    currentUser,
    activeTab,
    setActiveTab,
    selectedInstrument,
    setSelectedInstrument,
    setIsKycModalOpen,
    isAdminRoute,
    setIsAdminRoute,
    isAddDemoBalanceOpen,
    setIsAddDemoBalanceOpen,
  } = useTrading();

  // Capture referral code and deep-link destination (?dest=trade, etc.) cleanly on load
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const refCode = urlParams.get('ref');
    if (refCode) {
      localStorage.setItem('apex_referral_code', refCode.trim().toUpperCase());
    }
    const dest = urlParams.get('dest')?.toLowerCase() as PlatformTab | undefined;
    if (dest && ALLOWED_DEEP_DESTS.has(dest)) {
      try {
        sessionStorage.setItem('cibc_pending_dest', dest);
      } catch {
        // ignore
      }
    }
  }, []);

  // Apply pending deep-link tab destination once authenticated
  React.useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return;
    try {
      const pendingDest = sessionStorage.getItem('cibc_pending_dest') as PlatformTab | null;
      if (pendingDest && ALLOWED_DEEP_DESTS.has(pendingDest)) {
        sessionStorage.removeItem('cibc_pending_dest');
        setActiveTab(pendingDest);
      }
    } catch {
      // ignore
    }
  }, [isAuthenticated, setActiveTab]);

  const [publicView, setPublicView] = React.useState<'store' | 'web' | 'login' | 'register'>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const isPwaSource = params.get('source') === 'pwa';
      const isStandaloneNow =
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;

      if (path === '/register' || path === '/signup') return 'register';
      if (path === '/login' || path === '/signin' || path === '/app' || isPwaSource || isStandaloneNow) {
        return 'login';
      }
      if (path === '/web') return 'web';
    }
    return 'store';
  });

  // Public Store Listing, Browser Website & Authentication Route Guard Middleware
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const enforceRouteProtection = () => {
      const path = window.location.pathname.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const isPwaSource = params.get('source') === 'pwa';

      // Skip admin route handling (managed by isAdminRoute state)
      if (path.startsWith('/admin')) {
        return;
      }

      const isLoginRoute = path === '/login' || path === '/signin' || path === '/app';
      const isRegisterRoute = path === '/register' || path === '/signup';
      const isWebRoute = path === '/web';
      const isAuthOrAppRoute = isLoginRoute || isRegisterRoute || isWebRoute;

      const isStandaloneNow =
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;

      if (!isAuthenticated) {
        if (isRegisterRoute) {
          setPublicView('register');
        } else if (isLoginRoute || isStandaloneNow || isPwaSource) {
          setPublicView('login');
        } else if (isWebRoute) {
          setPublicView('web');
        } else {
          setPublicView('store');
          // Normalize unauthenticated protected routes (e.g. /accounts, /trade) back to '/'
          if (path !== '/' && window.location.protocol !== 'file:') {
            try {
              window.history.replaceState(null, '', '/');
            } catch {
              // ignore in restricted WebViews
            }
          }
        }
      } else {
        // Authenticated users attempting to access /login, /register, /web, or /app go to dashboard
        if (isAuthOrAppRoute && window.location.protocol !== 'file:') {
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

  const navigateToBrowserWebsite = React.useCallback(() => {
    setPublicView('web');
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('cibc_browser_mode', '1');
      } catch {
        // ignore
      }
      if (window.location.protocol !== 'file:') {
        try {
          window.history.pushState(null, '', '/web');
        } catch {
          // ignore
        }
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const navigateToAppListing = React.useCallback(() => {
    setPublicView('store');
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem('cibc_browser_mode');
      } catch {
        // ignore
      }
      if (window.location.protocol !== 'file:') {
        try {
          window.history.pushState(null, '', '/');
        } catch {
          // ignore
        }
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const navigateBackFromAuth = React.useCallback(() => {
    const preferBrowserWeb =
      typeof window !== 'undefined' && sessionStorage.getItem('cibc_browser_mode') === '1';
    if (preferBrowserWeb) {
      navigateToBrowserWebsite();
    } else {
      navigateToAppListing();
    }
  }, [navigateToAppListing, navigateToBrowserWebsite]);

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
        {publicView !== 'store' && <TopAppDownloadBanner />}
        <div className="flex-1 flex flex-col">
          {publicView === 'store' ? (
            <PlayStoreLandingPage
              onContinueInBrowser={navigateToBrowserWebsite}
              onNavigateAuth={navigatePublicAuth}
            />
          ) : publicView === 'web' ? (
            <PublicHomepage
              onNavigateAuth={navigatePublicAuth}
              onOpenAppListing={navigateToAppListing}
            />
          ) : (
            <AuthPage
              initialTab={publicView === 'register' ? 'signup' : 'signin'}
              onBackToHome={navigateBackFromAuth}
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
