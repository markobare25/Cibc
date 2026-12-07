import React from 'react';
import { useTrading } from '../../context/TradingContext';
import { ExnessLogo } from '../common/ExnessLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { PlatformTab } from '../../types';
import {
  LayoutGrid,
  SlidersVertical,
  Globe,
  BarChart3,
  UserCircle,
  ArrowDownToLine,
  ArrowUpRight,
  ArrowLeftRight,
  Bell,
  MessageSquare,
  LogOut,
  ShieldCheck,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { formatUserDisplayName } from '../../utils/userFormat';

export const DesktopSidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    activeAccount,
    setIsDepositOpen,
    setIsWithdrawOpen,
    setIsTransferOpen,
    setIsLiveChatOpen,
    setIsNotificationsOpen,
    setIsAccountSettingsOpen,
    notifications,
    currentUser,
    logout,
    positions,
    isDemoMode,
    toggleAccountMode,
    setIsAddDemoBalanceOpen,
  } = useTrading();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { id: PlatformTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'accounts', label: 'Accounts', icon: LayoutGrid },
    { id: 'trade', label: 'Trade', icon: SlidersVertical },
    { id: 'insights', label: 'Insights', icon: Globe },
    { id: 'performance', label: 'Performance', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 bg-white border-r border-[#E0E0E0] shrink-0 h-screen sticky top-0 z-30 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-[#E0E0E0] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ExnessLogo size="md" />
          <div>
            <span className="text-xl font-black tracking-tight text-[#222222]">
              CIBC<span className="text-[#A81932]">MARKETS</span>
            </span>
          </div>
        </div>
        <button
          onClick={() => setIsNotificationsOpen(true)}
          className="relative p-2 rounded-full hover:bg-slate-100 transition-colors text-slate-600 cursor-pointer"
          title="Notifications"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#A81932] rounded-full" />
          )}
        </button>
      </div>

      {/* Account Balance Widget */}
      <div className="p-4 mx-3 my-3 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl space-y-2">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-slate-500 font-medium">
            {isDemoMode ? 'Practice Demo' : `Standard #${activeAccount.accountNumber}`}
          </span>
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
            isDemoMode ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-emerald-100 text-emerald-800'
          }`}>
            {isDemoMode ? 'DEMO' : activeAccount.platform}
          </span>
        </div>
        <div className="text-xl font-bold text-[#222222] tabular-nums">
          ${(positions.length > 0 ? activeAccount.equity : activeAccount.balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          <span className="text-xs font-normal text-slate-500 ml-1">USD</span>
        </div>
        {positions.length > 0 && (
          <div className="text-[11px] text-slate-500 font-medium mt-0.5 flex justify-between">
            <span>Balance: ${activeAccount.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            <span className={activeAccount.equity >= activeAccount.balance ? 'text-emerald-600 font-bold' : 'text-red-600 font-bold'}>
              {activeAccount.equity >= activeAccount.balance ? '+' : ''}${(activeAccount.equity - activeAccount.balance).toFixed(2)}
            </span>
          </div>
        )}

        {/* Switch to Demo / Real Toggle Button */}
        <button
          onClick={toggleAccountMode}
          className="w-full py-1.5 px-2 bg-white hover:bg-slate-50 border border-[#E0E0E0] rounded-lg text-[11px] font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw size={12} />
          <span>{isDemoMode ? 'Switch to Real Account' : 'Switch to Demo'}</span>
        </button>

        {/* Quick action icons */}
        <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-[#E0E0E0]">
          <button
            onClick={() => (isDemoMode ? setIsAddDemoBalanceOpen(true) : setIsDepositOpen(true))}
            className="flex flex-col items-center py-1.5 rounded-lg bg-[#A81932] hover:bg-[#8F152A] text-white text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
          >
            <ArrowDownToLine size={14} className="mb-0.5 text-white" />
            {isDemoMode ? 'Add Funds' : 'Deposit'}
          </button>
          <button
            onClick={() => setIsWithdrawOpen(true)}
            className="flex flex-col items-center py-1.5 rounded-lg bg-white border border-[#E0E0E0] hover:bg-slate-50 text-[#222222] text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <ArrowUpRight size={14} className="mb-0.5" />
            Withdraw
          </button>
          <button
            onClick={() => setIsTransferOpen(true)}
            className="flex flex-col items-center py-1.5 rounded-lg bg-white border border-[#E0E0E0] hover:bg-slate-50 text-[#222222] text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeftRight size={14} className="mb-0.5" />
            Transfer
          </button>
        </div>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 space-y-1">
        <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-1">Navigation</div>
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors text-left cursor-pointer ${
                isActive
                  ? 'bg-[#A81932] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#222222] hover:bg-slate-100'
              }`}
            >
              <Icon className={isActive ? 'text-white' : 'text-slate-400'} />
              <span>{item.label}</span>
              {item.id === 'profile' && unreadCount > 0 && (
                <span className="ml-auto w-2 h-2 rounded-full bg-[#A81932]" />
              )}
            </button>
          );
        })}

        <div className="pt-4 mt-4 border-t border-[#E0E0E0]">
          <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-1">Platform Tools</div>
          <button
            onClick={() => setIsLiveChatOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100 transition-colors text-left cursor-pointer"
          >
            <MessageSquare size={18} className="text-slate-400" />
            <span>24/7 LiveChat</span>
            <span className="ml-auto text-[10px] bg-red-100 text-[#A81932] font-semibold px-1.5 py-0.5 rounded">Online</span>
          </button>
          <button
            onClick={() => setIsAccountSettingsOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100 transition-colors text-left cursor-pointer"
          >
            <ShieldCheck size={18} className="text-slate-400" />
            <span>Account Security</span>
          </button>
          <PWAInstallButton variant="sidebar" />
        </div>
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-[#E0E0E0] bg-white">
        <div className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-[#A81932] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {formatUserDisplayName(currentUser.fullName, currentUser.email).split(' ').length >= 2
                ? `${formatUserDisplayName(currentUser.fullName, currentUser.email).split(' ')[0].charAt(0)}${formatUserDisplayName(currentUser.fullName, currentUser.email).split(' ')[1].charAt(0)}`.toUpperCase()
                : formatUserDisplayName(currentUser.fullName, currentUser.email).slice(0, 2).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-semibold text-[#222222] truncate">
                {formatUserDisplayName(currentUser.fullName, currentUser.email)}
              </div>
              <div className="text-[11px] text-emerald-600 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Verified Trader
              </div>
            </div>
          </div>
          <button
            onClick={logout}
            className="p-1.5 text-slate-400 hover:text-[#A81932] hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};
