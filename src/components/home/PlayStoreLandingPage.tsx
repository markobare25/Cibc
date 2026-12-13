import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePWA } from '../../context/PWAContext';
import { useTrading } from '../../context/TradingContext';
import { ExnessLogo } from '../common/ExnessLogo';
import { reviewsApi, type PublicAppReviewItem } from '../../services/api';
import heroTradingDeskImg from '../../assets/images/hero_trading_desk_1797157596583.jpg';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  ExternalLink,
  Globe,
  HardDrive,
  Info,
  Lock,
  MessageSquare,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';

// Configurable promotional Play Store display figures (per Phase 2.C)
export const APP_LISTING_CONFIG = {
  appName: 'CIBCMARKETS',
  developerName: 'CIBCMARKETS (SC) Ltd',
  registrationNumber: '8423606-1',
  category: 'Finance',
  version: '4.2.0',
  updatedLabel: 'December 2026',
  stats: {
    ratingDisplay: '4.8★',
    reviewsDisplay: '378',
    downloadsDisplay: '500K+',
    appSizeDisplay: '15 MB',
  },
} as const;

interface AppScreenshotItem {
  id: string;
  title: string;
  caption: string;
  src: string;
}

// Actual screenshots from this CIBCMARKETS application (cropped to exclude browser address bar)
const APP_SCREENSHOTS: AppScreenshotItem[] = [
  {
    id: 'accounts',
    title: 'Accounts & Live Equity',
    caption: 'Real & Demo balances, open P/L tracking, and instant wallet actions',
    src: '/assets/app-previews/accounts.jpg',
  },
  {
    id: 'markets',
    title: 'Multi-Asset Watchlist',
    caption: 'Live Forex, Gold, Silver, Crude Oil, Crypto, Indices, and US Stocks',
    src: '/assets/aistudio/Screenshot_20261206_224638_Chrome_f8ab13db.jpg',
  },
  {
    id: 'deposit',
    title: 'Multi-Network Crypto Deposit',
    caption: 'Fund via BTC, USDT (TRC-20), ETH (ERC-20), SOL, and BNB (BEP-20)',
    src: '/assets/app-previews/deposit.jpg',
  },
  {
    id: 'withdraw',
    title: 'Crypto Payouts & Withdrawals',
    caption: 'Select payout network, wallet address, and quick balance percentages',
    src: '/assets/app-previews/withdraw.jpg',
  },
  {
    id: 'support',
    title: '24/7 Support Desk',
    caption: 'Real-time live agent messaging directly inside your trading terminal',
    src: '/assets/app-previews/support.jpg',
  },
  {
    id: 'kyc',
    title: 'Account & Identity Verification',
    caption: 'Streamlined verification flow unlocking deposits, live trading, and payouts',
    src: '/assets/app-previews/kyc.jpg',
  },
];

interface PlayStoreLandingPageProps {
  onContinueInBrowser: () => void;
  onNavigateAuth: (tab: 'signin' | 'signup') => void;
}

type PolicyModalType = 'privacy' | 'terms' | 'risk' | null;

export const PlayStoreLandingPage: React.FC<PlayStoreLandingPageProps> = ({
  onContinueInBrowser,
  onNavigateAuth,
}) => {
  const {
    isInstalled,
    isRelatedAppInstalled,
    isInstallable,
    isAndroid,
    isIOS,
    isDesktop,
    hasApk,
    hasNativeAppLinks,
    triggerInstall,
    launchApp,
  } = usePWA();
  const { isAuthenticated, setIsLiveChatOpen } = useTrading();

  const galleryRef = useRef<HTMLDivElement>(null);
  const [bannerError, setBannerError] = useState(false);
  const [iconError, setIconError] = useState(false);
  const [screenshotErrors, setScreenshotErrors] = useState<Record<string, boolean>>({});
  const [previewShot, setPreviewShot] = useState<AppScreenshotItem | null>(null);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activePolicyModal, setActivePolicyModal] = useState<PolicyModalType>(null);
  const [statsTooltipOpen, setStatsTooltipOpen] = useState(false);

  // Ratings & Reviews State (Database-backed)
  const [reviews, setReviews] = useState<PublicAppReviewItem[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [totalReviews, setTotalReviews] = useState(0);
  const [averageRating, setAverageRating] = useState(0);
  const [distribution, setDistribution] = useState<Record<1 | 2 | 3 | 4 | 5, number>>({
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  });
  const [hasMoreReviews, setHasMoreReviews] = useState(false);
  const [starFilter, setStarFilter] = useState<number | undefined>(undefined);
  const [userAlreadyReviewed, setUserAlreadyReviewed] = useState(false);

  // Review composer state
  const [showReviewComposer, setShowReviewComposer] = useState(false);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [votedReviewIds, setVotedReviewIds] = useState<Record<string, 'yes' | 'no'>>({});
  const [voteFeedback, setVoteFeedback] = useState<Record<string, string>>({});

  const appIsInstalled = isInstalled || isRelatedAppInstalled;

  const loadReviews = useCallback(
    async (pageNum = 1, append = false, rating?: number) => {
      if (!append) setReviewsLoading(true);
      try {
        const res = await reviewsApi.getReviews({
          page: pageNum,
          limit: 10,
          rating,
        });
        if (append) {
          setReviews((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            return [...prev, ...res.reviews.filter((item) => !seen.has(item.id))];
          });
        } else {
          setReviews(res.reviews);
        }
        setTotalReviews(res.totalReviews);
        setAverageRating(res.averageRating);
        setDistribution(res.distribution);
        setHasMoreReviews(res.hasMore);
        setUserAlreadyReviewed(res.userAlreadyReviewed);
      } finally {
        setReviewsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadReviews(1, false, starFilter);
  }, [loadReviews, starFilter]);

  const handlePrimaryAppAction = async () => {
    if (appIsInstalled) {
      launchApp();
      return;
    }
    if (isAndroid && hasApk) {
      const link = document.createElement('a');
      link.href = '/app.apk';
      link.download = 'CIBCMARKETS.apk';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    await triggerInstall();
  };

  const getPrimaryButtonLabel = (): string => {
    if (appIsInstalled) return 'OPEN';
    if (isDesktop) return 'DOWNLOAD APP';
    return 'DOWNLOAD';
  };

  const getDeviceAvailabilityText = (): string => {
    if (appIsInstalled) {
      return 'Application installed on this device — tap OPEN to launch directly';
    }
    if (isAndroid && hasApk) {
      return 'Android APK ready for direct download or browser Home Screen installation';
    }
    if (isDesktop) {
      return isInstallable
        ? 'Installable desktop web app (PWA) for Chrome & Edge, or continue in browser'
        : 'Available as an installable web app on Android, iOS, and Desktop browsers';
    }
    if (isIOS) {
      return 'Install via Safari Add to Home Screen or continue directly in your browser';
    }
    return 'Installable Progressive Web App (PWA) for Android, iOS & Desktop';
  };

  const scrollGallery = (dir: 'left' | 'right') => {
    const el = galleryRef.current;
    if (!el) return;
    const offset = dir === 'left' ? -280 : 280;
    el.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitMessage(null);
    const trimmed = newComment.trim();
    if (trimmed.length < 10) {
      setSubmitMessage({
        type: 'error',
        text: 'Please write at least 10 characters describing your experience.',
      });
      return;
    }
    setSubmitLoading(true);
    try {
      const res = await reviewsApi.submitReview(newRating, trimmed);
      if (!res.success) {
        setSubmitMessage({
          type: 'error',
          text: res.error || 'Unable to publish review.',
        });
        return;
      }
      setSubmitMessage({
        type: 'success',
        text: res.message || 'Your review has been published.',
      });
      setNewComment('');
      setShowReviewComposer(false);
      await loadReviews(1, false, starFilter);
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleVoteHelpful = async (reviewId: string, vote: 'yes' | 'no') => {
    if (votedReviewIds[reviewId]) return;
    const res = await reviewsApi.voteHelpful(reviewId, vote);
    if (res.success) {
      setVotedReviewIds((prev) => ({ ...prev, [reviewId]: vote }));
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                helpfulYes: res.helpfulYes ?? r.helpfulYes,
                helpfulNo: res.helpfulNo ?? r.helpfulNo,
              }
            : r
        )
      );
    } else if (res.error) {
      setVoteFeedback((prev) => ({ ...prev, [reviewId]: res.error! }));
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#222222] flex flex-col">
      {/* Compact Top Store Navigation Bar (3-Zone Top Bar Contract) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E0E0E0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <a
            href="/"
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#222222] whitespace-nowrap shrink-0"
          >
            <ExnessLogo size="sm" />
            <span>
              CIBC<span className="text-[#A81932]">MARKETS</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('about-app')}
              className="hover:text-[#222222] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('screenshots')}
              className="hover:text-[#222222] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Screenshots
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('ratings-reviews')}
              className="hover:text-[#222222] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reviews
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('data-safety')}
              className="hover:text-[#222222] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Data Safety
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('signin')}
              className="px-4 py-2 text-xs font-bold text-[#A81932] hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION A: LARGE APP BANNER */}
        <section className="bg-[#181214] relative overflow-hidden border-b border-[#E0E0E0]">
          <div className="max-w-5xl mx-auto relative">
            <div className="relative h-52 sm:h-72 lg:h-80 w-full overflow-hidden sm:rounded-b-3xl">
              {!bannerError ? (
                <img
                  src={heroTradingDeskImg}
                  alt="CIBCMARKETS multi-asset CFD and Forex trading banner"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#A81932] via-[#5E0E1D] to-[#181214]" />
              )}

              {/* Brand Crimson-to-Dark Contrast Scrim */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#181214]/90 via-[#5E0E1D]/65 to-[#181214]/45" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

              {/* Brand Banner Foreground */}
              <div className="absolute inset-0 flex flex-col justify-between p-5 sm:p-8 lg:p-10 text-white">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#A81932] border border-white/20 flex items-center justify-center shadow-md">
                    <ExnessLogo size="sm" variant="white" />
                  </div>
                  <span className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                    CIBCMARKETS
                  </span>
                </div>

                <div className="max-w-xl space-y-1.5">
                  <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
                    Multi-Asset Trading, Built for Mobile &amp; Web
                  </h2>
                  <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                    Forex pairs, Gold, Silver, Crude Oil, Crypto, Indices &amp; US Stock CFDs in one unified app.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STORE LISTING MAIN COLUMN */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
          {/* SECTION B: APPLICATION IDENTITY + SECTION C: STATS + SECTION D: PRIMARY CTA + PHASE 4: CONTINUE WITH BROWSER */}
          <section className="space-y-6">
            {/* B. Application Identity */}
            <div className="flex items-start gap-4 sm:gap-6">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border border-[#E0E0E0] bg-[#A81932] shadow-sm overflow-hidden shrink-0 flex items-center justify-center">
                {!iconError ? (
                  <img
                    src="/pwa-192x192.png"
                    alt="CIBCMARKETS application icon"
                    referrerPolicy="no-referrer"
                    onError={() => setIconError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ExnessLogo size="lg" variant="white" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight leading-tight">
                  {APP_LISTING_CONFIG.appName}
                </h1>
                <div>
                  <button
                    type="button"
                    onClick={() => scrollToSection('about-app')}
                    className="text-sm font-semibold text-[#A81932] hover:underline cursor-pointer"
                  >
                    {APP_LISTING_CONFIG.developerName}
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-slate-600">
                  {APP_LISTING_CONFIG.category}
                  <span aria-hidden="true" className="mx-1.5 text-slate-300">
                    ·
                  </span>
                  CFD &amp; Forex Trading Platform
                </p>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pt-0.5 max-w-2xl">
                  Trade 19 global markets with live quotes, TradingView charts, Practice Demo accounts, Copy Trading, and multi-network crypto funding.
                </p>
              </div>
            </div>

            {/* C. App Statistics (4 Evenly Spaced Columns) */}
            <div className="space-y-2">
              <div className="grid grid-cols-4 divide-x divide-[#E0E0E0] bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl py-3.5 px-2 text-center">
                <button
                  type="button"
                  onClick={() => scrollToSection('ratings-reviews')}
                  className="px-1.5 flex flex-col items-center justify-center gap-0.5 hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="flex items-center gap-1 text-sm sm:text-base font-extrabold text-[#222222] tabular-nums">
                    <span>{APP_LISTING_CONFIG.stats.ratingDisplay}</span>
                  </div>
                  <span className="text-[11px] text-slate-600 font-medium">Rating</span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('ratings-reviews')}
                  className="px-1.5 flex flex-col items-center justify-center gap-0.5 hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="text-sm sm:text-base font-extrabold text-[#222222] tabular-nums">
                    {APP_LISTING_CONFIG.stats.reviewsDisplay}
                  </div>
                  <span className="text-[11px] text-slate-600 font-medium flex items-center gap-1">
                    <span>Reviews</span>
                  </span>
                </button>

                <div className="px-1.5 flex flex-col items-center justify-center gap-0.5">
                  <div className="flex items-center gap-1 text-sm sm:text-base font-extrabold text-[#222222] tabular-nums">
                    <Download size={14} className="text-slate-600 hidden sm:inline" />
                    <span>{APP_LISTING_CONFIG.stats.downloadsDisplay}</span>
                  </div>
                  <span className="text-[11px] text-slate-600 font-medium">Downloads</span>
                </div>

                <div className="px-1.5 flex flex-col items-center justify-center gap-0.5">
                  <div className="flex items-center gap-1 text-sm sm:text-base font-extrabold text-[#222222] tabular-nums">
                    <HardDrive size={14} className="text-slate-600 hidden sm:inline" />
                    <span>{APP_LISTING_CONFIG.stats.appSizeDisplay}</span>
                  </div>
                  <span className="text-[11px] text-slate-600 font-medium">App Size</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-[11px] text-slate-500">
                  Promotional listing summary figures; live user reviews stored in the platform database appear below.
                </p>
                <button
                  type="button"
                  onClick={() => setStatsTooltipOpen((prev) => !prev)}
                  className="text-slate-400 hover:text-slate-700 p-1 shrink-0 cursor-pointer"
                  aria-label="Listing statistics info"
                  title="About listing statistics"
                >
                  <Info size={14} />
                </button>
              </div>
              {statsTooltipOpen && (
                <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E0E0E0] text-xs text-slate-600 leading-relaxed">
                  The summary counters above (4.8★, 378, 500K+, 15 MB) are promotional display metrics supplied for this app listing. Verified user reviews submitted by registered CIBCMARKETS clients are tracked separately in the Ratings &amp; Reviews section below ({totalReviews} database {totalReviews === 1 ? 'review' : 'reviews'} recorded).
                </div>
              )}
            </div>

            {/* D. Main Download / Open Button + Phase 4: Continue with Browser */}
            <div className="max-w-md mx-auto sm:mx-0 sm:max-w-lg space-y-3 pt-1">
              <button
                type="button"
                onClick={handlePrimaryAppAction}
                className="w-full min-h-[48px] px-6 py-3 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white font-bold text-sm sm:text-base tracking-wide shadow-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
              >
                {appIsInstalled ? (
                  <>
                    <ExternalLink size={18} />
                    <span>OPEN</span>
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    <span>{getPrimaryButtonLabel()}</span>
                  </>
                )}
              </button>

              {/* Phase 4: Smaller Centered Secondary Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onContinueInBrowser}
                  className="min-h-[40px] px-5 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-300 text-xs sm:text-sm font-semibold text-[#222222] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Globe size={14} className="text-slate-600" />
                  <span>Continue with Browser</span>
                </button>
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-600 pt-1">
                <MonitorSmartphone size={16} className="text-slate-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p>{getDeviceAvailabilityText()}</p>
                  {!hasApk && !hasNativeAppLinks && (
                    <p className="text-[11px] text-slate-500">
                      Delivered today as a full-featured installable web application (PWA).
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          <hr className="border-[#E0E0E0]" />

          {/* PHASE 5: ABOUT THIS APP */}
          <section id="about-app" className="space-y-4 scroll-mt-20">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#222222] tracking-tight">
                About this app
              </h2>
              <button
                type="button"
                onClick={() => setAboutExpanded((prev) => !prev)}
                className="text-xs font-semibold text-[#0B57D0] hover:underline flex items-center gap-1 cursor-pointer min-h-[40px] px-2"
              >
                <span>{aboutExpanded ? 'Show less' : 'Read full details'}</span>
                <ChevronRight
                  size={15}
                  className={`transition-transform ${aboutExpanded ? 'rotate-90' : ''}`}
                />
              </button>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
              CIBCMARKETS provides access to multi-asset CFD and Forex trading across 19 live instruments from a single synchronized interface. Open and manage Real or $10,000 Practice Demo accounts, monitor real-time bid/ask spreads, analyze price action on interactive TradingView charts across 8 timeframes, and fund or withdraw across five major cryptocurrency networks.
            </p>

            {/* Concise Verified Feature Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
              <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] space-y-1">
                <h3 className="text-sm font-bold text-[#222222]">Live Multi-Asset Markets</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  8 Forex pairs, Gold, Silver, Crude Oil, Bitcoin, Ethereum, USTEC Index, and 5 US Stocks (AAPL, NVDA, AMD, BEKE, LI).
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] space-y-1">
                <h3 className="text-sm font-bold text-[#222222]">Charts &amp; Order Controls</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  TradingView charting from 1m to 1W, instant market execution, Limit/Stop pending orders, and Stop Loss / Take Profit controls.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] space-y-1">
                <h3 className="text-sm font-bold text-[#222222]">Practice Demo &amp; Real Wallets</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Switch seamlessly between your live trading wallet and $10,000 virtual demo environment with internal wallet transfers.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] space-y-1">
                <h3 className="text-sm font-bold text-[#222222]">Crypto Funding &amp; Payouts</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Supports Bitcoin (BTC), Tether (USDT TRC-20), Ethereum (ERC-20), Solana (SOL), and BNB Smart Chain (BEP-20).
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] space-y-1">
                <h3 className="text-sm font-bold text-[#222222]">Copy Trading &amp; Insights</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Browse 123 strategy manager profiles with manager-authorized copy codes alongside an economic calendar and trading analytics.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] space-y-1">
                <h3 className="text-sm font-bold text-[#222222]">KYC &amp; 24/7 Live Support</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Built-in identity verification, negative balance protection, 2% referral program, and real-time support agent chat.
                </p>
              </div>
            </div>

            {aboutExpanded && (
              <div className="p-5 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Offered by</span>
                  <span className="font-bold text-[#222222]">{APP_LISTING_CONFIG.developerName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Version</span>
                  <span className="font-bold text-[#222222] tabular-nums">{APP_LISTING_CONFIG.version}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Updated</span>
                  <span className="font-bold text-[#222222]">{APP_LISTING_CONFIG.updatedLabel}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Registration</span>
                  <span className="font-bold text-[#222222] tabular-nums">No. {APP_LISTING_CONFIG.registrationNumber}</span>
                </div>
              </div>
            )}
          </section>

          <hr className="border-[#E0E0E0]" />

          {/* PHASE 6: APP SCREENSHOTS AND PREVIEW GALLERY */}
          <section id="screenshots" className="space-y-4 scroll-mt-20">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#222222] tracking-tight">
                  App Screenshots &amp; Preview
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Actual mobile screens captured from the CIBCMARKETS application
                </p>
              </div>

              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollGallery('left')}
                  aria-label="Scroll screenshots left"
                  className="w-10 h-10 rounded-full border border-[#E0E0E0] bg-white hover:bg-slate-50 flex items-center justify-center text-[#222222] cursor-pointer"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollGallery('right')}
                  aria-label="Scroll screenshots right"
                  className="w-10 h-10 rounded-full border border-[#E0E0E0] bg-white hover:bg-slate-50 flex items-center justify-center text-[#222222] cursor-pointer"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            <div
              ref={galleryRef}
              className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar"
            >
              {APP_SCREENSHOTS.map((shot) => (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setPreviewShot(shot)}
                  className="snap-start shrink-0 w-52 sm:w-56 text-left group cursor-pointer focus:outline-none"
                >
                  <div className="rounded-[24px] border-[4px] border-[#222222] bg-[#F8F9FA] overflow-hidden shadow-sm group-hover:shadow-md transition-shadow aspect-[9/17] relative">
                    {!screenshotErrors[shot.id] ? (
                      <img
                        src={shot.src}
                        alt={`CIBCMARKETS mobile screen: ${shot.title}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setScreenshotErrors((prev) => ({ ...prev, [shot.id]: true }))
                        }
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-b from-[#A81932]/10 to-slate-100">
                        <Smartphone size={28} className="text-[#A81932] mb-2" />
                        <span className="text-xs font-bold text-[#222222]">{shot.title}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-2.5 px-1">
                    <div className="text-xs font-bold text-[#222222] truncate">{shot.title}</div>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug mt-0.5">
                      {shot.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <hr className="border-[#E0E0E0]" />

          {/* PHASE 7: RATINGS AND REVIEWS (PERMANENT DATABASE + ANTI-SPAM) */}
          <section id="ratings-reviews" className="space-y-6 scroll-mt-20">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#222222] tracking-tight">
                  Ratings and reviews
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verified user reviews stored permanently in our database
                </p>
              </div>

              {isAuthenticated ? (
                userAlreadyReviewed ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 size={15} />
                    <span>You submitted a verified review</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowReviewComposer((prev) => !prev)}
                    className="px-4 py-2 rounded-full bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
                  >
                    {showReviewComposer ? 'Close Form' : 'Write a Review'}
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signin')}
                  className="px-4 py-2 rounded-full border border-[#E0E0E0] bg-white hover:bg-slate-50 text-[#222222] text-xs font-semibold transition-colors cursor-pointer min-h-[40px]"
                >
                  Sign In to Write a Review
                </button>
              )}
            </div>

            {/* Summary Block: Big Score + 5-Star Distribution */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-5">
              <div className="md:col-span-4 flex flex-col justify-center space-y-1">
                <div className="text-4xl sm:text-5xl font-extrabold text-[#222222] tabular-nums tracking-tight">
                  {totalReviews > 0 ? averageRating.toFixed(1) : '—'}
                </div>
                <div className="flex items-center gap-1 text-[#0B57D0]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={16}
                      className={
                        totalReviews > 0 && n <= Math.round(averageRating)
                          ? 'fill-[#0B57D0] text-[#0B57D0]'
                          : 'text-slate-300'
                      }
                    />
                  ))}
                </div>
                <p className="text-xs text-slate-600 tabular-nums pt-1">
                  {totalReviews} verified {totalReviews === 1 ? 'review' : 'reviews'} in database
                </p>
                <p className="text-[11px] text-slate-500">
                  Promotional summary badge: {APP_LISTING_CONFIG.stats.ratingDisplay} ({APP_LISTING_CONFIG.stats.reviewsDisplay})
                </p>
              </div>

              <div className="md:col-span-8 space-y-1.5">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = distribution[star] || 0;
                  const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => {
                        setReviewsPage(1);
                        setStarFilter((prev) => (prev === star ? undefined : star));
                      }}
                      className="w-full flex items-center gap-3 text-xs group cursor-pointer py-0.5"
                    >
                      <span className="w-6 text-left font-bold text-[#222222] tabular-nums">
                        {star}★
                      </span>
                      <div className="flex-1 h-2.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0B57D0] rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-right text-[11px] text-slate-600 tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Star Filter Row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setReviewsPage(1);
                  setStarFilter(undefined);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer min-h-[36px] ${
                  starFilter === undefined
                    ? 'bg-[#0B57D0] text-white border-[#0B57D0]'
                    : 'bg-white text-slate-700 border-[#E0E0E0] hover:bg-slate-50'
                }`}
              >
                All ratings
              </button>
              {[5, 4, 3, 2, 1].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setReviewsPage(1);
                    setStarFilter(s);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer min-h-[36px] tabular-nums ${
                    starFilter === s
                      ? 'bg-[#0B57D0] text-white border-[#0B57D0]'
                      : 'bg-white text-slate-700 border-[#E0E0E0] hover:bg-slate-50'
                  }`}
                >
                  {s} ★
                </button>
              ))}
            </div>

            {/* Authenticated Review Submission Composer */}
            {showReviewComposer && isAuthenticated && !userAlreadyReviewed && (
              <form
                onSubmit={handleSubmitReview}
                className="p-5 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#222222]">Rate Your Experience</h3>
                  <span className="text-[11px] text-slate-500">One review per registered account</span>
                </div>

                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNewRating(star)}
                      className="p-1.5 cursor-pointer"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        size={24}
                        className={
                          star <= newRating ? 'fill-[#0B57D0] text-[#0B57D0]' : 'text-slate-300'
                        }
                      />
                    </button>
                  ))}
                  <span className="text-xs font-semibold text-slate-600 ml-2 tabular-nums">
                    {newRating} / 5
                  </span>
                </div>

                <div>
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    rows={3}
                    maxLength={600}
                    placeholder="Share your real experience with charts, execution, demo mode, or crypto funding (10–600 characters)..."
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                    <span>No links or spam permitted</span>
                    <span className="tabular-nums">{newComment.length}/600</span>
                  </div>
                </div>

                {submitMessage && (
                  <div
                    className={`p-3 rounded-xl text-xs font-semibold ${
                      submitMessage.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {submitMessage.text}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReviewComposer(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitLoading}
                    className="px-5 py-2 rounded-xl bg-[#0B57D0] hover:bg-[#0842A0] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {submitLoading ? 'Submitting...' : 'Publish Review'}
                  </button>
                </div>
              </form>
            )}

            {/* Individual Reviews List (Supports 50+ via Pagination) */}
            {reviewsLoading ? (
              <div className="p-6 rounded-2xl border border-[#E0E0E0] text-center text-xs text-slate-500">
                Loading verified user reviews...
              </div>
            ) : reviews.length === 0 ? (
              <div className="p-6 rounded-2xl border border-[#E0E0E0] bg-[#F8F9FA] text-center space-y-2">
                <p className="text-sm font-bold text-[#222222]">
                  {starFilter
                    ? `No verified ${starFilter}-star reviews yet`
                    : 'No verified community reviews submitted yet'}
                </p>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  Only authentic reviews from signed-in CIBCMARKETS account holders appear here. Sign in or create an account to publish the first verified review.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => {
                  const formattedDate = (() => {
                    try {
                      return new Date(rev.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      });
                    } catch {
                      return rev.createdAt.slice(0, 10);
                    }
                  })();

                  return (
                    <article
                      key={rev.id}
                      className="p-4 sm:p-5 rounded-2xl border border-[#E0E0E0] bg-white space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#A81932] text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {rev.authorName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#222222] truncate">
                              {rev.authorName}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                              <span>{formattedDate}</span>
                              {rev.verifiedUser && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-emerald-700 font-semibold">
                                    Verified Client
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              size={14}
                              className={
                                s <= rev.rating
                                  ? 'fill-[#0B57D0] text-[#0B57D0]'
                                  : 'text-slate-300'
                              }
                            />
                          ))}
                        </div>
                      </div>

                      <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-slate-500">Was this review helpful?</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleVoteHelpful(rev.id, 'yes')}
                            disabled={Boolean(votedReviewIds[rev.id])}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                              votedReviewIds[rev.id] === 'yes'
                                ? 'border-[#0B57D0] bg-blue-50 text-[#0B57D0]'
                                : 'border-[#E0E0E0] text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <ThumbsUp size={12} />
                            <span>Yes</span>
                            <span className="tabular-nums text-slate-500">({rev.helpfulYes})</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleVoteHelpful(rev.id, 'no')}
                            disabled={Boolean(votedReviewIds[rev.id])}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                              votedReviewIds[rev.id] === 'no'
                                ? 'border-[#0B57D0] bg-blue-50 text-[#0B57D0]'
                                : 'border-[#E0E0E0] text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <ThumbsDown size={12} />
                            <span>No</span>
                            <span className="tabular-nums text-slate-500">({rev.helpfulNo})</span>
                          </button>
                        </div>
                      </div>

                      {voteFeedback[rev.id] && (
                        <p className="text-[11px] text-slate-500">{voteFeedback[rev.id]}</p>
                      )}
                    </article>
                  );
                })}

                {hasMoreReviews && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nextPage = reviewsPage + 1;
                        setReviewsPage(nextPage);
                        loadReviews(nextPage, true, starFilter);
                      }}
                      className="px-6 py-2.5 rounded-full border border-[#E0E0E0] bg-white hover:bg-slate-50 text-xs font-bold text-[#0B57D0] cursor-pointer min-h-[40px]"
                    >
                      See more reviews
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          <hr className="border-[#E0E0E0]" />

          {/* PHASE 8: DATA SAFETY SECTION */}
          <section id="data-safety" className="space-y-4 scroll-mt-20">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#222222] tracking-tight">
                Data safety
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
                Transparency summary based on CIBCMARKETS&apos;s verified data handling, storage, and client privacy disclosures.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E0E0E0] bg-[#F8F9FA] divide-y divide-[#E0E0E0]">
              <div className="p-4 sm:p-5 flex items-start gap-3.5">
                <Database size={18} className="text-[#A81932] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#222222]">Information collected &amp; stored</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Account registration collects your full legal name, email address, phone number, country/region, and optional referral code. Trading activity, wallet ledger transactions, KYC verification statuses, support chat messages, and submitted app reviews are stored in application server persistence and Firebase Firestore.
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex items-start gap-3.5">
                <Globe size={18} className="text-[#A81932] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#222222]">Third-party data &amp; service interactions</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Live price quotes are retrieved from external market data feeds (Yahoo Finance and Binance). Embedded market charts are rendered via TradingView widgets. Account personal information is not sold to third-party advertisers.
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex items-start gap-3.5">
                <Lock size={18} className="text-[#A81932] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#222222]">Account security practices</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Account passwords are salted and hashed server-side using scrypt, sessions are authenticated via signed JWT bearer tokens, and connections use HTTPS in deployed environments.
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex items-start gap-3.5">
                <Trash2 size={18} className="text-[#A81932] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#222222]">Data deletion &amp; support contact</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    You can request account closure or data removal at any time through our 24/7 Live Support Chat or Support Ticket system.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setActivePolicyModal('privacy')}
                      className="text-[#0B57D0] hover:underline cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePolicyModal('terms')}
                      className="text-[#0B57D0] hover:underline cursor-pointer"
                    >
                      Terms &amp; Conditions
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePolicyModal('risk')}
                      className="text-[#0B57D0] hover:underline cursor-pointer"
                    >
                      Risk Disclosure
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLiveChatOpen(true)}
                      className="inline-flex items-center gap-1 text-[#A81932] hover:underline cursor-pointer"
                    >
                      <MessageSquare size={13} />
                      <span>Contact Support Desk</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="bg-[#222222] text-slate-300 border-t border-black/10 mt-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ExnessLogo size="sm" variant="white" />
              <span className="text-sm font-extrabold text-white tracking-tight">
                CIBCMARKETS
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <button
                type="button"
                onClick={onContinueInBrowser}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Continue with Browser
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth('signin')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth('signup')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => setActivePolicyModal('privacy')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setActivePolicyModal('risk')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Risk Warning
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            CIBCMARKETS (SC) Ltd is a Securities Dealer registered under company registration number 8423606-1 and authorized by the Financial Services Authority (FSA). Risk Warning: CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. Consider whether you understand how CFDs work before trading.
          </p>

          <div className="text-[11px] text-slate-500">
            © 2026 CIBCMARKETS Global. All rights reserved.
          </div>
        </div>
      </footer>

      {/* Screenshot Lightbox Modal */}
      {previewShot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setPreviewShot(null)}
        >
          <div
            className="bg-white rounded-3xl p-4 sm:p-5 max-w-sm w-full space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#222222]">{previewShot.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewShot(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Close screenshot preview"
              >
                <X size={18} />
              </button>
            </div>
            <div className="rounded-2xl border border-[#E0E0E0] overflow-hidden bg-[#F8F9FA] max-h-[70vh]">
              <img
                src={previewShot.src}
                alt={previewShot.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain max-h-[68vh]"
              />
            </div>
            <p className="text-xs text-slate-600">{previewShot.caption}</p>
          </div>
        </div>
      )}

      {/* Privacy / Terms / Risk Modals */}
      {activePolicyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setActivePolicyModal(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl border border-[#E0E0E0] text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={17} className="text-[#A81932]" />
                <h3 className="text-sm font-bold text-[#222222]">
                  {activePolicyModal === 'privacy' && 'Privacy Policy'}
                  {activePolicyModal === 'terms' && 'Terms & Conditions'}
                  {activePolicyModal === 'risk' && 'Risk Disclosure'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Close document"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5 text-slate-600 leading-relaxed max-h-72 overflow-y-auto pr-1">
              {activePolicyModal === 'privacy' && (
                <>
                  <p>
                    CIBCMARKETS collects account registration details (name, email, phone number, country), KYC verification selections, trading ledger records, support messages, and user-submitted reviews strictly to operate client accounts and platform services.
                  </p>
                  <p>
                    Passwords are salted and hashed with scrypt on the server. Data is stored in server storage and Firebase Firestore. To request account or personal data deletion, contact Support via Live Chat or Support Tickets inside the platform.
                  </p>
                </>
              )}
              {activePolicyModal === 'terms' && (
                <>
                  <p>
                    <strong>CIBCMARKETS (SC) Ltd</strong> (Registration No. 8423606-1, FSA authorized) provides multi-asset CFD and Forex trading, Practice Demo accounts, Copy Trading tools, and crypto funding gateways.
                  </p>
                  <p>
                    Live trading, crypto deposits, and withdrawals require identity verification. Promotional offers are subject to published eligibility and account verification requirements.
                  </p>
                </>
              )}
              {activePolicyModal === 'risk' && (
                <>
                  <p>
                    CFDs are complex leveraged instruments and carry a high risk of losing money rapidly. Negative Balance Protection is enabled on client trading accounts, and Practice Demo mode provides a $10,000 virtual balance for risk-free strategy evaluation.
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActivePolicyModal(null)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
