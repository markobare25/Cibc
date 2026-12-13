import React from 'react';
import { usePWA } from '../../context/PWAContext';
import { X, Download, Share, PlusSquare, MoreVertical, Smartphone, CheckCircle2 } from 'lucide-react';

export const PWAInstallModal: React.FC = () => {
  const {
    isModalOpen,
    closeInstallModal,
    isInstallable,
    isInstalled,
    isRelatedAppInstalled,
    isIOS,
    isAndroid,
    isDesktop,
    hasApk,
    triggerInstall,
    launchApp,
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
            <img
              src="/pwa-192x192.png"
              alt="CIBCMARKETS"
              className="w-11 h-11 rounded-xl shadow-xs border border-[#E0E0E0]"
            />
            <div>
              <h3 className="text-base font-bold text-[#222222]">Install CIBCMARKETS App</h3>
              <p className="text-[11px] text-slate-500">Full-screen trading app (PWA)</p>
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

        {(isInstalled || isRelatedAppInstalled) && (
          <button
            type="button"
            onClick={() => {
              closeInstallModal();
              launchApp();
            }}
            className="w-full py-3 px-4 bg-[#0B57D0] hover:bg-[#0842A0] text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
          >
            <CheckCircle2 size={16} />
            <span>Open Installed App</span>
          </button>
        )}

        {/* Native One-Tap Install if browser supports beforeinstallprompt */}
        {isInstallable && (
          <button
            type="button"
            onClick={triggerInstall}
            className="w-full py-3 px-4 bg-[#0B57D0] hover:bg-[#0842A0] text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
          >
            <Download size={16} />
            <span>Install CIBCMARKETS Now</span>
          </button>
        )}

        {/* Desktop Chrome / Edge Guide */}
        {isDesktop && (
          <div className="rounded-2xl p-4 border border-blue-200 bg-blue-50/50 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#222222]">
              <span>Desktop Browser (Chrome / Edge)</span>
              <span className="text-[10px] font-bold text-[#0B57D0]">Your Device</span>
            </div>
            <ol className="space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-bold text-[#222222] flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Click the <strong>Install CIBCMARKETS</strong> icon in the right side of your browser address bar, or open the browser menu (<strong>⋮</strong>).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-white border border-[#E0E0E0] text-[11px] font-bold text-[#222222] flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Choose <strong>Install</strong> to launch CIBCMARKETS in its own standalone desktop window, or continue directly in your browser.
                </span>
              </li>
            </ol>
          </div>
        )}

        {/* Android / Chrome Guide & Direct APK Download (only shown on Android or mobile) */}
        {(isAndroid || !isDesktop) && (
          <div className={`rounded-2xl p-4 border space-y-3 ${isAndroid ? 'bg-rose-50/60 border-rose-200' : 'bg-[#F8F9FA] border-[#E0E0E0]'}`}>
            <div className="flex items-center gap-2 text-xs font-bold text-[#222222]">
              <Smartphone size={15} className="text-[#A81932]" />
              <span>Android (Chrome)</span>
              {isAndroid && (
                <span className="ml-auto text-[10px] font-bold text-[#A81932]">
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
                  Tap <strong>Add to Home screen</strong> or <strong>Install app</strong> to install CIBCMARKETS.
                </span>
              </li>
            </ol>

            {isAndroid && hasApk && (
              <div className="pt-2 border-t border-[#E0E0E0]">
                <a
                  href="/app.apk"
                  download="CIBCMARKETS.apk"
                  className="w-full py-2.5 px-4 bg-[#222222] hover:bg-black text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  <Download size={15} />
                  <span>Download Android APK (.apk)</span>
                </a>
              </div>
            )}
          </div>
        )}

        {/* iOS Safari Guide */}
        <div className={`rounded-2xl p-4 border space-y-2.5 ${isIOS ? 'bg-rose-50/60 border-rose-200' : 'bg-[#F8F9FA] border-[#E0E0E0]'}`}>
          <div className="flex items-center gap-2 text-xs font-bold text-[#222222]">
            <Smartphone size={15} className="text-[#A81932]" />
            <span>iPhone &amp; iPad (Safari)</span>
            {isIOS && (
              <span className="ml-auto text-[10px] font-bold text-[#A81932]">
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
                Tap <strong>Add</strong> to install CIBCMARKETS on your home screen.
              </span>
            </li>
          </ol>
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
