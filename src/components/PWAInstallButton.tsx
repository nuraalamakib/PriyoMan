import { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'footer' | 'menu';
}

export default function PWAInstallButton({ variant = 'footer' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'menu'
            ? 'inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1A2334] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#F98636] hover:text-[#0E1520]'
            : 'inline-flex items-center gap-1.5 font-semibold text-[#F98636] transition-colors hover:text-white whitespace-nowrap'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Install App</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-[#0E1520]/65 p-4 backdrop-blur-[2px] sm:items-center"
          onClick={() => setShowIOSGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install PriyoMan App on iPhone or iPad"
        >
          <div
            className="pm-toast-in w-full max-w-sm rounded-2xl border border-[#E5E9F0] bg-white p-5 text-[#141D2B] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="./pwa-192x192.png"
                  alt="PriyoMan"
                  className="h-12 w-12 rounded-xl border border-[#E5E9F0] object-cover"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-[#141D2B]">
                    Install PriyoMan App
                  </h3>
                  <p className="text-xs text-[#526075]">Works offline · Instant access</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 text-xs text-[#334561]">
              <li className="flex items-center gap-2.5 rounded-lg bg-[#F6F7F9] px-3 py-2.5">
                <Share className="h-4 w-4 shrink-0 text-[#E26E1F]" />
                <span>
                  1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-center gap-2.5 rounded-lg bg-[#F6F7F9] px-3 py-2.5">
                <PlusSquare className="h-4 w-4 shrink-0 text-[#E26E1F]" />
                <span>
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 h-10 w-full rounded-lg bg-[#1A2334] text-xs font-semibold text-white transition-colors hover:bg-[#0E1520]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
