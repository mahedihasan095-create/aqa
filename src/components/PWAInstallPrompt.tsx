import React, { useState, useEffect } from 'react';

interface PWAInstallPromptProps {
  onInstallClick?: () => void;
  showCustomButtonOnly?: boolean;
}

export const usePWAInstall = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState<boolean>(false);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);

  useEffect(() => {
    // Check if running in standalone mode (already installed)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    
    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    // Capture standard PWA install prompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const triggerInstall = async (onShowIOSGuide?: () => void) => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setIsInstallable(false);
      }
      setDeferredPrompt(null);
    } else if (isIOS) {
      if (onShowIOSGuide) {
        onShowIOSGuide();
      }
    } else {
      // Fallback for browsers that don't emit prompt (e.g. desktop chrome or already eligible)
      alert('আপনার ব্রাউজারের মেন্যু (⋮) থেকে "Install app" অথবা "Add to Home screen" নির্বাচন করুন।');
    }
  };

  return { isInstallable, isInstalled, isIOS, triggerInstall };
};

export const PWAInstallPrompt: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, triggerInstall } = usePWAInstall();
  const [showBanner, setShowBanner] = useState<boolean>(false);
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);

  useEffect(() => {
    if (isInstalled) {
      setShowBanner(false);
      return;
    }

    // Check if user dismissed recently
    const dismissedTime = localStorage.getItem('pwa_prompt_dismissed');
    if (dismissedTime) {
      const hoursSinceDismissed = (Date.now() - parseInt(dismissedTime, 10)) / (1000 * 60 * 60);
      if (hoursSinceDismissed < 24) {
        return; // Don't show again within 24 hours
      }
    }

    // Show after 2 seconds delay for a smooth experience
    const timer = setTimeout(() => {
      if (isInstallable || isIOS) {
        setShowBanner(true);
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [isInstallable, isInstalled, isIOS]);

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem('pwa_prompt_dismissed', Date.now().toString());
  };

  const handleInstall = () => {
    if (isIOS) {
      setShowIOSModal(true);
    } else {
      triggerInstall(() => setShowIOSModal(true));
    }
  };

  if (isInstalled) return null;

  return (
    <>
      {/* Floating Bottom Install Banner */}
      {showBanner && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-[150] animate-bounce-in no-print">
          <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-950 text-white p-4 rounded-2xl shadow-2xl border border-indigo-500/40 flex items-center justify-between gap-3.5 backdrop-blur-lg">
            <div className="w-12 h-12 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-md">
              <img src="/favicon.svg" alt="App Icon" className="w-full h-full object-contain" />
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-black tracking-tight text-white flex items-center gap-1.5">
                <span>অ্যাপ ইন্সটল করুন</span>
                <span className="text-[10px] bg-amber-400 text-indigo-950 font-extrabold px-1.5 py-0.5 rounded-full">ফ্রি</span>
              </h4>
              <p className="text-[11px] text-indigo-200 truncate mt-0.5">
                মোবাইল অ্যাপ হিসেবে ব্যবহার করতে ফোনে সেভ করুন
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleInstall}
                className="bg-amber-400 hover:bg-amber-300 text-indigo-950 px-3.5 py-2 rounded-xl text-xs font-black shadow-lg shadow-amber-400/20 active:scale-95 transition-all flex items-center gap-1.5"
              >
                <i className="fas fa-download text-xs"></i>
                <span>ইন্সটল</span>
              </button>

              <button
                onClick={handleDismiss}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-200 hover:text-white flex items-center justify-center transition-colors"
                title="বন্ধ করুন"
              >
                <i className="fas fa-times text-xs"></i>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in no-print">
          <div className="bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 border border-gray-100 dark:border-gray-700">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-indigo-600 rounded-2xl mx-auto flex items-center justify-center shadow-lg shadow-indigo-600/30 p-2">
                <img src="/favicon.svg" alt="App Icon" className="w-full h-full object-contain" />
              </div>
              <h3 className="text-lg font-black">আইফোনে অ্যাপ ইন্সটল করার নিয়ম</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">সাফারি ব্রাউজারে নিচের ধাপগুলো অনুসরণ করুন:</p>
            </div>

            <div className="space-y-3 bg-gray-50 dark:bg-gray-700/50 p-4 rounded-2xl text-xs font-bold text-gray-700 dark:text-gray-300">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">১</span>
                <span>সাফারি ব্রাউজারের নিচে <strong>শেয়ার আইকন</strong> (<i className="fas fa-arrow-up-from-bracket text-indigo-600"></i>) বাটনে ট্যাপ করুন।</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">২</span>
                <span>নিচে স্ক্রল করে <strong>'Add to Home Screen'</strong> (হোম স্ক্রিনে যোগ করুন) অপশনটি নির্বাচন করুন।</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">৩</span>
                <span>উপরে ডানপাশে <strong>'Add'</strong> চাপুন। অ্যাপটি আপনার ফোনে ইনস্টল হয়ে যাবে!</span>
              </div>
            </div>

            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-3 bg-indigo-600 text-white rounded-xl font-black text-xs hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/30"
            >
              ঠিক আছে, বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};
