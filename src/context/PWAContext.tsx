import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAContextValue {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isOnline: boolean;
  hasApk: boolean;
  isModalOpen: boolean;
  isBannerDismissed: boolean;
  openInstallModal: () => void;
  closeInstallModal: () => void;
  dismissBanner: () => void;
  triggerInstall: () => Promise<void>;
}

const PWAContext = createContext<PWAContextValue | undefined>(undefined);

// Capture beforeinstallprompt globally as early as possible so it is never missed
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb(globalDeferredPrompt));
  });

  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    promptListeners.forEach((cb) => cb(null));
  });
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const isStandaloneMedia = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const isIOSStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const isCapacitorNative = Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
  return Boolean(isStandaloneMedia || isIOSStandalone || isCapacitorNative);
}

export const PWAProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(globalDeferredPrompt);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isAndroid, setIsAndroid] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasApk, setHasApk] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem('cibc_app_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsInstalled(detectStandalone());

    const ua = window.navigator.userAgent.toLowerCase();
    const isAppleTouchDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIOS(isAppleTouchDevice);
    setIsAndroid(/android/.test(ua));

    const onPromptChange = (prompt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(prompt);
    };
    promptListeners.add(onPromptChange);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setIsModalOpen(false);
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      setIsInstalled(detectStandalone());
    };

    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    // Probe whether /app.apk is actually hosted in /public/app.apk (ignore SPA HTML fallback)
    if (window.location.protocol !== 'file:') {
      fetch('/app.apk', { method: 'HEAD' })
        .then((res) => {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && !ct.includes('text/html')) {
            setHasApk(true);
          }
        })
        .catch(() => {
          // /app.apk not hosted yet
        });
    }

    return () => {
      promptListeners.delete(onPromptChange);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const openInstallModal = useCallback(() => setIsModalOpen(true), []);
  const closeInstallModal = useCallback(() => setIsModalOpen(false), []);
  const dismissBanner = useCallback(() => {
    setIsBannerDismissed(true);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('cibc_app_banner_dismissed', '1');
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const triggerInstall = useCallback(async () => {
    const activePrompt = deferredPrompt || globalDeferredPrompt;
    if (activePrompt) {
      try {
        await activePrompt.prompt();
        const { outcome } = await activePrompt.userChoice;
        if (outcome === 'accepted') {
          globalDeferredPrompt = null;
          setDeferredPrompt(null);
          setIsInstalled(true);
          setIsModalOpen(false);
          return;
        }
      } catch {
        // Fall through to guided modal
      }
    }
    setIsModalOpen(true);
  }, [deferredPrompt]);

  return (
    <PWAContext.Provider
      value={{
        isInstallable: Boolean(deferredPrompt),
        isInstalled,
        isIOS,
        isAndroid,
        isOnline,
        hasApk,
        isModalOpen,
        isBannerDismissed,
        openInstallModal,
        closeInstallModal,
        dismissBanner,
        triggerInstall,
      }}
    >
      {children}
    </PWAContext.Provider>
  );
};

export function usePWA(): PWAContextValue {
  const ctx = useContext(PWAContext);
  if (!ctx) {
    throw new Error('usePWA must be used within a PWAProvider');
  }
  return ctx;
}
