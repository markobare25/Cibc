import React from 'react';
import { usePWA } from '../../context/PWAContext';
import { ExnessLogo } from './ExnessLogo';
import { X, Download, Share, PlusSquare, MoreVertical, Smartphone, CheckCircle2 } from 'lucide-react';

export const PWAInstallModal: React.FC = () => {
  const {
    isModalOpen,
    closeInstallModal,
    isInstallable,
    isIOS,
    isAndroid,
    hasApk,
    triggerInstall,
  } = usePWA();

  if (!isModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none"
      onClick={closeInstallModal}
    >
      <div
        className="bg-white rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl border border-[#E0E0E0] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#A81932] flex items-center justify-center shadow-xs">
              <ExnessLogo size="sm" variant="white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#222222]">Install CIBCMARKETS App</h3>
              <p className="text-[11px] text-slate-500">Full-screen mobile trading experience</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeInstallModal}
            className="text-slate-400 hover:text-black p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Native One-Tap Install if browser supports beforeinstallprompt */}
        {isInstallable && (
          <button
            type="button"
            onClick={triggerInstall}
            className="w-full py-3 px-4 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
          >
            <Download size={16} />
            <span>Install to Home Screen (One-Tap)</span>
          </button>
        )}

        {/* iOS Safari Guide */}
        <div className={`rounded-2xl p-4 border space-y-2.5 ${isIOS ? 'bg-rose-50/60 border-rose-200' : 'bg-[#F8F9FA] border-[#E0E0E0]'}`}>
          <div className="flex items-center gap-2 text-xs font-bold text-[#222222]">
            <Smartphone size={15} className="text-[#A81932]" />
            <span>iPhone & iPad (Safari)</span>
            {isIOS && (
              <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded bg-[#A81932] text-white">
                Your Device
              </span>
            )}
          </div>
          <ol className="space-y-2 text-xs text-slate-600">
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-bold text-[#222222] flex items-center justify-center shrink-0">
                1
              </span>
              <span className="flex items-center gap-1 flex-wrap">
                Tap the <Share size={14} className="text-[#A81932] inline" /> <strong>Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-bold text-[#222222] flex items-center justify-center shrink-0">
                2
              </span>
              <span className="flex items-center gap-1 flex-wrap">
                Scroll down and tap <PlusSquare size={14} className="text-[#A81932] inline" /> <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-bold text-[#222222] flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                Tap <strong>Add</strong> to launch CIBCMARKETS full-screen.
              </span>
            </li>
          </ol>
        </div>

        {/* Android / Chrome Guide & Direct APK Download */}
        <div className={`rounded-2xl p-4 border space-y-3 ${isAndroid ? 'bg-rose-50/60 border-rose-200' : 'bg-[#F8F9FA] border-[#E0E0E0]'}`}>
          <div className="flex items-center gap-2 text-xs font-bold text-[#222222]">
            <Smartphone size={15} className="text-[#A81932]" />
            <span>Android & Chrome</span>
            {isAndroid && (
              <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded bg-[#A81932] text-white">
                Your Device
              </span>
            )}
          </div>
          <ol className="space-y-2 text-xs text-slate-600">
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-bold text-[#222222] flex items-center justify-center shrink-0">
                1
              </span>
              <span className="flex items-center gap-1 flex-wrap">
                Tap the browser <MoreVertical size={14} className="text-[#A81932] inline" /> <strong>Menu</strong> icon in Chrome.
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-bold text-[#222222] flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </span>
            </li>
          </ol>

          <div className="pt-2 border-t border-[#E0E0E0]">
            {hasApk ? (
              <a
                href="/app.apk"
                download="CIBCMARKETS.apk"
                className="w-full py-2.5 px-4 bg-[#222222] hover:bg-black text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <Download size={15} />
                <span>Download Android APK (.apk)</span>
              </a>
            ) : (
              <div className="flex items-center justify-between gap-2 bg-white border border-[#E0E0E0] rounded-xl px-3 py-2 text-[11px] text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  <span>
                    Android APK package link ready at <code className="font-mono text-[#A81932]">/app.apk</code> once uploaded to <code className="font-mono">/public/app.apk</code>.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={closeInstallModal}
          className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
};
