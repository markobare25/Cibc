import React from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  X,
  Bell,
  CheckCheck,
  TrendingUp,
  Wallet,
  ShieldCheck,
} from 'lucide-react';

export const NotificationDrawer: React.FC = () => {
  const { isNotificationsOpen, setIsNotificationsOpen, notifications, markNotificationsRead } = useTrading();

  if (!isNotificationsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/50 backdrop-blur-xs select-none animate-fadeIn">
      <div className="bg-white w-full max-w-sm h-full shadow-2xl flex flex-col border-l border-[#E0E0E0]">
        {/* Header */}
        <div className="p-4 border-b border-[#E0E0E0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-[#A81932]" />
            <h3 className="font-bold text-sm text-[#222222]">Notifications</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={markNotificationsRead}
              className="text-xs text-[#A81932] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
            >
              <CheckCheck size={14} /> Mark all read
            </button>
            <button
              onClick={() => setIsNotificationsOpen(false)}
              className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y divide-[#E0E0E0]">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No notifications yet.
            </div>
          ) : (
            notifications.map((notif) => (
              <div key={notif.id} className={`pt-3 first:pt-0 ${notif.read ? 'opacity-70' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#F8F9FA] border border-[#E0E0E0] flex items-center justify-center shrink-0 mt-0.5">
                    {notif.type === 'trade' ? (
                      <TrendingUp size={16} className="text-[#A81932]" />
                    ) : notif.type === 'wallet' ? (
                      <Wallet size={16} className="text-emerald-600" />
                    ) : (
                      <ShieldCheck size={16} className="text-[#A81932]" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[#222222]">{notif.title}</span>
                      <span className="text-[10px] text-slate-400">{notif.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {notif.description}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
