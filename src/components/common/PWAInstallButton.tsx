import React from 'react';
import { usePWA } from '../../context/PWAContext';
import { Download, Smartphone, ChevronRight } from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'menu' | 'profile' | 'footer';
  onAfterClick?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'sidebar',
  onAfterClick,
}) => {
  const { isInstalled, triggerInstall } = usePWA();

  // Hide install button when already running in standalone / installed app mode
  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    onAfterClick?.();
    triggerInstall();
  };

  if (variant === 'menu') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="w-full text-left px-3 py-2 text-xs font-semibold text-[#A81932] hover:bg-rose-50 rounded-lg flex items-center gap-2 border-t border-slate-100 mt-1 pt-2 cursor-pointer"
      >
        <Smartphone size={14} />
        <span>Download App</span>
      </button>
    );
  }

  if (variant === 'profile') {
    return (
      <div
        onClick={handleClick}
        className="flex items-center justify-between p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-[#A81932]">
            <Smartphone size={18} />
          </div>
          <div>
            <div className="text-xs font-bold text-[#222222]">Download App</div>
            <div className="text-[11px] text-slate-400">
              Install CIBCMARKETS on your phone or download the Android APK
            </div>
          </div>
        </div>
        <ChevronRight size={18} className="text-slate-400" />
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer"
      >
        <Download size={14} />
        <span>Download App</span>
      </button>
    );
  }

  // Default: 'sidebar'
  return (
    <button
      type="button"
      onClick={handleClick}
      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[#A81932] font-semibold hover:bg-rose-50 transition-colors text-left cursor-pointer"
    >
      <Smartphone size={18} className="text-[#A81932]" />
      <span>Download App</span>
    </button>
  );
};
