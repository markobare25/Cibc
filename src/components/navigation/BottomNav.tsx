import React from 'react';
import { useTrading } from '../../context/TradingContext';
import { PlatformTab } from '../../types';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, notifications } = useTrading();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const tabs: { id: PlatformTab; label: string; icon: (active: boolean) => React.ReactNode; badge?: boolean }[] = [
    {
      id: 'accounts',
      label: 'Accounts',
      icon: (active) => (
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke={active ? '#A81932' : '#9CA3AF'}
          strokeWidth={active ? '2.4' : '1.8'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'trade',
      label: 'Trade',
      icon: (active) => (
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke={active ? '#A81932' : '#9CA3AF'}
          strokeWidth={active ? '2.4' : '1.8'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="8" y1="3" x2="8" y2="21" />
          <rect x="5" y="8" width="6" height="7" rx="1" fill={active ? '#A81932' : 'none'} stroke={active ? '#A81932' : '#9CA3AF'} />
          <line x1="16" y1="3" x2="16" y2="21" />
          <rect x="13" y="10" width="6" height="7" rx="1" fill={active ? '#A81932' : 'none'} stroke={active ? '#A81932' : '#9CA3AF'} />
        </svg>
      ),
    },
    {
      id: 'insights',
      label: 'Insights',
      icon: (active) => (
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke={active ? '#A81932' : '#9CA3AF'}
          strokeWidth={active ? '2.4' : '1.8'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <path d="M12 3a15.3 15.3 0 0 1 4 9 15.3 15.3 0 0 1-4 9 15.3 15.3 0 0 1-4-9 15.3 15.3 0 0 1 4-9z" />
        </svg>
      ),
    },
    {
      id: 'performance',
      label: 'Performance',
      icon: (active) => (
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke={active ? '#A81932' : '#9CA3AF'}
          strokeWidth={active ? '2.4' : '1.8'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="4" y="13" width="4" height="8" rx="1" fill={active ? '#A81932' : 'none'} stroke={active ? '#A81932' : '#9CA3AF'} />
          <rect x="10" y="8" width="4" height="13" rx="1" fill={active ? '#A81932' : 'none'} stroke={active ? '#A81932' : '#9CA3AF'} />
          <rect x="16" y="3" width="4" height="18" rx="1" fill={active ? '#A81932' : 'none'} stroke={active ? '#A81932' : '#9CA3AF'} />
        </svg>
      ),
    },
    {
      id: 'profile',
      label: 'Profile',
      badge: unreadCount > 0,
      icon: (active) => (
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke={active ? '#A81932' : '#9CA3AF'}
          strokeWidth={active ? '2.4' : '1.8'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M6 20v-1a6 6 0 0 1 12 0v1" />
        </svg>
      ),
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E0E0E0] md:hidden">
      <div className="grid grid-cols-5 h-16 items-center max-w-md mx-auto px-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex flex-col items-center justify-center py-1 relative min-h-[48px] focus:outline-none transition-transform active:scale-95 cursor-pointer"
            >
              <div className="relative">
                {tab.icon(isActive)}
                {tab.badge && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#A81932] rounded-full ring-2 ring-white" />
                )}
              </div>
              <span
                className={`text-[11px] mt-1 tracking-tight transition-colors ${
                  isActive ? 'font-bold text-[#A81932]' : 'font-medium text-slate-500'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
