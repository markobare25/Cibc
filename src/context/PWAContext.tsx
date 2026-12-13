import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAContextValue {
  isInstallable: boolean;
  isInstalled: boolean;
  isRelatedAppInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isDesktop: boolean;
  isOnline: boolean;
  hasApk: boolean;
  hasNativeAppLinks: boolean;
  isModalOpen: boolean;
  isBannerDismissed: boolean;
  openInstallModal: () => void;
  closeInstallModal: () => void;
  dismissBanner: () => void;
  triggerInstall: () => Promise<void>;
  launchApp: (dest?: string) => void;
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
    try {
      localStorage.setItem('cibc_pwa_installed', '1');
    } catch {
      // ignore
    }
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

const ALLOWED_DESTINATIONS = new Set(['accounts', 'trade', 'insights', 'performance', 'profile']);

export const PWAProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(globalDeferredPrompt);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [isRelatedAppInstalled, setIsRelatedAppInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return detectStandalone() || localStorage.getItem('cibc_pwa_installed') === '1';
    } catch {
      return detectStandalone();
    }
  });
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isAndroid, setIsAndroid] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasApk, setHasApk] = useState<boolean>(false);
  const [hasNativeAppLinks, setHasNativeAppLinks] = useState<boolean>(false);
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

    const standaloneNow = detectStandalone();
    setIsInstalled(standaloneNow);
    if (standaloneNow) {
      setIsRelatedAppInstalled(true);
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const isAppleTouchDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIOS(isAppleTouchDevice);
    setIsAndroid(/android/.test(ua));

    // Check Chromium's getInstalledRelatedApps() when supported
    const navAny = window.navigator as unknown as {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform?: string; url?: string }>>;
    };
    if (typeof navAny.getInstalledRelatedApps === 'function') {
      navAny
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setIsRelatedAppInstalled(true);
          }
        })
        .catch(() => {
          // Ignore unsupported origin/API errors
        });
    }

    const onPromptChange = (prompt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(prompt);
    };
    promptListeners.add(onPromptChange);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsRelatedAppInstalled(true);
      setDeferredPrompt(null);
      setIsModalOpen(false);
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      const nextStandalone = detectStandalone();
      setIsInstalled(nextStandalone);
      if (nextStandalone) setIsRelatedAppInstalled(true);
    };

    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    // Probe whether /app.apk and /.well-known/assetlinks.json are genuinely configured
    if (window.location.protocol !== 'file:') {
      fetch('/app.apk', { method: 'HEAD' })
        .then((res) => {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && !ct.includes('text/html')) {
            setHasApk(true);
          }
        })
        .catch(() => {
          // /app.apk not hosted
        });

      fetch('/.well-known/assetlinks.json', { method: 'GET' })
        .then((res) => {
          if (res.ok) {
            setHasNativeAppLinks(true);
          }
        })
        .catch(() => {
          // Native Android Digital Asset Links not configured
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
          setIsRelatedAppInstalled(true);
          setIsModalOpen(false);
          try {
            localStorage.setItem('cibc_pwa_installed', '1');
          } catch {
            // ignore
          }
          return;
        }
      } catch {
        // Fall through to guided modal
      }
    }
    setIsModalOpen(true);
  }, [deferredPrompt]);

  const launchApp = useCallback((dest?: string) => {
    if (typeof window === 'undefined') return;
    const cleanDest = dest && ALLOWED_DESTINATIONS.has(dest.toLowerCase()) ? dest.toLowerCase() : '';
    const params = new URLSearchParams();
    params.set('source', 'pwa');
    if (cleanDest) {
      params.set('dest', cleanDest);
    }
    const targetUrl = `/app?${params.toString()}`;
    window.location.assign(targetUrl);
  }, []);

  return (
    <PWAContext.Provider
      value={{
        isInstallable: Boolean(deferredPrompt),
        isInstalled,
        isRelatedAppInstalled,
        isIOS,
        isAndroid,
        isDesktop: !isAndroid && !isIOS,
        isOnline,
        hasApk,
        hasNativeAppLinks,
        isModalOpen,
        isBannerDismissed,
        openInstallModal,
        closeInstallModal,
        dismissBanner,
        triggerInstall,
        launchApp,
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
