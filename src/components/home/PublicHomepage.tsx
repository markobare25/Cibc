import React, { useMemo, useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { usePWA } from '../../context/PWAContext';
import { ExnessLogo } from '../common/ExnessLogo';
import { InstrumentIcon } from '../common/InstrumentIcon';
import { MiniSparkline } from '../common/MiniSparkline';
import { CRYPTO_PAYMENT_METHODS } from '../../data/cryptoPaymentMethods';
import { getMarketSessionInfo } from '../../utils/marketHours';
import heroTradingDeskImg from '../../assets/images/hero_trading_desk_1797157596583.jpg';
import promoDepositVisualImg from '../../assets/images/promo_deposit_visual_1797157595891.jpg';
import aboutCibcArchitectureImg from '../../assets/images/about_cibc_architecture_1797157595732.jpg';
import marketsGlobalExchangeImg from '../../assets/images/markets_global_exchange_1797157598784.jpg';
import {
  ArrowRight,
  BarChart3,
  CandlestickChart,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Gift,
  Globe,
  Headphones,
  Layers,
  Lock,
  Menu,
  MessageSquare,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';

interface PublicHomepageProps {
  onNavigateAuth: (tab: 'signin' | 'signup') => void;
  onOpenAppListing?: () => void;
}

type MarketFilter = 'all' | 'forex' | 'commodities' | 'crypto' | 'indices' | 'stocks';
type LegalDocType = 'privacy' | 'terms' | 'risk' | 'promo' | null;

const LANGUAGES = ['English', 'Español', 'Français', 'Deutsch', 'العربية', '日本語'] as const;

const HERO_TRANSLATIONS: Record<
  string,
  {
    heroTitle: string;
    heroSubtitle: string;
    createBtn: string;
    signInBtn: string;
    promoHeadline: string;
    promoCta: string;
  }
> = {
  English: {
    heroTitle: 'Multi-Asset CFD & Forex Trading Built for Real-Time Execution',
    heroSubtitle:
      'Access live Forex pairs, Gold, Silver, Crude Oil, Cryptocurrencies, US Indices, and Global Stocks from one unified trading terminal—complete with TradingView charting, Practice Demo mode, Copy Trading, and multi-network crypto funding.',
    createBtn: 'CREATE YOUR ACCOUNT',
    signInBtn: 'SIGN IN',
    promoHeadline: 'CLAIM YOUR FIRST 50% DEPOSIT OFFER!',
    promoCta: 'CLAIM YOUR 50% OFFER',
  },
  Español: {
    heroTitle: 'Trading Multiactivo de CFD y Forex con Ejecución en Tiempo Real',
    heroSubtitle:
      'Acceda a pares Forex, Oro, Plata, Petróleo, Criptomonedas, Índices y Acciones desde un terminal unificado con gráficos TradingView, cuenta Demo, Copy Trading y depósitos cripto.',
    createBtn: 'CREAR TU CUENTA',
    signInBtn: 'INICIAR SESIÓN',
    promoHeadline: '¡RECLAMA TU OFERTA DEL 50% EN TU PRIMER DEPÓSITO!',
    promoCta: 'RECLAMAR OFERTA DEL 50%',
  },
  Français: {
    heroTitle: 'Trading CFD et Forex Multi-Actifs avec Exécution en Temps Réel',
    heroSubtitle:
      'Accédez aux paires Forex, Or, Argent, Pétrole, Cryptomonnaies, Indices et Actions sur une plateforme unifiée avec graphiques TradingView, compte Démo et Copy Trading.',
    createBtn: 'CRÉER VOTRE COMPTE',
    signInBtn: 'SE CONNECTER',
    promoHeadline: 'RÉCLAMEZ VOTRE OFFRE DE 50 % SUR PREMIER DÉPÔT !',
    promoCta: 'RÉCLAMER L’OFFRE 50 %',
  },
  Deutsch: {
    heroTitle: 'Multi-Asset CFD- & Forex-Handel mit Echtzeit-Ausführung',
    heroSubtitle:
      'Handeln Sie Devisen, Gold, Silber, Rohöl, Kryptowährungen, Indizes und Aktien auf einer Plattform mit TradingView-Charts, Demokonto und Copy Trading.',
    createBtn: 'KONTO ERÖFFNEN',
    signInBtn: 'ANMELDEN',
    promoHeadline: 'SICHERN SIE SICH IHR 50-%-ERSTEINZAHLUNGSANGEBOT!',
    promoCta: '50-%-ANGEBOT SICHERN',
  },
  العربية: {
    heroTitle: 'تداول عقود الفروقات والفوركس متعدد الأصول بتنفيذ فوري',
    heroSubtitle:
      'تداول أزواج العملات والذهب والفضة والنفط والعملات الرقمية والمؤشرات والأسهم عبر منصة موحدة مع رسوم TradingView وحساب تجريبي ونسخ الصفقات.',
    createBtn: 'أنشئ حسابك',
    signInBtn: 'تسجيل الدخول',
    promoHeadline: 'احصل على عرض الإيداع الأول بنسبة 50%!',
    promoCta: 'اطلب عرض 50%',
  },
  日本語: {
    heroTitle: 'リアルタイム約定を備えたマルチアセットCFD・FX取引',
    heroSubtitle:
      'FX通貨ペア、ゴールド、シルバー、原油、暗号資産、株価指数、米国株をTradingViewチャート、デモ口座、コピートレードと共に単一プラットフォームで取引できます。',
    createBtn: '口座を開設する',
    signInBtn: 'サインイン',
    promoHeadline: '初回入金50%オファーを受け取ろう！',
    promoCta: '50%オファーを請求する',
  },
};

export const PublicHomepage: React.FC<PublicHomepageProps> = ({
  onNavigateAuth,
  onOpenAppListing,
}) => {
  const { instruments, setIsLiveChatOpen, feedStatus } = useTrading();
  const { triggerInstall, isInstalled } = usePWA();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState<string>('English');
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('all');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const copy = HERO_TRANSLATIONS[selectedLang] || HERO_TRANSLATIONS.English;

  const filteredInstruments = useMemo(() => {
    if (marketFilter === 'all') return instruments;
    return instruments.filter((inst) => inst.category === marketFilter);
  }, [instruments, marketFilter]);

  const highlightTickers = useMemo(() => {
    const preferred = ['BTC', 'XAU/USD', 'EUR/USD', 'USTEC'];
    return preferred
      .map((sym) => instruments.find((i) => i.symbol === sym))
      .filter((i): i is NonNullable<typeof i> => Boolean(i));
  }, [instruments]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navItems = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About Us' },
    { id: 'services', label: 'Trading Services' },
    { id: 'markets', label: 'Markets' },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'contact', label: 'Contact Us' },
  ];

  const tradingServices = [
    {
      index: '01',
      title: 'Live CFD & Forex Execution',
      description:
        'Execute Market, Limit, and Stop orders across 19 instruments with configurable Stop Loss (SL), Take Profit (TP), and real-time margin calculation.',
      icon: CandlestickChart,
      ctaLabel: 'Open Trading Account',
      action: () => onNavigateAuth('signup'),
    },
    {
      index: '02',
      title: 'Practice Demo Account',
      description:
        'Switch between Live and Practice Demo mode anytime. Start with $10,000 in virtual demo funds and top up virtual balance inside your account.',
      icon: SlidersHorizontal,
      ctaLabel: 'Try Demo Mode',
      action: () => onNavigateAuth('signup'),
    },
    {
      index: '03',
      title: 'Copy Trading Hub',
      description:
        'Browse 123 strategy managers with 3-month performance data, risk scores, and max drawdown metrics. Apply for or enter manager-issued copy codes.',
      icon: Copy,
      ctaLabel: 'Explore Copy Trading',
      action: () => onNavigateAuth('signup'),
    },
    {
      index: '04',
      title: 'Multi-Network Crypto Funding',
      description:
        'Fund your account and request payouts across Bitcoin (BTC), USDT (TRC-20), Ethereum (ERC-20), Solana (SOL), and BNB Smart Chain (BEP-20).',
      icon: Wallet,
      ctaLabel: 'View Funding Process',
      action: () => scrollToSection('how-it-works'),
    },
    {
      index: '05',
      title: 'Market Insights & Signals',
      description:
        'Monitor Top Movers, technical trading signals with pivot, support, and target levels, and an integrated Economic Calendar.',
      icon: TrendingUp,
      ctaLabel: 'Access Insights',
      action: () => onNavigateAuth('signin'),
    },
    {
      index: '06',
      title: 'Performance Analytics Ledger',
      description:
        'Track net realized P/L, win rate, total lot volume, cumulative equity curve, and complete closed-order history across accounts.',
      icon: BarChart3,
      ctaLabel: 'View Analytics',
      action: () => onNavigateAuth('signin'),
    },
  ];

  const platformBenefits = [
    {
      title: 'Interactive TradingView Charting',
      detail:
        'Analyze live prices across 8 timeframes (1m, 5m, 15m, 30m, 1H, 4H, 1D, 1W) directly inside every instrument screen.',
      icon: CandlestickChart,
    },
    {
      title: 'Flexible Dynamic Leverage',
      detail:
        'Configure account leverage from 1:100, 1:500, 1:1000, or 1:2000, with 1:Unlimited available for eligible Pro accounts.',
      icon: Layers,
    },
    {
      title: 'Negative Balance Protection',
      detail:
        'Enabled across accounts alongside Swap-Free qualification and segregated multi-wallet architecture (Trading, Funding, Investment).',
      icon: ShieldCheck,
    },
    {
      title: '19 Verified Instruments Across 5 Classes',
      detail:
        'Trade 8 Forex pairs, 3 Commodities (Gold, Silver, Crude Oil), 2 Cryptocurrencies (24/7), US Tech 100 Index, and 5 US-listed Stocks.',
      icon: Globe,
    },
    {
      title: 'Unified Web & Mobile App (PWA)',
      detail:
        'Run the full platform in any modern desktop or mobile browser, or install it directly as a standalone web application.',
      icon: Download,
    },
    {
      title: 'Dedicated Client Support',
      detail:
        'Reach the CIBCMARKETS support team directly via real-time LiveChat or structured Support Hub inquiry tickets.',
      icon: Headphones,
    },
  ];

  const howItWorksSteps = [
    {
      step: '01',
      title: 'CREATE AN ACCOUNT',
      description: 'Register using the available registration process with your legal name, email, country, and phone number.',
    },
    {
      step: '02',
      title: 'ACCESS YOUR ACCOUNT',
      description: 'Sign in with your credentials and explore the unified dashboard, wallets, and Practice Demo mode.',
    },
    {
      step: '03',
      title: 'EXPLORE THE SERVICES',
      description: 'Review live market quotes, TradingView charts, Insights signals, Performance analytics, and Copy Trading.',
    },
    {
      step: '04',
      title: 'FUND YOUR ACCOUNT',
      description: 'Complete identity verification, follow the supported crypto deposit process, and review the promotional terms.',
    },
    {
      step: '05',
      title: 'START USING THE PLATFORM',
      description: 'Execute market or pending orders, manage open positions with SL/TP, or allocate funds across wallets.',
    },
  ];

  const platformFeatures = [
    {
      title: 'Real & Demo Mode Switcher',
      description: 'Toggle instantaneously between live trading accounts and virtual Practice Demo trading with customizable virtual funds.',
      cta: 'Create Account',
      onClick: () => onNavigateAuth('signup'),
    },
    {
      title: 'Internal Wallet Transfers',
      description: 'Move USD balances seamlessly between your Trading Account, Funding Wallet, and Copy Trading Investment Wallet.',
      cta: 'Sign In to Manage',
      onClick: () => onNavigateAuth('signin'),
    },
    {
      title: 'Identity Verification (KYC)',
      description: 'Verify your identity using a National ID, Driving Licence, or International Passport to unlock live deposits and withdrawals.',
      cta: 'Get Started',
      onClick: () => onNavigateAuth('signup'),
    },
    {
      title: 'Affiliate & Referral Tracking',
      description: 'Access your personal referral code and shareable link inside Profile to earn up to 2% referral commission.',
      cta: 'Join Platform',
      onClick: () => onNavigateAuth('signup'),
    },
    {
      title: 'Real-Time LiveChat Support',
      description: 'Connect with a CIBCMARKETS support specialist right from the homepage or inside your dashboard at any time.',
      cta: 'Open LiveChat',
      onClick: () => setIsLiveChatOpen(true),
    },
    {
      title: 'Installable Mobile Experience',
      description: isInstalled
        ? 'Platform is installed on your device for instant standalone access.'
        : 'Install CIBCMARKETS as a Progressive Web App on Android, iOS, or desktop.',
      cta: isInstalled ? 'Open Account' : 'Install App',
      onClick: () => (isInstalled ? onNavigateAuth('signin') : triggerInstall()),
    },
  ];

  const faqs = [
    {
      q: 'What is CIBCMARKETS?',
      a: 'CIBCMARKETS (operated by CIBCMARKETS (SC) Ltd, Reg. No. 8423606-1, authorized by the Financial Services Authority) is a multi-asset CFD and Forex trading platform providing live market quotes, TradingView charting, Practice Demo mode, Copy Trading, market insights, and multi-wallet account management.',
    },
    {
      q: 'How do I create an account?',
      a: 'Click "Create Account" or "Claim Your 50% Offer" anywhere on this page to open the registration form. Enter your full legal name, email address, country/region, phone number, and password, accept the Terms & Conditions and Privacy Policy, and submit to access your account.',
    },
    {
      q: 'How do I sign in?',
      a: 'Click "Sign In" in the top navigation bar or hero section to open the login screen, enter your registered email address and password, and access your trading dashboard. Password reset assistance is also available directly on the sign-in page.',
    },
    {
      q: 'What trading services are available?',
      a: 'CIBCMARKETS supports live Market, Limit, and Stop orders across 19 instruments (Forex, Commodities, Cryptocurrencies, Indices, and US Stocks), Practice Demo trading, a Copy Trading Hub with 123 strategy managers, Market Insights & Economic Calendar, and Performance Analytics.',
    },
    {
      q: 'How do deposits work?',
      a: 'After signing in and completing identity verification, open the Deposit modal from your Accounts dashboard. Select one of the 5 supported cryptocurrency networks (Bitcoin BTC, USDT TRC-20, Ethereum ERC-20, Solana SOL, or BNB Smart Chain BEP-20), copy the displayed wallet address, and send funds on the matching network.',
    },
    {
      q: 'How can I claim the 50% first-deposit offer?',
      a: 'Click "CLAIM YOUR 50% OFFER" to register a new CIBCMARKETS account. Once signed in, review the available promotional offer details in your Profile Bonuses section before making a qualifying first deposit. No promotional credit is applied automatically prior to meeting the published eligibility criteria.',
    },
    {
      q: 'What are the promotional conditions?',
      a: 'The 50% first-deposit promotional offer applies to eligible new accounts making a qualifying first deposit and is subject to the published promotional terms. Exact eligibility criteria, minimum deposit thresholds, maximum bonus limits, and withdrawal conditions are governed strictly by the official promotional terms disclosed in your account area.',
    },
    {
      q: 'How do withdrawals work?',
      a: 'Withdrawals are available on verified live accounts through the Crypto Withdrawal workflow. Select your payout network (BTC, USDT TRC-20, ETH ERC-20, SOL, or BNB BEP-20), provide a matching destination wallet address, specify an amount within your available free margin, and submit. Demo virtual balances cannot be withdrawn.',
    },
    {
      q: 'How can I contact support?',
      a: 'You can reach CIBCMARKETS Customer Support immediately via the LiveChat button at the bottom-right corner of the screen—even before signing in—or submit a structured inquiry ticket through the Support Hub once logged into your account.',
    },
  ];

  const categoryTabs: Array<{ key: MarketFilter; label: string }> = [
    { key: 'all', label: 'All Markets (19)' },
    { key: 'forex', label: 'Forex (8)' },
    { key: 'commodities', label: 'Commodities (3)' },
    { key: 'crypto', label: 'Crypto (2)' },
    { key: 'indices', label: 'Indices (1)' },
    { key: 'stocks', label: 'Stocks (5)' },
  ];

  return (
    <div id="home" className="min-h-screen bg-[#FFFFFF] text-[#222222] flex flex-col">
      {/* A. HEADER / NAVIGATION */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E0E0E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark (Single line, clean) */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('home');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A81932] rounded-lg"
          >
            <ExnessLogo size="md" />
            <span className="text-lg sm:text-xl font-black tracking-tight text-[#222222]">
              CIBC<span className="text-[#A81932]">MARKETS</span>
            </span>
          </a>

          {/* Zone 2: Primary Desktop Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600"
          >
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="hover:text-[#A81932] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#A81932]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Language Selector + Sign In + Create Account */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangDropdownOpen((prev) => !prev)}
                className="flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:text-[#222222] hover:bg-[#F8F9FA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label="Select Language"
              >
                <Globe size={15} />
                <span>{selectedLang}</span>
                <ChevronDown size={13} className="text-slate-400" />
              </button>

              {langDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-36 bg-white border border-[#E0E0E0] rounded-xl shadow-lg p-1 z-50 text-xs">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        setSelectedLang(lang);
                        setLangDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                        selectedLang === lang
                          ? 'bg-[#FDF2F4] text-[#A81932] font-bold'
                          : 'text-slate-700 hover:bg-[#F8F9FA]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateAuth('signin')}
              className="px-4 py-2 text-xs font-bold text-[#222222] bg-white hover:bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => onNavigateAuth('signup')}
              className="px-4 py-2 text-xs font-bold text-white bg-[#A81932] hover:bg-[#8F152A] rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create Account
            </button>
          </div>

          {/* Mobile Controls */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('signin')}
              className="px-3 py-2 text-xs font-bold text-[#222222] border border-[#E0E0E0] rounded-lg hover:bg-[#F8F9FA] whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2 text-[#222222] hover:bg-[#F8F9FA] rounded-lg border border-[#E0E0E0] cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-[#E0E0E0] px-4 py-4 space-y-4">
            <nav className="grid grid-cols-2 gap-2 text-sm font-semibold">
              {navItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className="px-3 py-2.5 rounded-xl bg-[#F8F9FA] text-[#222222] hover:text-[#A81932] transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E0E0E0]">
              <label htmlFor="mobile-lang-select" className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Globe size={15} />
                <span>Language</span>
              </label>
              <select
                id="mobile-lang-select"
                value={selectedLang}
                onChange={(e) => setSelectedLang(e.target.value)}
                className="px-3 py-1.5 bg-[#F8F9FA] border border-[#E0E0E0] rounded-lg text-xs font-semibold text-[#222222]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAuth('signin');
                }}
                className="py-2.5 text-xs font-bold text-[#222222] bg-white border border-[#E0E0E0] rounded-xl cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAuth('signup');
                }}
                className="py-2.5 text-xs font-bold text-white bg-[#A81932] hover:bg-[#8F152A] rounded-xl cursor-pointer"
              >
                Create Account
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* B. MAIN HERO SECTION */}
        <section className="relative bg-white border-b border-[#E0E0E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Column: Headline, Description, Primary CTAs */}
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <span>CIBCMARKETS (SC) Ltd</span>
                  <span aria-hidden="true">·</span>
                  <span>Multi-Asset CFD &amp; Forex</span>
                  <span aria-hidden="true">·</span>
                  <span>Global Access</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[3.15rem] font-extrabold text-[#222222] tracking-tight leading-[1.1] text-balance">
                  {copy.heroTitle}
                </h1>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                  {copy.heroSubtitle}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('signup')}
                    className="px-7 py-4 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-sm rounded-xl shadow-sm transition-transform active:scale-[0.99] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <span>{copy.createBtn}</span>
                    <ArrowRight size={17} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateAuth('signin')}
                    className="px-7 py-4 bg-white hover:bg-[#F8F9FA] text-[#222222] border border-[#E0E0E0] font-bold text-sm rounded-xl transition-colors inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
                  >
                    {copy.signInBtn}
                  </button>
                </div>

                {/* Verified Platform Highlights Row */}
                <div className="pt-4 border-t border-[#E0E0E0] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#A81932]" />
                    <span>19 Live Instruments</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#A81932]" />
                    <span>Practice Demo &amp; Live Accounts</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-[#A81932]" />
                    <span>123 Copy Trading Managers</span>
                  </span>
                </div>
              </div>

              {/* Right Column: Hero Financial Market Visual */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[260px] sm:min-h-[340px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#E0E0E0] bg-[#222222] shadow-sm">
                  {!imgErrors.hero ? (
                    <img
                      src={heroTradingDeskImg}
                      alt="CIBCMARKETS institutional multi-asset trading floor"
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((prev) => ({ ...prev, hero: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white bg-gradient-to-br from-[#222222] to-[#3B0A14]">
                      <CandlestickChart size={48} className="text-white/80 mb-3" />
                      <p className="text-sm font-bold">CIBCMARKETS Institutional Trading Desk</p>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
                  <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-white/80">
                        TradingView Charting · Web &amp; Mobile PWA
                      </div>
                      <div className="text-sm sm:text-base font-bold mt-0.5">
                        Market, Limit &amp; Stop Execution Across 5 Asset Classes
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => scrollToSection('markets')}
                      className="px-3.5 py-2 bg-white/95 hover:bg-white text-[#222222] text-xs font-bold rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
                    >
                      View Live Markets
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width Live Market Snapshot Strip Below Hero Split */}
            <div className="mt-10 pt-8 border-t border-[#E0E0E0]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Live Market Quotes Snapshot
                </h2>
                <button
                  type="button"
                  onClick={() => scrollToSection('markets')}
                  className="text-xs font-bold text-[#A81932] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Browse all 19 instruments</span>
                  <ArrowRight size={13} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {highlightTickers.map((inst) => {
                  const isUp = inst.change24h >= 0;
                  const unavailable = inst.price <= 0 || Boolean(inst.isUnavailable);
                  const session = getMarketSessionInfo(inst.symbol, inst.category);
                  return (
                    <div
                      key={inst.symbol}
                      className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <InstrumentIcon symbol={inst.symbol} size={20} className="w-9 h-9" />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#222222] truncate">{inst.symbol}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {session.isOpen ? 'Market Open' : 'Market Closed'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-extrabold font-mono tabular-nums text-[#222222]">
                          {unavailable ? '—' : inst.price.toFixed(inst.digits)}
                        </div>
                        <div
                          className={`text-xs font-bold font-mono tabular-nums ${
                            unavailable ? 'text-slate-400' : isUp ? 'text-emerald-700' : 'text-[#A81932]'
                          }`}
                        >
                          {unavailable ? 'Updating' : `${isUp ? '+' : '-'}${Math.abs(inst.change24h)}%`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* C. PROMINENT 50% FIRST-DEPOSIT OFFER */}
        <section
          id="first-deposit-offer"
          aria-labelledby="promo-offer-heading"
          className="bg-[#A81932] text-white border-b border-[#8F152A]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="bg-white text-[#222222] rounded-3xl border border-[#E0E0E0] overflow-hidden shadow-lg">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                {/* Offer Copy & CTA */}
                <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center space-y-6">
                  <div className="flex items-center gap-2.5 text-xs font-bold text-[#A81932]">
                    <Gift size={18} />
                    <span>FIRST-DEPOSIT PROMOTIONAL OFFER · NEW ACCOUNTS</span>
                  </div>

                  <h2
                    id="promo-offer-heading"
                    className="text-2xl sm:text-4xl font-extrabold text-[#222222] tracking-tight leading-tight text-balance"
                  >
                    {copy.promoHeadline}
                  </h2>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                    Get started with our exclusive first-deposit promotional offer. Create your account and explore the available offer details.
                  </p>

                  {/* Transparent Verified Offer Summary (No Fabricated Limits) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-3.5">
                      <div className="text-[11px] font-semibold text-slate-500">Promotional Rate</div>
                      <div className="text-lg font-extrabold text-[#A81932] tabular-nums mt-0.5">
                        50% First-Deposit Offer
                      </div>
                    </div>
                    <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-3.5">
                      <div className="text-[11px] font-semibold text-slate-500">Eligibility</div>
                      <div className="text-xs font-bold text-[#222222] mt-1">
                        New verified accounts · First qualifying deposit
                      </div>
                    </div>
                    <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-3.5">
                      <div className="text-[11px] font-semibold text-slate-500">Terms &amp; Conditions</div>
                      <div className="text-xs font-bold text-[#222222] mt-1">
                        Subject to published promotional terms
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigateAuth('signup')}
                      className="px-7 py-4 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-sm rounded-xl shadow-sm transition-transform active:scale-[0.99] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                    >
                      <span>{copy.promoCta}</span>
                      <ArrowRight size={17} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveLegalDoc('promo')}
                      className="px-5 py-3.5 bg-[#F8F9FA] hover:bg-slate-100 text-[#222222] border border-[#E0E0E0] font-bold text-xs rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Review Promotional Terms
                    </button>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed border-t border-[#E0E0E0] pt-4">
                    Important Notice: Creating an account does not automatically credit any promotional bonus or alter account balances. Minimum deposit amounts, maximum bonus caps, eligibility verification, and withdrawal conditions are subject to the published promotional terms inside your client area.
                  </p>
                </div>

                {/* Offer Visual */}
                <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[#F8F9FA] border-t lg:border-t-0 lg:border-l border-[#E0E0E0]">
                  {!imgErrors.promo ? (
                    <img
                      src={promoDepositVisualImg}
                      alt="CIBCMARKETS 50% first-deposit promotional offer visual"
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((prev) => ({ ...prev, promo: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#FDF2F4] to-white text-center">
                      <Gift size={44} className="text-[#A81932] mb-3" />
                      <div className="text-2xl font-black text-[#A81932]">50%</div>
                      <div className="text-xs font-bold text-[#222222] mt-1">First-Deposit Offer</div>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />
                  <div className="absolute bottom-5 left-5 right-5 text-white">
                    <div className="text-xs font-semibold text-white/85">Supported Deposit Networks</div>
                    <div className="text-sm font-bold mt-0.5">
                      BTC · USDT (TRC-20) · ETH (ERC-20) · SOL · BNB (BEP-20)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* D. ABOUT CIBCMARKETS */}
        <section id="about" className="bg-[#F8F9FA] border-b border-[#E0E0E0] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Architectural Visual */}
              <div className="lg:col-span-5 flex">
                <div className="w-full min-h-[260px] rounded-2xl overflow-hidden border border-[#E0E0E0] bg-white shadow-2xs">
                  {!imgErrors.about ? (
                    <img
                      src={aboutCibcArchitectureImg}
                      alt="CIBCMARKETS headquarters financial architecture"
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((prev) => ({ ...prev, about: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#F8F9FA]">
                      <ExnessLogo size="xl" />
                      <p className="text-sm font-bold text-[#222222] mt-3">CIBCMARKETS (SC) Ltd</p>
                    </div>
                  )}
                </div>
              </div>

              {/* About Copy */}
              <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                  About CIBCMARKETS
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight text-balance">
                  A Unified Multi-Asset Trading &amp; Portfolio Environment
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  CIBCMARKETS is an online CFD and Forex trading platform operated by{' '}
                  <strong className="text-[#222222]">CIBCMARKETS (SC) Ltd</strong> (company registration number{' '}
                  <span className="font-mono font-semibold text-[#222222]">8423606-1</span>, authorized by the Financial Services Authority). The platform welcomes individual and institutional clients across global jurisdictions with zero regional exclusions.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="bg-white border border-[#E0E0E0] rounded-2xl p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#222222]">Platform Purpose</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Deliver direct access to live Forex, Commodities, Cryptocurrencies, Indices, and US Stocks alongside technical charting and risk controls in one browser or mobile app.
                    </p>
                  </div>
                  <div className="bg-white border border-[#E0E0E0] rounded-2xl p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#222222]">Who Can Use It</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Newcomers exploring Practice Demo accounts, active traders executing manual CFD strategies, and investors allocating funds to strategy managers in Copy Trading.
                    </p>
                  </div>
                  <div className="bg-white border border-[#E0E0E0] rounded-2xl p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#222222]">Multi-Wallet Structure</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Separate Trading Account, Funding Wallet, and Copy Trading Investment Wallet with instant internal USD transfers and persistent transaction logs.
                    </p>
                  </div>
                  <div className="bg-white border border-[#E0E0E0] rounded-2xl p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#222222]">Account Safeguards</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Segregated client accounting, Negative Balance Protection, Swap-Free qualification, and document-based Identity Verification (KYC) for live funding and payouts.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* E. TRADING SERVICES & AVAILABLE MARKETS */}
        <section id="services" className="bg-white border-b border-[#E0E0E0] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            {/* Part 1: Verified Trading Services */}
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                    Trading Services
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight text-balance">
                    Verified Capabilities Inside Your CIBCMARKETS Account
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signup')}
                  className="px-5 py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl transition-colors whitespace-nowrap self-start md:self-auto cursor-pointer"
                >
                  Open Account to Access
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {tradingServices.map((service) => {
                  const Icon = service.icon;
                  return (
                    <div
                      key={service.index}
                      className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-6 flex flex-col justify-between space-y-5 hover:border-[#A81932] transition-colors"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="w-11 h-11 rounded-xl bg-white border border-[#E0E0E0] flex items-center justify-center text-[#A81932]">
                            <Icon size={22} />
                          </div>
                          <span className="text-xs font-mono font-bold text-slate-400">
                            {service.index}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#222222]">{service.title}</h3>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {service.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={service.action}
                        className="text-xs font-bold text-[#A81932] hover:text-[#8F152A] inline-flex items-center gap-1.5 cursor-pointer self-start"
                      >
                        <span>{service.ctaLabel}</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Part 2: Available Markets Explorer */}
            <div id="markets" className="space-y-6 pt-6 border-t border-[#E0E0E0]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                    Available Markets
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight text-balance">
                    19 Supported Instruments With Real-Time Price Feeds
                  </h2>
                  <p className="text-sm text-slate-600 max-w-2xl">
                    Inspect live bid/ask market feeds, 24-hour percentage moves, and real-world trading session hours across Forex, Commodities, Cryptocurrencies, Indices, and Stocks.
                  </p>
                </div>

                <div className="lg:col-span-5 h-36 sm:h-44 rounded-2xl overflow-hidden border border-[#E0E0E0] bg-[#222222]">
                  {!imgErrors.markets ? (
                    <img
                      src={marketsGlobalExchangeImg}
                      alt="CIBCMARKETS global multi-asset market analytics screens"
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrors((prev) => ({ ...prev, markets: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white text-xs font-bold">
                      Global Market Coverage
                    </div>
                  )}
                </div>
              </div>

              {/* Category Filter Bar */}
              <div className="flex items-center gap-1.5 p-1.5 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl overflow-x-auto no-scrollbar">
                {categoryTabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setMarketFilter(tab.key)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      marketFilter === tab.key
                        ? 'bg-white text-[#A81932] shadow-2xs border border-[#E0E0E0]'
                        : 'text-slate-600 hover:text-[#222222]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Live Instruments Table / Responsive Cards */}
              <div className="bg-white border border-[#E0E0E0] rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-[#E0E0E0] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Instrument</th>
                        <th className="py-3.5 px-4 hidden sm:table-cell">Asset Class</th>
                        <th className="py-3.5 px-4 hidden md:table-cell">Trend</th>
                        <th className="py-3.5 px-4 text-right">Live Price</th>
                        <th className="py-3.5 px-4 text-right">24h Change</th>
                        <th className="py-3.5 px-4 hidden sm:table-cell text-center">Session</th>
                        <th className="py-3.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E0E0E0] text-xs">
                      {filteredInstruments.map((inst) => {
                        const isUp = inst.change24h >= 0;
                        const isUnavailable = inst.price <= 0 || Boolean(inst.isUnavailable);
                        const session =
                          inst.isMarketOpen !== undefined
                            ? { isOpen: inst.isMarketOpen }
                            : getMarketSessionInfo(inst.symbol, inst.category);

                        return (
                          <tr key={inst.symbol} className="hover:bg-[#F8F9FA] transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <InstrumentIcon symbol={inst.symbol} size={20} className="w-8 h-8" />
                                <div>
                                  <div className="font-bold text-[#222222] text-sm">{inst.symbol}</div>
                                  <div className="text-[11px] text-slate-500 truncate max-w-[140px] sm:max-w-[200px]">
                                    {inst.name}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 hidden sm:table-cell capitalize text-slate-600 font-medium">
                              {inst.category}
                            </td>
                            <td className="py-3.5 px-4 hidden md:table-cell">
                              <MiniSparkline data={inst.sparkline} isPositive={isUp} width={72} height={22} />
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-[#222222] tabular-nums">
                              {isUnavailable ? '—' : inst.price.toFixed(inst.digits)}
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right font-mono font-bold tabular-nums ${
                                isUnavailable ? 'text-slate-400' : isUp ? 'text-emerald-700' : 'text-[#A81932]'
                              }`}
                            >
                              {isUnavailable
                                ? feedStatus === 'connecting'
                                  ? 'Loading'
                                  : 'Delayed'
                                : `${isUp ? '+' : '-'}${Math.abs(inst.change24h)}%`}
                            </td>
                            <td className="py-3.5 px-4 hidden sm:table-cell text-center font-semibold">
                              {isUnavailable ? (
                                <span className="text-amber-700">Syncing</span>
                              ) : session.isOpen ? (
                                <span className="text-emerald-700">Open</span>
                              ) : (
                                <span className="text-slate-500">Closed</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onNavigateAuth('signup')}
                                className="px-3 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-[11px] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Trade
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Crypto Deposit & Payout Methods Strip */}
              <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-[#222222]">Supported Crypto Funding &amp; Payout Networks</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Deposits and withdrawals are processed directly across 5 supported blockchain networks.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {CRYPTO_PAYMENT_METHODS.map((method) => (
                    <div
                      key={method.id}
                      className="flex items-center gap-2 bg-white border border-[#E0E0E0] rounded-xl px-3 py-2 text-xs font-semibold text-[#222222]"
                    >
                      {method.renderLogo('w-5 h-5')}
                      <span>{method.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* F. WHY USE THE PLATFORM? */}
        <section className="bg-[#F8F9FA] border-b border-[#E0E0E0] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                Why Use CIBCMARKETS
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight text-balance">
                Practical Tools, Transparent Account Controls, and Multi-Device Reach
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every capability below corresponds to working functionality built directly into the CIBCMARKETS trading terminal and account area.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {platformBenefits.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="bg-white border border-[#E0E0E0] rounded-2xl p-6 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#FDF2F4] border border-rose-200/70 flex items-center justify-center text-[#A81932]">
                      <Icon size={20} />
                    </div>
                    <h3 className="text-base font-bold text-[#222222]">{benefit.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{benefit.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* G. HOW IT WORKS */}
        <section id="how-it-works" className="bg-white border-b border-[#E0E0E0] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                  How It Works
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight text-balance">
                  Five Straightforward Steps to Get Started
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateAuth('signup')}
                className="px-6 py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl transition-colors whitespace-nowrap self-start md:self-auto cursor-pointer inline-flex items-center gap-2"
              >
                <span>Start Step 1: Create Account</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {howItWorksSteps.map((item) => (
                <div
                  key={item.step}
                  className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="text-2xl font-black font-mono text-[#A81932] tabular-nums">
                      {item.step}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#222222] tracking-tight">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                  </div>
                  <div className="pt-3 border-t border-[#E0E0E0] text-[11px] font-semibold text-slate-500">
                    Step {Number(item.step)} of 5
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* H. PLATFORM FEATURES */}
        <section className="bg-[#F8F9FA] border-b border-[#E0E0E0] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                Platform Features
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight text-balance">
                Operational Tools Ready Inside Your Workspace
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {platformFeatures.map((feat) => (
                <div
                  key={feat.title}
                  className="bg-white border border-[#E0E0E0] rounded-2xl p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-2">
                    <h3 className="text-base font-bold text-[#222222]">{feat.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={feat.onClick}
                    className="px-4 py-2 bg-[#F8F9FA] hover:bg-[#FDF2F4] text-[#222222] hover:text-[#A81932] border border-[#E0E0E0] hover:border-[#A81932] font-bold text-xs rounded-xl transition-colors self-start inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{feat.cta}</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* I. FREQUENTLY ASKED QUESTIONS */}
        <section id="faq" className="bg-white border-b border-[#E0E0E0] py-16 lg:py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                Frequently Asked Questions
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight">
                Platform, Funding, and Promotional Offer Details
              </h2>
            </div>

            <div className="divide-y divide-[#E0E0E0] border border-[#E0E0E0] rounded-2xl overflow-hidden bg-white">
              {faqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-bold text-[#222222]">{item.q}</span>
                      <ChevronDown
                        size={18}
                        className={`text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180 text-[#A81932]' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 sm:px-6 pb-5 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed bg-[#F8F9FA]/60">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CONTACT & SUPPORT BANNER */}
        <section id="contact" className="bg-[#F8F9FA] border-b border-[#E0E0E0] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-white border border-[#E0E0E0] rounded-3xl p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-bold uppercase tracking-wider text-[#A81932]">
                  Contact &amp; Client Support
                </div>
                <h2 className="text-2xl font-extrabold text-[#222222] tracking-tight">
                  Have Questions About Markets, Deposits, or Verification?
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Reach our support team directly via real-time LiveChat from any screen, or sign in to submit and track an inquiry ticket in the Support Hub.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLiveChatOpen(true)}
                  className="px-6 py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare size={16} />
                  <span>Start Live Support Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signup')}
                  className="px-6 py-3.5 bg-white hover:bg-[#F8F9FA] text-[#222222] border border-[#E0E0E0] font-bold text-xs rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <span>Create Account</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* J. FOOTER */}
      <footer className="bg-[#222222] text-slate-300 pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
            {/* Brand & Description */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <ExnessLogo size="md" variant="white" />
                <span className="text-lg font-black tracking-tight text-white">
                  CIBC<span className="text-rose-400">MARKETS</span>
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Multi-asset CFD and Forex trading platform operated by CIBCMARKETS (SC) Ltd (company registration number 8423606-1), authorized by the Financial Services Authority (FSA). Serving individual and institutional clients globally.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={triggerInstall}
                    className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Install Web App</span>
                  </button>
                )}
                {onOpenAppListing && (
                  <button
                    type="button"
                    onClick={onOpenAppListing}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-transparent border border-white/15 hover:bg-white/10 text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <span>App Listing</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick Navigation */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Navigation</h3>
              <ul className="space-y-2 text-xs">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(item.id);
                      }}
                      className="text-slate-400 hover:text-white transition-colors"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="#faq"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('faq');
                    }}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            {/* Trading Services */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Trading Services</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('markets')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Forex, Commodities &amp; Crypto CFDs
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('signup')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Practice Demo &amp; Live Accounts
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('signup')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Copy Trading Hub (123 Managers)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('first-deposit-offer')}
                    className="text-rose-300 hover:text-white font-semibold transition-colors cursor-pointer"
                  >
                    50% First-Deposit Offer
                  </button>
                </li>
              </ul>
            </div>

            {/* Support & Legal */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Support &amp; Legal</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => setIsLiveChatOpen(true)}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Live Support Chat
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('signin')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Client Sign In / Support Tickets
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveLegalDoc('privacy')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveLegalDoc('terms')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Terms and Conditions
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveLegalDoc('risk')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Risk Disclosure
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveLegalDoc('promo')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Promotional Terms
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Risk & Regulatory Disclosure */}
          <div className="pt-8 border-t border-white/10 space-y-3 text-[11px] text-slate-400 leading-relaxed">
            <p>
              <strong className="text-slate-200">Risk Warning:</strong> CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.
            </p>
            <p>
              <strong className="text-slate-200">Entity &amp; Global Operations:</strong> CIBCMARKETS (SC) Ltd is registered under company registration number 8423606-1 and authorized by the Financial Services Authority (FSA). Client funds are segregated in Tier-1 banking institutions with negative balance protection protocols.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-slate-400">
              <span>© 2026 CIBCMARKETS Global. All rights reserved.</span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signin')}
                  className="hover:text-white cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signup')}
                  className="hover:text-white cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Support Chat Bubble */}
      <button
        type="button"
        onClick={() => setIsLiveChatOpen(true)}
        className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-[#A81932] hover:bg-[#8F152A] text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 z-40 cursor-pointer"
        title="Live Support Chat"
        aria-label="Open Live Support Chat"
      >
        <MessageSquare size={24} className="fill-white" />
      </button>

      {/* Legal & Promotional Terms Modal */}
      {activeLegalDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setActiveLegalDoc(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl border border-[#E0E0E0] text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0]">
              <h3 className="text-base font-bold text-[#222222]">
                {activeLegalDoc === 'privacy' && 'Privacy Policy'}
                {activeLegalDoc === 'terms' && 'Terms and Conditions'}
                {activeLegalDoc === 'risk' && 'Risk Disclosure'}
                {activeLegalDoc === 'promo' && '50% First-Deposit Promotional Terms'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveLegalDoc(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-slate-600 leading-relaxed max-h-72 overflow-y-auto pr-1">
              {activeLegalDoc === 'privacy' && (
                <>
                  <p>
                    CIBCMARKETS collects and processes registration, account, and identity verification information (including National ID, Driving Licence, or Passport documentation) to maintain account security, fulfill regulatory AML requirements, and provide trading services.
                  </p>
                  <p>
                    Client verification and credential transmissions use encrypted transport and persistent account storage. For privacy inquiries, reach our team through LiveChat or the Support Hub.
                  </p>
                </>
              )}
              {activeLegalDoc === 'terms' && (
                <>
                  <p>
                    By creating an account with CIBCMARKETS (SC) Ltd (Company Registration No. 8423606-1, authorized by the Financial Services Authority), you agree to abide by the platform client agreement, market session rules, and identity verification requirements prior to live trading, deposits, or withdrawals.
                  </p>
                  <p>
                    Practice Demo accounts use virtual balances solely for simulation and cannot be withdrawn or transferred to live wallets.
                  </p>
                </>
              )}
              {activeLegalDoc === 'risk' && (
                <>
                  <p>
                    CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. Market prices fluctuate continuously during active trading sessions, and past performance of any instrument or Copy Trading strategy manager is not indicative of future results.
                  </p>
                  <p>
                    You should carefully consider whether you understand how leveraged CFDs work and whether you can afford to take the high risk of losing your capital before funding a live account.
                  </p>
                </>
              )}
              {activeLegalDoc === 'promo' && (
                <>
                  <p>
                    The 50% First-Deposit Offer is promoted for eligible new CIBCMARKETS clients making their qualifying first deposit after account registration and verification.
                  </p>
                  <p>
                    Promotional credits are not automatically applied upon registration and no account balance is modified prior to meeting applicable offer conditions. Specific eligibility requirements, minimum deposit thresholds, maximum bonus caps, and withdrawal conditions are subject to the published promotional terms inside your authenticated client dashboard.
                  </p>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E0E0E0]">
              {activeLegalDoc === 'promo' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveLegalDoc(null);
                    onNavigateAuth('signup');
                  }}
                  className="px-4 py-2 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold rounded-xl cursor-pointer"
                >
                  Create Account
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveLegalDoc(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
