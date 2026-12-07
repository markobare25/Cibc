import React, { useState, useEffect, useMemo } from 'react';
import { useTrading } from '../../context/TradingContext';
import { ExnessLogo } from '../common/ExnessLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { formatUserDisplayName, maskEmail } from '../../utils/userFormat';
import {
  Eye,
  EyeOff,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Briefcase,
  HelpCircle,
  MessageSquare,
  FileText,
  ThumbsUp,
  Info,
  LogOut,
  Lightbulb,
  X,
  Gift,
  Users,
  Copy,
  Check,
  ArrowRight,
  Sparkles,
  AlertCircle,
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Inbox,
  RefreshCw,
  Plus,
} from 'lucide-react';

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    fundingWalletBalance,
    referralBalance,
    referralProfit,
    referralCount,
    investmentWalletBalance,
    transactions,
    setIsDepositOpen,
    setIsTransferOpen,
    setIsLiveChatOpen,
    setIsTicketModalOpen,
    setIsCopyModalOpen,
    setIsKycModalOpen,
    firstDepositBonusClaimed,
    firstDepositBonusAmount,
    bonusBalance,
    syncBalance,
    logout,
    isDemoMode,
    toggleAccountMode,
  } = useTrading();

  const [showEmail, setShowEmail] = useState(false);
  const [showMoreBenefits, setShowMoreBenefits] = useState(false);
  const [showBonusesModal, setShowBonusesModal] = useState(false);
  const [showReferralsModal, setShowReferralsModal] = useState(false);
  const [showTransactionsModal, setShowTransactionsModal] = useState(false);
  const [transactionFilter, setTransactionFilter] = useState<'all' | 'deposit' | 'withdrawal' | 'transfer'>('all');
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showNoDepositAlert, setShowNoDepositAlert] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [ratedApp, setRatedApp] = useState(false);

  const filteredTransactions = transactions.filter((t) => {
    if (transactionFilter === 'all') return true;
    return t.type === transactionFilter;
  });

  const userReferralCode = currentUser.referralCode || 'ALEX9281';
  const referralLink = typeof window !== 'undefined'
    ? `${window.location.origin}/?ref=${userReferralCode}`
    : `https://cibcmarkets.com/?ref=${userReferralCode}`;

  useEffect(() => {
    syncBalance();
  }, [syncBalance]);

  // Formatted User Display Name: "Firstname S." (e.g. "Mark O.")
  const userDisplayName = formatUserDisplayName(currentUser.fullName, currentUser.email);
  const userInitials = useMemo(() => {
    const parts = userDisplayName.split(' ');
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return userDisplayName.slice(0, 2).toUpperCase();
  }, [userDisplayName]);

  return (
    <div className="space-y-6 pb-24 select-none">
      {/* SECTION 1: ACCOUNT */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#222222] px-1">Account</h3>
        <div className="bg-white rounded-2xl border border-[#E0E0E0] overflow-hidden shadow-2xs divide-y divide-[#E0E0E0]">
          {/* Login / Email row with user display name initials */}
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-[#A81932] font-black text-xs uppercase tracking-wider">
                {userInitials}
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Login</div>
                <div className="text-xs text-slate-800 font-bold mt-0.5">
                  <span className="text-[#A81932] font-black tracking-tight">{userDisplayName}</span>
                </div>
                <div className="text-[11px] font-medium text-slate-500 font-mono mt-0.5 tracking-tight">
                  {showEmail ? currentUser.email : maskEmail(currentUser.email)}
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowEmail(!showEmail)}
              className="p-2 text-slate-400 hover:text-black transition-colors cursor-pointer"
              title={showEmail ? 'Hide email details' : 'Show email details'}
            >
              {showEmail ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* Verification Progress row */}
          <div className="flex items-center justify-between p-4 cursor-default select-none">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <ShieldCheck size={18} className={currentUser.isVerified ? 'text-emerald-600' : 'text-[#A81932]'} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Verification progress</div>
                <div className="text-[11px] font-medium text-slate-500">
                  {currentUser.isVerified ? 'Verified' : 'Unverified'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {currentUser.isVerified ? (
                <span className="bg-[#E6F4EA] text-[#137333] text-xs font-bold px-2.5 py-0.5 rounded-md flex items-center gap-1">
                  <CheckCircle2 size={12} />
                  Verified
                </span>
              ) : currentUser.kycStatus === 'in_progress' ? (
                <span className="bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold px-2.5 py-0.5 rounded-md">
                  In review
                </span>
              ) : (
                <span className="bg-rose-50 text-[#A81932] border border-rose-200 text-xs font-bold px-2.5 py-0.5 rounded-md">
                  Action required
                </span>
              )}
            </div>
          </div>

          {/* Switch to Demo / Real Account button - located directly below the "Verification progress" button */}
          <div className="p-3.5 bg-white">
            <button
              type="button"
              onClick={toggleAccountMode}
              className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition-all active:scale-[0.99] shadow-xs cursor-pointer flex items-center justify-center gap-2 ${
                isDemoMode
                  ? 'bg-[#A81932] hover:bg-[#8F152A] text-white'
                  : 'bg-[#222222] hover:bg-black text-white'
              }`}
            >
              <RefreshCw size={14} />
              <span>{isDemoMode ? 'Switch to Real Account' : 'Switch to Demo'}</span>
            </button>
          </div>
        </div>

        {/* Unverified Action Banner inside Profile */}
        {!currentUser.isVerified && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-rose-900">Account Unverified</div>
              <div className="text-[11px] text-rose-700 mt-0.5">
                Complete your identity check to unlock live crypto deposits, trading, and withdrawals.
              </div>
            </div>
            <button
              onClick={() => setIsKycModalOpen(true)}
              className="px-3 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs shrink-0 cursor-pointer"
            >
              Verify Now
            </button>
          </div>
        )}
      </div>

      {/* SECTION 2: BENEFITS */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#222222] px-1">Benefits</h3>
        <div className="bg-white rounded-2xl border border-[#E0E0E0] overflow-hidden shadow-2xs divide-y divide-[#E0E0E0]">
          <div className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <div className="w-4 h-4 rounded-full border-2 border-[#A81932] border-t-transparent animate-spin-slow" />
              </div>
              <div className="text-xs font-bold text-[#222222]">Swap-free</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="bg-[#E6F4EA] text-[#137333] text-xs font-semibold px-2.5 py-0.5 rounded-md">
                Qualified
              </span>
              <ChevronRight size={18} className="text-slate-400" />
            </div>
          </div>

          <div className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-[#A81932]">
                <ShieldCheck size={18} />
              </div>
              <div className="text-xs font-bold text-[#222222]">Negative Balance Protection</div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>

          {showMoreBenefits && (
            <>
              <div className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] transition-colors">
                <div className="text-xs text-slate-700">
                  <div className="font-bold text-[#222222]">Ultra-Fast Execution</div>
                  <div className="text-slate-500 text-[11px]">Sub-25ms institutional routing engine</div>
                </div>
                <span className="text-xs font-bold text-emerald-600">Active</span>
              </div>
              <div className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] transition-colors">
                <div className="text-xs text-slate-700">
                  <div className="font-bold text-[#222222]">Zero Commission Raw Spreads</div>
                  <div className="text-slate-500 text-[11px]">Direct Tier-1 liquidity connectivity</div>
                </div>
                <span className="text-xs font-bold text-emerald-600">Active</span>
              </div>
            </>
          )}

          <div className="p-3 text-center">
            <button
              onClick={() => setShowMoreBenefits(!showMoreBenefits)}
              className="text-xs font-bold text-[#A81932] hover:underline py-1 cursor-pointer"
            >
              {showMoreBenefits ? 'Show less' : 'Show more'}
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 3: FUNDING WALLET & REWARDS */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#222222] px-1">Funding wallet</h3>
        <div className="bg-white rounded-2xl border border-[#E0E0E0] overflow-hidden shadow-2xs divide-y divide-[#E0E0E0]">
          {/* Balance Button */}
          <div
            onClick={() => setIsTransferOpen(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-[#A81932] font-black">
                  $
                </div>
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-[#A81932] rounded-full ring-2 ring-white" />
              </div>
              <span className="text-xs font-bold text-[#222222]">Balance</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#222222] tabular-nums">
                {fundingWalletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
              </span>
              <ChevronRight size={18} className="text-slate-400" />
            </div>
          </div>

          {/* Transactions Button - positioned directly between Balance and Bonuses */}
          <div
            onClick={() => {
              setTransactionFilter('all');
              setShowTransactionsModal(true);
            }}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-100 border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <Receipt size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Transactions</div>
                <div className="text-[11px] text-slate-400">View deposits, withdrawals, and transfers</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight size={18} className="text-slate-400" />
            </div>
          </div>

          {/* Bonuses Button - positioned directly below the Transactions button */}
          <div
            onClick={() => setShowBonusesModal(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-[#A81932]">
                <Gift size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Bonuses</div>
                <div className="text-[11px] text-slate-400">First deposit rewards & offers</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight size={18} className="text-slate-400" />
            </div>
          </div>

          {/* Referral Button - positioned directly below the Bonuses button */}
          <div
            onClick={() => setShowReferralsModal(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-100 border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <Users size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Referral</div>
                <div className="text-[11px] text-slate-400">Invite friends & earn 2% commission</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ChevronRight size={18} className="text-slate-400" />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 5: COPY TRADING */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#222222] px-1">Copy Trading</h3>
        <div className="text-xs text-slate-400 px-1">For investors</div>
        <div className="bg-white rounded-2xl border border-[#E0E0E0] overflow-hidden shadow-2xs">
          <div
            onClick={() => setIsCopyModalOpen(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </div>
              <span className="text-xs font-bold text-[#222222]">Investment wallet</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#222222] tabular-nums">
                {investmentWalletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
              </span>
              <ChevronRight size={18} className="text-slate-400" />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 6: SUPPORT */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#222222] px-1">Support</h3>
        <div className="bg-white rounded-2xl border border-[#E0E0E0] overflow-hidden shadow-2xs divide-y divide-[#E0E0E0]">
          {/* Support hub */}
          <div
            onClick={() => setIsTicketModalOpen(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <HelpCircle size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Support hub</div>
                <div className="text-[11px] text-slate-400">Find answers to your questions</div>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>

          {/* Open a ticket */}
          <div
            onClick={() => setIsTicketModalOpen(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <FileText size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Open a ticket</div>
                <div className="text-[11px] text-slate-400">Fill the request form and we'll get back to you</div>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>

          {/* LiveChat */}
          <div
            onClick={() => setIsLiveChatOpen(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-[#A81932]">
                <MessageSquare size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">LiveChat</div>
                <div className="text-[11px] text-slate-400">Feel free to contact our customer support</div>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>

          {/* Suggest a feature */}
          <div
            onClick={() => setIsTicketModalOpen(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <Lightbulb size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Suggest a feature</div>
                <div className="text-[11px] text-slate-400">Help us become better</div>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>

          {/* Legal Documents */}
          <div
            onClick={() => setShowLegalModal(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <FileText size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">Legal Documents</div>
                <div className="text-[11px] text-slate-400">CIBCMARKETS (SC) Ltd</div>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>

          {/* Rate the app */}
          <div
            onClick={() => setRatedApp(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <ThumbsUp size={18} className={ratedApp ? 'text-emerald-600' : ''} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#222222]">
                  {ratedApp ? 'Thank you for rating 5 stars!' : 'Rate the app'}
                </div>
                <div className="text-[11px] text-slate-400">
                  {ratedApp ? 'Your feedback helps improve CIBCMARKETS' : 'Please rate us in Google Play'}
                </div>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>

          {/* Download / Install Mobile App */}
          <PWAInstallButton variant="profile" />

          {/* About the app */}
          <div
            onClick={() => setShowAboutModal(true)}
            className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                <Info size={18} />
              </div>
              <div className="text-xs font-bold text-[#222222]">About the app</div>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </div>
        </div>
      </div>

      {/* ACTIONS */}
      <div className="pt-2">
        <button
          onClick={logout}
          className="w-full py-3.5 bg-rose-50 hover:bg-rose-100 text-[#A81932] border border-rose-200 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-2xs active:scale-[0.99] cursor-pointer"
        >
          <LogOut size={16} />
          <span>Log Out</span>
        </button>
      </div>

      {/* Dedicated Bonuses Modal */}
      {showBonusesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl border border-[#E0E0E0] max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-[#A81932]">
                  <Gift size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#222222]">Bonuses</h3>
                  <p className="text-[11px] text-slate-500">First deposit rewards & promotional credit</p>
                </div>
              </div>
              <button
                onClick={() => setShowBonusesModal(false)}
                className="text-slate-400 hover:text-black p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Offer Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-50 via-rose-50/50 to-orange-50/70 border border-amber-200/80 p-4 sm:p-5 space-y-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#A81932] text-white flex items-center justify-center shadow-xs">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#A81932] block">
                      Exclusive Welcome Offer
                    </span>
                    <h4 className="text-sm font-black text-[#222222]">
                      First Deposit 20% Bonus
                    </h4>
                  </div>
                </div>

                {(!firstDepositBonusClaimed && !currentUser.firstDepositBonusClaimed) ? (
                  <span className="px-2.5 py-1 bg-amber-500/15 text-amber-800 border border-amber-500/30 font-bold text-[10px] rounded-lg">
                    New Users Only
                  </span>
                ) : (
                  <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-[10px] rounded-lg flex items-center gap-1">
                    <CheckCircle2 size={12} className="text-emerald-600" />
                    Claimed (+${(firstDepositBonusAmount || 100).toFixed(2)} USD)
                  </span>
                )}
              </div>

              {/* Offer Rule Callout */}
              <div className="bg-white/90 backdrop-blur-xs rounded-xl p-3 border border-amber-200/70 space-y-2 text-xs">
                <div className="flex items-start gap-2">
                  <span className="font-extrabold text-[#A81932] shrink-0 text-sm">Rule:</span>
                  <span className="font-semibold text-slate-800 leading-relaxed">
                    Deposit $500 or more to claim bonuses.
                  </span>
                </div>

                {/* Visual calculation pills */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-100 text-center">
                  <div className="bg-[#F8F9FA] p-2 rounded-lg border border-[#E0E0E0]">
                    <div className="text-[10px] text-slate-500 font-medium">Your Deposit</div>
                    <div className="text-xs font-bold text-[#222222] tabular-nums">$500 USD</div>
                  </div>
                  <div className="bg-rose-50/80 p-2 rounded-lg border border-rose-200">
                    <div className="text-[10px] text-[#A81932] font-semibold">+20% Bonus</div>
                    <div className="text-xs font-bold text-[#A81932] tabular-nums">+$100 USD</div>
                  </div>
                  <div className="bg-emerald-50/80 p-2 rounded-lg border border-emerald-200">
                    <div className="text-[10px] text-emerald-700 font-semibold">Total Balance</div>
                    <div className="text-xs font-black text-emerald-800 tabular-nums">$600 USD</div>
                  </div>
                </div>
              </div>

              {/* Offer Terms */}
              <div className="flex items-start gap-2 text-[11px] text-slate-600 bg-white/60 p-2.5 rounded-xl border border-[#E0E0E0]/60">
                <Info size={14} className="shrink-0 text-slate-400 mt-0.5" />
                <p>
                  <strong>Terms:</strong> This bonus only applies to new users and can only be unlocked upon depositing $500 or more.
                </p>
              </div>

              {/* Action Button: Claim my Bonuses */}
              {(!firstDepositBonusClaimed && !currentUser.firstDepositBonusClaimed) ? (
                <button
                  type="button"
                  onClick={() => setShowNoDepositAlert(true)}
                  className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
                >
                  <span>Claim my Bonuses</span>
                  <ArrowRight size={15} />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled
                    className="flex-1 py-2.5 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-default"
                  >
                    <CheckCircle2 size={15} />
                    <span>Bonus Unlocked & Active</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBonusesModal(false);
                      setIsDepositOpen(true);
                    }}
                    className="px-4 py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    Deposit More
                  </button>
                </div>
              )}
            </div>

            {/* Bonus Wallet Stats */}
            <div className="p-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="font-medium">Active Bonus Credit:</span>
                <span className="font-bold text-[#A81932] tabular-nums">
                  ${(bonusBalance || 0).toFixed(2)} USD
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Bonus funds are credited directly to your trading equity for margin trading across all instruments.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* No Deposit Alert Modal */}
      {showNoDepositAlert && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl border border-[#E0E0E0] text-center animate-scaleUp">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
              <AlertCircle size={26} className="text-amber-600" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-base font-bold text-[#222222]">Deposit Required</h4>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                No deposit has been made. Make a deposit of $500 or more to claim this bonus.
              </p>
            </div>
            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setShowNoDepositAlert(false);
                  setShowBonusesModal(false);
                  setIsDepositOpen(true);
                }}
                className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Deposit Now</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => setShowNoDepositAlert(false)}
                className="w-full py-2.5 bg-[#F8F9FA] hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer border border-[#E0E0E0]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Referrals Modal */}
      {showReferralsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl border border-[#E0E0E0] max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 border border-[#E0E0E0] flex items-center justify-center text-slate-700">
                  <Users size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#222222]">Referrals</h3>
                  <p className="text-[11px] text-slate-500">Affiliate program & performance statistics</p>
                </div>
              </div>
              <button
                onClick={() => setShowReferralsModal(false)}
                className="text-slate-400 hover:text-black p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Referral Stats 3-column Grid */}
            <div>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Referral Performance
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-3 text-center">
                  <div className="text-[10px] text-slate-500 font-medium">Total Referrals</div>
                  <div className="text-base font-black text-[#222222] tabular-nums mt-0.5">
                    {referralCount}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-3 text-center">
                  <div className="text-[10px] text-slate-500 font-medium">Earnings Balance</div>
                  <div className="text-base font-black text-[#A81932] tabular-nums mt-0.5">
                    ${referralBalance.toFixed(2)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-3 text-center">
                  <div className="text-[10px] text-slate-500 font-medium">Total Profit</div>
                  <div className="text-base font-black text-emerald-700 tabular-nums mt-0.5">
                    ${referralProfit.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* Referral Code Field with Copy Button */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">Your Referral Code</label>
              <div className="flex items-center gap-2 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-1.5 pr-2">
                <span className="font-mono font-black text-sm text-[#A81932] px-3 py-1 bg-white border border-[#E0E0E0] rounded-lg tracking-wider">
                  {userReferralCode}
                </span>
                <span className="text-[11px] text-slate-500 flex-1 truncate">Share this code with friends during registration</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(userReferralCode);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="p-2 hover:bg-white rounded-lg text-slate-600 transition-colors shrink-0 cursor-pointer flex items-center gap-1 border border-transparent hover:border-[#E0E0E0]"
                  title="Copy Referral Code"
                >
                  {copiedCode ? (
                    <>
                      <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>
                      <Check size={15} className="text-emerald-600" />
                    </>
                  ) : (
                    <>
                      <span className="text-[10px] font-semibold text-slate-600 hidden sm:inline">Copy Code</span>
                      <Copy size={15} />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Referral Link Field with Copy Button */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">Your Referral Link</label>
              <div className="flex items-center gap-2 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl p-2">
                <span className="font-mono text-xs text-[#222222] truncate flex-1 font-semibold select-all">
                  {referralLink}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(referralLink);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="px-3 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-lg transition-colors shrink-0 cursor-pointer flex items-center gap-1 shadow-xs"
                >
                  {copiedLink ? (
                    <>
                      <span>Copied!</span>
                      <Check size={14} />
                    </>
                  ) : (
                    <>
                      <span>Copy Link</span>
                      <Copy size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Affiliate Logic Card */}
            <div className="bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#222222]">
                <Briefcase size={16} className="text-[#A81932]" />
                <span>Affiliate Commission Program</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                If a new user registers using your referral link, the referrer earns commissions up to <strong>2%</strong> based on what their referee earns and trades across all currency pairs and CFDs.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px] text-slate-600">
                <div className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-[#E0E0E0]">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>Up to 2% commission per trade/profit</span>
                </div>
                <div className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-[#E0E0E0]">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>Automated perpetual payouts</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Legal Modal */}
      {showLegalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl border border-[#E0E0E0] text-xs">
            <h3 className="text-base font-bold text-[#222222]">Legal Documentation</h3>
            <div className="space-y-2 text-slate-600 max-h-60 overflow-y-auto pr-1">
              <p><strong>CIBCMARKETS (SC) Ltd</strong> is a Securities Dealer registered in Canada under company registration number 8423606-1 and authorized by the Financial Services Authority (FSA).</p>
              <p>Client funds are segregated in Tier-1 banking institutions with multi-signature cold storage and strict negative balance protection protocols.</p>
              <p>CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work.</p>
            </div>
            <button
              onClick={() => setShowLegalModal(false)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* About Modal */}
      {showAboutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-xl border border-[#E0E0E0] text-xs text-center">
            <ExnessLogo size="lg" className="mx-auto" />
            <h3 className="text-base font-bold text-[#222222]">CIBCMARKETS v4.2.0</h3>
            <p className="text-slate-600">
              Institutional-grade multi-asset trading engine powered by high-frequency liquidity networks and advanced risk controls.
            </p>
            <div className="text-[11px] text-slate-500 font-medium">© 2026 CIBCMARKETS Global. All rights reserved.</div>
            <button
              onClick={() => setShowAboutModal(false)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Dedicated Transactions History Modal */}
      {showTransactionsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl border border-[#E0E0E0] max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-[#E0E0E0] flex items-center justify-center text-slate-800">
                  <Receipt size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#222222]">Transactions</h3>
                  <p className="text-[11px] text-slate-500">History of deposits, withdrawals, and transfers</p>
                </div>
              </div>
              <button
                onClick={() => setShowTransactionsModal(false)}
                className="text-slate-400 hover:text-black p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Filter Tabs if there are transactions */}
            {transactions.length > 0 && (
              <div className="flex items-center gap-1.5 p-1 bg-[#F8F9FA] rounded-xl border border-[#E0E0E0] text-xs font-semibold shrink-0">
                {(['all', 'deposit', 'withdrawal', 'transfer'] as const).map((filterKey) => (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => setTransactionFilter(filterKey)}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
                      transactionFilter === filterKey
                        ? 'bg-white text-[#222222] shadow-2xs font-bold'
                        : 'text-slate-500 hover:text-[#222222]'
                    }`}
                  >
                    {filterKey === 'all' ? 'All Activity' : `${filterKey}s`}
                  </button>
                ))}
              </div>
            )}

            {/* Transactions List or Empty State */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 min-h-[220px]">
              {transactions.length === 0 ? (
                /* Empty state for new or unfunded accounts */
                <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center text-slate-400">
                    <Inbox size={26} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#222222]">No transactions history available</p>
                    <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                      All your past crypto deposits, bank withdrawals, and internal wallet transfers will be recorded here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTransactionsModal(false);
                      setIsDepositOpen(true);
                    }}
                    className="mt-2 px-4 py-2 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                  >
                    <span>Deposit Funds</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              ) : filteredTransactions.length === 0 ? (
                /* Empty filtered state */
                <div className="py-12 text-center text-xs text-slate-400 space-y-1">
                  <p className="font-bold text-slate-600">No {transactionFilter} transactions found</p>
                  <p>Switch to another category or view all activity.</p>
                </div>
              ) : (
                /* Transaction Items List */
                filteredTransactions.map((txn) => {
                  const isDeposit = txn.type === 'deposit';
                  const isWithdrawal = txn.type === 'withdrawal';
                  const isTransfer = txn.type === 'transfer';

                  return (
                    <div
                      key={txn.id}
                      className="p-3.5 bg-[#F8F9FA] hover:bg-slate-50 border border-[#E0E0E0] rounded-2xl flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isDeposit
                              ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                              : isWithdrawal
                              ? 'bg-rose-50 text-rose-600 border border-rose-100'
                              : 'bg-blue-50 text-blue-600 border border-blue-100'
                          }`}
                        >
                          {isDeposit && <ArrowDownLeft size={18} />}
                          {isWithdrawal && <ArrowUpRight size={18} />}
                          {isTransfer && <ArrowLeftRight size={18} />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs text-[#222222] capitalize">
                              {txn.type === 'deposit'
                                ? `Deposit (${txn.method})`
                                : txn.type === 'withdrawal'
                                ? `Withdrawal (${txn.method})`
                                : `Internal Transfer`}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                txn.status === 'Completed'
                                  ? 'bg-emerald-100/70 text-emerald-800'
                                  : txn.status === 'Processing' || txn.status === 'Pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {txn.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
                            <span>{txn.timestamp}</span>
                            <span>•</span>
                            <span className="font-mono">{txn.id}</span>
                            {txn.destination && (
                              <>
                                <span>•</span>
                                <span className="truncate">to {txn.destination}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`text-sm font-extrabold tabular-nums ${
                            isDeposit
                              ? 'text-emerald-600'
                              : isWithdrawal
                              ? 'text-rose-600'
                              : 'text-slate-900'
                          }`}
                        >
                          {isDeposit ? '+' : isWithdrawal ? '-' : ''}$
                          {txn.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                        </div>
                        <div className="text-[10px] text-slate-400 capitalize">{txn.source}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
