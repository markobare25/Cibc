import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { ExnessLogo } from '../common/ExnessLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { ALL_COUNTRIES, CountryItem } from '../../data/countries';
import { SearchableCountrySelect } from '../common/SearchableCountrySelect';
import {
  Eye,
  EyeOff,
  Globe,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

interface AuthPageProps {
  initialTab?: 'signin' | 'signup';
  onBackToHome?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialTab, onBackToHome }) => {
  const { login, register, setIsLiveChatOpen } = useTrading();

  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(() => {
    if (initialTab) return initialTab;
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path === '/register' || path === '/signup') return 'signup';
    }
    return 'signin';
  });

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      setErrorMsg('');
      setConflictField(null);
    }
  }, [initialTab]);

  React.useEffect(() => {
    const handleUrlChange = () => {
      const path = window.location.pathname.toLowerCase();
      if (path === '/register' || path === '/signup') {
        setActiveTab('signup');
      } else if (path === '/login' || path === '/signin' || path === '/app') {
        setActiveTab('signin');
      }
    };
    handleUrlChange();
    window.addEventListener('popstate', handleUrlChange);
    return () => window.removeEventListener('popstate', handleUrlChange);
  }, []);

  const handleTabChange = (tab: 'signin' | 'signup') => {
    setActiveTab(tab);
    setErrorMsg('');
    setConflictField(null);
    setConfirmPassword('');
    if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
      const targetPath = tab === 'signup' ? '/register' : '/login';
      if (window.location.pathname.toLowerCase() !== targetPath) {
        try {
          window.history.pushState(null, '', targetPath);
        } catch {
          // ignore in restricted WebViews
        }
      }
    }
  };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<CountryItem>(() => {
    return ALL_COUNTRIES.find((c) => c.name === 'United Kingdom') || ALL_COUNTRIES[0];
  });
  const [phone, setPhone] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [agreedPrivacy, setAgreedPrivacy] = useState(true);
  const [referralCode, setReferralCode] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const refParam = urlParams.get('ref');
      if (refParam) {
        localStorage.setItem('apex_referral_code', refParam.trim().toUpperCase());
        return refParam.trim().toUpperCase();
      }
      return localStorage.getItem('apex_referral_code') || '';
    }
    return '';
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [conflictField, setConflictField] = useState<'email' | 'phone' | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [selectedLang, setSelectedLang] = useState('English');

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Please enter both your email address and password');
      return;
    }
    setErrorMsg('');
    setConflictField(null);
    setLoading(true);

    try {
      const res = await login(email, password);
      if (!res.success) {
        setErrorMsg(res.error || 'Invalid email or password');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.trim();
    if (!email || !password || !confirmPassword || !fullName || !cleanPhone) {
      setErrorMsg('Please complete all required fields');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please ensure both passwords match.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long');
      return;
    }
    if (!agreedTerms) {
      setErrorMsg('Please accept the Terms & Conditions to proceed');
      return;
    }
    if (!agreedPrivacy) {
      setErrorMsg('Please accept the Privacy Policy to proceed');
      return;
    }
    setErrorMsg('');
    setConflictField(null);
    setLoading(true);

    // Ensure phone number is stored with the selected international country code
    const fullPhone = cleanPhone.startsWith('+')
      ? cleanPhone
      : `${selectedCountry.dialCode} ${cleanPhone}`;

    try {
      const res = await register({
        email,
        fullName,
        country: selectedCountry.name,
        phone: fullPhone,
        password,
        referralCode: referralCode.trim() ? referralCode.trim().toUpperCase() : undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Registration failed');
        if (res.conflictField) {
          setConflictField(res.conflictField);
        }
      } else {
        localStorage.removeItem('apex_referral_code');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 w-full bg-[#F8F9FA] flex flex-col justify-between p-4 sm:p-6 md:p-10 select-none relative max-w-xl mx-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-6 gap-3">
        {/* Brand wordmark + Back to Home */}
        <div className="flex items-center gap-3 min-w-0">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E0E0E0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#222222] transition-colors cursor-pointer shrink-0"
              title="Back to Home"
            >
              <ArrowLeft size={14} className="text-[#A81932]" />
              <span>Home</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToHome}
            className={`flex items-center gap-2.5 text-left ${onBackToHome ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <ExnessLogo size="md" />
            <span className="text-xl font-black tracking-tight text-[#222222]">
              CIBC<span className="text-[#A81932]">MARKETS</span>
            </span>
          </button>
        </div>

        {/* Language selector */}
        <div className="relative shrink-0">
          <button
            onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
            className="flex items-center gap-1.5 text-slate-700 hover:text-black p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Globe size={18} />
            <span className="text-xs font-semibold">{selectedLang}</span>
            <ChevronDown size={14} className="text-slate-400" />
          </button>

          {showLanguageDropdown && (
            <div className="absolute right-0 mt-1 w-32 bg-white border border-[#E0E0E0] rounded-xl shadow-lg p-1 z-50 text-xs">
              {['English', 'Español', 'Français', 'Deutsch', 'العربية', '日本語'].map((lang) => (
                <button
                  key={lang}
                  onClick={() => {
                    setSelectedLang(lang);
                    setShowLanguageDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 rounded hover:bg-slate-50 font-medium text-slate-700"
                >
                  {lang}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col justify-center py-4">
        {/* Form Card */}
        <div className="bg-white border border-[#E0E0E0] rounded-2xl p-6 sm:p-8 shadow-xs">
          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#222222] tracking-tight mb-6">
            Welcome to CIBCMARKETS
          </h1>

          {/* Tabs: Sign in | Create an account */}
          <div className="flex border-b border-[#E0E0E0] mb-8">
            <button
              onClick={() => handleTabChange('signin')}
              className={`pb-3 text-base font-bold relative transition-colors flex-1 text-center ${
                activeTab === 'signin' ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Sign in
              {activeTab === 'signin' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932]" />
              )}
            </button>

            <button
              onClick={() => handleTabChange('signup')}
              className={`pb-3 text-base font-bold relative transition-colors flex-1 text-center ${
                activeTab === 'signup' ? 'text-[#A81932]' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Create an account
              {activeTab === 'signup' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#A81932]" />
              )}
            </button>
          </div>

          {/* Error notification if any */}
          {errorMsg && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 text-[#A81932] mt-0.5" />
                <span className="font-semibold text-red-800">{errorMsg}</span>
              </div>

              {/* Clear "Log In" option when email or phone is already registered */}
              {(errorMsg.includes('already registered') || conflictField) && (
                <div className="pt-2 border-t border-red-200/70 flex items-center justify-between">
                  <span className="text-[11px] text-red-600">Already registered?</span>
                  <button
                    type="button"
                    onClick={() => handleTabChange('signin')}
                    className="px-3 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-lg shadow-xs flex items-center gap-1 transition-transform active:scale-95 cursor-pointer"
                  >
                    <span>Log In</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Form area */}
          {activeTab === 'signin' ? (
            /* SIGN IN FORM (Google option removed) */
            <form onSubmit={handleSignIn} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                  Your email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-3 bg-white border border-[#E0E0E0] rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent transition-all placeholder:text-slate-400"
                  placeholder="name@example.com"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-4 py-3 pr-11 bg-white border border-[#E0E0E0] rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent transition-all placeholder:text-slate-400"
                    placeholder="••••••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-black transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Burgundy Primary Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-sm rounded-xl shadow-xs transition-transform active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <span>Sign in</span>
                )}
              </button>

              {/* Forgot password link */}
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs font-semibold text-[#A81932] hover:underline"
                >
                  I forgot my password
                </button>
              </div>
            </form>
          ) : (
            /* CREATE ACCOUNT FORM */
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1">Full Legal Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent transition-all placeholder:text-slate-400"
                  placeholder="Alexander Wright"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent transition-all placeholder:text-slate-400"
                  placeholder="name@example.com"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#222222] mb-1">Country / Region</label>
                  <SearchableCountrySelect
                    value={selectedCountry.name}
                    showDialCodeInLabel={true}
                    theme="light"
                    placeholder="Select Country / Region"
                    onChange={(c) => setSelectedCountry(c)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#222222] mb-1">Phone Number</label>
                  <div className="flex rounded-xl border border-[#E0E0E0] overflow-hidden focus-within:ring-2 focus-within:ring-[#A81932] focus-within:border-transparent transition-all bg-white">
                    <span className="inline-flex items-center px-3 bg-slate-50 border-r border-[#E0E0E0] text-xs font-bold text-slate-700 select-none shrink-0 font-mono">
                      {selectedCountry.dialCode}
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      placeholder="712 345 678"
                      className="w-full px-3 py-2.5 bg-white text-xs sm:text-sm text-[#222222] focus:outline-none placeholder:text-slate-400"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 pr-11 bg-white border border-[#E0E0E0] rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent transition-all placeholder:text-slate-400"
                    placeholder="Min 8 chars, 1 uppercase, 1 special"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-black"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className={`w-full px-4 py-2.5 pr-11 bg-white border ${
                      confirmPassword && confirmPassword !== password
                        ? 'border-red-400 focus:ring-red-400'
                        : confirmPassword && confirmPassword === password
                        ? 'border-emerald-500 focus:ring-emerald-500'
                        : 'border-[#E0E0E0] focus:ring-[#A81932]'
                    } rounded-xl text-sm text-[#222222] focus:outline-none focus:ring-2 focus:border-transparent transition-all placeholder:text-slate-400`}
                    placeholder="Re-enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-black"
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {confirmPassword && (
                  <div className="flex items-center gap-1.5 mt-1 text-[11px]">
                    {confirmPassword === password ? (
                      <span className="text-emerald-600 flex items-center gap-1 font-medium">
                        <CheckCircle2 size={12} /> Passwords match
                      </span>
                    ) : (
                      <span className="text-red-500 flex items-center gap-1 font-medium">
                        <AlertCircle size={12} /> Passwords do not match
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1">
                  Referral Code (Optional)
                </label>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  className="w-full px-4 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-sm font-mono uppercase tracking-wider text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent transition-all placeholder:text-slate-400"
                  placeholder="e.g. ALEX9281"
                />
              </div>

              {/* Terms and Privacy checkboxes */}
              <div className="space-y-2 pt-1">
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    id="terms"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 rounded text-[#A81932] focus:ring-[#A81932] accent-[#A81932]"
                  />
                  <label htmlFor="terms" className="text-[11px] text-slate-600 leading-tight">
                    I accept and agree to the <span className="text-[#A81932] font-semibold underline">Terms & Conditions</span> and institutional trading client agreement.
                  </label>
                </div>

                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    id="privacy"
                    checked={agreedPrivacy}
                    onChange={(e) => setAgreedPrivacy(e.target.checked)}
                    className="mt-0.5 rounded text-[#A81932] focus:ring-[#A81932] accent-[#A81932]"
                  />
                  <label htmlFor="privacy" className="text-[11px] text-slate-600 leading-tight">
                    I accept and agree to the <span className="text-[#A81932] font-semibold underline">Privacy Policy</span> and consent to automated identity verification processing.
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-sm rounded-xl shadow-xs transition-transform active:scale-[0.99] mt-2 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <span>Create Account</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Footer Legal Disclaimer */}
      <div className="pt-8 border-t border-[#E0E0E0] text-[11px] text-slate-500 leading-relaxed space-y-2">
        <p>
          CIBCMARKETS operates on a fully global scale, welcoming individual and institutional clients from all jurisdictions across the globe. Our platform is designed to deliver uninterrupted market access, competitive trading conditions, and comprehensive financial services to traders everywhere, with zero regional exclusions.
        </p>
        <div className="pt-2 text-slate-600 font-medium flex flex-wrap items-center justify-between gap-3">
          <span>© 2026 CIBCMARKETS Global. All rights reserved.</span>
          <PWAInstallButton variant="footer" />
        </div>
      </div>

      {/* Floating Burgundy Chat Bubble */}
      <button
        onClick={() => setIsLiveChatOpen(true)}
        className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-[#A81932] hover:bg-[#8F152A] text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 z-40 cursor-pointer"
        title="Live Support Chat"
      >
        <MessageSquare size={24} className="fill-white" />
      </button>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-xl border border-[#E0E0E0]">
            <h3 className="text-base font-bold text-[#222222]">Reset Your Password</h3>
            {forgotSent ? (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 size={16} />
                  <span>Password reset link sent to {email}. Check your inbox.</span>
                </div>
                <button
                  onClick={() => {
                    setShowForgotModal(false);
                    setForgotSent(false);
                  }}
                  className="w-full py-2 bg-[#222222] text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Enter your registered email address and we'll send you an encrypted link to reset your trading credentials.
                </p>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowForgotModal(false)}
                    className="flex-1 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => setForgotSent(true)}
                    className="flex-1 py-2 bg-[#A81932] hover:bg-[#8F152A] text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Send Link
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
