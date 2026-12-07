import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import { ExnessLogo } from '../common/ExnessLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';
import {
  Clock,
  Bell,
  MoreVertical,
  Settings,
  ChevronDown,
  Plus,
  RefreshCw,
  Info
} from 'lucide-react';

export const TopBar: React.FC = () => {
  const {
    activeTab,
    activeAccount,
    accounts,
    setActiveAccountId,
    setIsActivityOpen,
    setIsNotificationsOpen,
    setIsAccountSettingsOpen,
    setIsDepositOpen,
    notifications,
    positions,
    feedStatus,
    isDemoMode,
    toggleAccountMode,
  } = useTrading();

  const [showAccountDropdown, setShowAccountDropdown] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="select-none">
      {/* Full-width Burgundy Top Header Banner */}
      <div className="bg-[#A81932] text-white px-4 sm:px-6 py-2.5 shadow-sm">
        <div className="flex items-center justify-between min-h-[40px] max-w-4xl mx-auto w-full">
          {/* Left: CIBCMARKETS brand with standalone emblem */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <ExnessLogo size="md" variant="white" className="w-6 h-[21px] sm:w-7 sm:h-[24.5px]" />
            <span className="text-base sm:text-lg font-black tracking-tight text-white uppercase font-sans">
              CIBCMARKETS
            </span>
            {isDemoMode && (
              <span className="bg-amber-400 text-amber-950 font-black text-[10px] px-2 py-0.5 rounded-md tracking-wider uppercase shadow-2xs">
                Demo
              </span>
            )}
          </div>

          {/* Center/Account pill when on trading views */}
          {activeTab !== 'accounts' && activeTab !== 'profile' && (
            <div className="relative flex items-center gap-2">
              <button
                onClick={() => setShowAccountDropdown(!showAccountDropdown)}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#8F152A] border border-white/25 rounded-full text-xs font-semibold text-white shadow-2xs hover:bg-[#7D1225] transition-colors"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${feedStatus === 'connected' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span className="tabular-nums">
                  {positions.length > 0 ? (
                    <span title="Live Equity (Balance + Floating P/L)">
                      ${activeAccount.equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  ) : (
                    <span>
                      {activeAccount.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {activeAccount.currency}
                    </span>
                  )}
                </span>
                <span className="text-white/60 font-bold">:</span>
              </button>

              {/* Account Switcher Dropdown */}
              {showAccountDropdown && (
                <div
                  className="absolute left-0 mt-1.5 w-64 bg-white rounded-xl shadow-lg border border-[#E0E0E0] z-50 p-2 py-2 text-[#222222]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="text-[10px] font-semibold text-slate-400 uppercase px-3 py-1">Select Account</div>
                  {accounts.map((acc) => (
                    <button
                      key={acc.id}
                      onClick={() => {
                        setActiveAccountId(acc.id);
                        setShowAccountDropdown(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-left rounded-lg transition-colors ${
                        acc.id === activeAccount.id ? 'bg-slate-100 font-medium' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          {acc.type} #{acc.accountNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {acc.platform} · {acc.leverage}
                        </div>
                      </div>
                      <div className="text-xs font-bold text-slate-900 tabular-nums">
                        ${acc.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Right action icons */}
          <div className="flex items-center gap-1">
            {activeTab === 'accounts' && (
              <>
                <button
                  onClick={() => setIsActivityOpen(true)}
                  className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-colors"
                  title="Activity history"
                >
                  <Clock size={20} strokeWidth={2} />
                </button>
                <button
                  onClick={() => setIsNotificationsOpen(true)}
                  className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-colors relative"
                  title="Notifications"
                >
                  <Bell size={20} strokeWidth={2} />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-white rounded-full ring-2 ring-[#A81932]" />
                  )}
                </button>
                <div className="relative">
                  <button
                    onClick={() => setShowMoreMenu(!showMoreMenu)}
                    className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-colors"
                  >
                    <MoreVertical size={20} strokeWidth={2} />
                  </button>
                  {showMoreMenu && (
                    <div className="absolute right-0 mt-1 w-48 bg-white border border-[#E0E0E0] rounded-xl shadow-lg p-1.5 z-50 text-[#222222]">
                      <button
                        onClick={() => {
                          setIsDepositOpen(true);
                          setShowMoreMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 rounded-lg flex items-center gap-2"
                      >
                        <Plus size={14} /> Deposit Funds
                      </button>
                      <button
                        onClick={() => {
                          setIsAccountSettingsOpen(true);
                          setShowMoreMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        <Settings size={14} /> Account Settings
                      </button>
                      <button
                        onClick={() => {
                          toggleAccountMode();
                          setShowMoreMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 rounded-lg flex items-center gap-2 border-t border-slate-100 mt-1 pt-2 cursor-pointer"
                      >
                        <RefreshCw size={14} /> {isDemoMode ? 'Switch to Real Account' : 'Switch to Demo'}
                      </button>
                      <PWAInstallButton variant="menu" onAfterClick={() => setShowMoreMenu(false)} />
                    </div>
                  )}
                </div>
              </>
            )}

            {(activeTab === 'trade' || activeTab === 'insights') && (
              <button
                onClick={() => setIsActivityOpen(true)}
                className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-colors ml-auto"
                title="Recent Orders"
              >
                <Clock size={20} strokeWidth={2} />
              </button>
            )}

            {activeTab === 'profile' && (
              <button
                onClick={() => setIsAccountSettingsOpen(true)}
                className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-colors ml-auto"
                title="Settings"
              >
                <Settings size={20} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Large Title Area in Charcoal Typography */}
      <div className="px-4 sm:px-6 md:px-8 mt-3 mb-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#222222]">
          {activeTab === 'accounts' && 'Accounts'}
          {activeTab === 'trade' && 'Trade'}
          {activeTab === 'insights' && 'Insights'}
          {activeTab === 'performance' && 'Performance'}
          {activeTab === 'profile' && 'Profile'}
        </h1>
      </div>
    </header>
  );
};
