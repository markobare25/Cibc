import React from 'react';
import { usePWA } from '../../context/PWAContext';
import { Download, X } from 'lucide-react';

export const TopAppDownloadBanner: React.FC = () => {
  const { isInstalled, isBannerDismissed, dismissBanner, triggerInstall } = usePWA();

  // Hide automatically when running in standalone/installed mode or after dismissal
  if (isInstalled || isBannerDismissed) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Mobile App Download Notification"
      className="w-full bg-[#222222] text-white border-b border-white/10 px-3 sm:px-6 py-2.5 select-none shrink-0 z-40"
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Left: App Icon + Message */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="CIBCMARKETS App"
            className="w-8 h-8 rounded-lg shadow-xs shrink-0 border border-white/15"
          />
          <div className="min-w-0">
            <p className="text-xs sm:text-[13px] font-semibold text-white leading-snug line-clamp-2 sm:line-clamp-1">
              Get the mobile app for faster access and real-time notifications
            </p>
          </div>
        </div>

        {/* Right: Download App CTA + Dismiss X */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={triggerInstall}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-[11px] sm:text-xs rounded-lg shadow-xs transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <Download size={13} />
            <span>Download App</span>
          </button>

          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Close app download banner"
            title="Dismiss"
            className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
