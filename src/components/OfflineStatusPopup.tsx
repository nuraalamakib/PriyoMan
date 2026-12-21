import { useEffect, useState } from 'react';
import { WifiOff, Wifi, RefreshCw, X } from 'lucide-react';

interface OfflineStatusPopupProps {
  onReconnect?: () => void;
}

export default function OfflineStatusPopup({ onReconnect }: OfflineStatusPopupProps) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  // Show popup immediately if opened while offline!
  const [showOfflinePopup, setShowOfflinePopup] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showBackOnline, setShowBackOnline] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let onlineTimer: number | undefined;

    const handleOffline = () => {
      if (onlineTimer) window.clearTimeout(onlineTimer);
      setIsOnline(false);
      setShowBackOnline(false);
      setShowOfflinePopup(true);
    };

    const handleOnline = () => {
      setIsOnline(true);
      setShowOfflinePopup(false);
      setShowBackOnline(true);
      onReconnect?.();
      if (onlineTimer) window.clearTimeout(onlineTimer);
      onlineTimer = window.setTimeout(() => setShowBackOnline(false), 3800);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (onlineTimer) window.clearTimeout(onlineTimer);
    };
  }, [onReconnect]);

  const handleRetry = async () => {
    setChecking(true);
    try {
      await fetch(`${window.location.href.split('#')[0]}`, {
        method: 'HEAD',
        cache: 'no-store',
      });
      setIsOnline(true);
      setShowOfflinePopup(false);
      setShowBackOnline(true);
      onReconnect?.();
      window.setTimeout(() => setShowBackOnline(false), 3500);
    } catch {
      setIsOnline(false);
      setShowOfflinePopup(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      {/* Sweet Offline Popup Notification (shows on opening offline OR going online -> offline) */}
      {!isOnline && showOfflinePopup && (
        <div
          className="fixed inset-x-0 bottom-4 z-[85] flex justify-center px-4 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:justify-end"
          role="status"
          aria-live="assertive"
        >
          <div className="pm-toast-in w-full max-w-sm overflow-hidden rounded-2xl border border-[#F5CFB0] bg-white shadow-[0_20px_50px_-15px_rgba(20,29,43,0.35)]">
            <div className="h-1 w-full bg-gradient-to-r from-[#F98636] via-[#FBA15E] to-[#E26E1F]" />
            <div className="p-4">
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <img
                    src="./pwa-192x192.png"
                    alt="PriyoMan"
                    className="h-11 w-11 rounded-xl border border-[#E5E9F0] object-cover"
                  />
                  <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#E26E1F] text-white ring-2 ring-white">
                    <WifiOff className="h-2.5 w-2.5" />
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#141D2B]">
                      You&apos;re Offline
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowOfflinePopup(false)}
                      aria-label="Dismiss offline notification"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#141D2B]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#526075]">
                    No internet right now — no worries! You can still browse saved products and your cart offline.
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowOfflinePopup(false)}
                  className="h-8 flex-1 rounded-lg bg-[#1A2334] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0E1520]"
                >
                  Continue Offline
                </button>
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={checking}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#D5DCE6] bg-white px-3 text-xs font-semibold text-[#141D2B] transition-colors hover:border-[#F98636] hover:text-[#E26E1F] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
                  Retry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle persistent pill when offline popup is dismissed */}
      {!isOnline && !showOfflinePopup && (
        <button
          type="button"
          onClick={() => setShowOfflinePopup(true)}
          className="fixed bottom-4 left-4 z-[80] inline-flex items-center gap-2 rounded-full border border-[#F5CFB0] bg-[#1A2334] px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg transition-transform hover:scale-105"
          aria-label="Offline mode active. Tap for options."
        >
          <span className="h-2 w-2 rounded-full bg-[#F98636] animate-pulse" />
          <span>Offline Mode</span>
        </button>
      )}

      {/* Sweet Back Online Toast */}
      {isOnline && showBackOnline && (
        <div
          className="fixed inset-x-0 bottom-4 z-[85] flex justify-center px-4 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:justify-end"
          role="status"
          aria-live="polite"
        >
          <div className="pm-toast-in flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-xs font-semibold text-[#141D2B] shadow-[0_18px_40px_-14px_rgba(16,185,129,0.35)]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Wifi className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-[13px] font-bold text-emerald-700">Back Online!</div>
              <div className="text-[11px] font-normal text-[#526075]">
                Syncing latest stock &amp; offers…
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
