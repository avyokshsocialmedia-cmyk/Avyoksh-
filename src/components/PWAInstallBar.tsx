import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[48px] px-5 py-3 rounded-xl bg-[#15803D] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>ऐप इंस्टॉल करें (APK)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[48px] px-5 py-3 rounded-xl border border-black/[0.15] bg-white text-[#141413] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#F2F0EC] transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>iPhone में इंस्टॉल करें</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-black/[0.08]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#141413]">
                  iPhone / iPad पर ऐप इंस्टॉल करें
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-black/[0.05]"
                  aria-label="बंद करें"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#5C5B57] list-decimal pl-5">
                <li>
                  Safari ब्राउज़र में नीचे <strong>Share</strong> बटन दबाएं।
                </li>
                <li>
                  नीचे स्क्रॉल करके <strong>Add to Home Screen</strong> चुनें।
                </li>
                <li>
                  ऊपर <strong>Add</strong> पर टैप करें।
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#141413] text-white text-sm font-semibold"
              >
                ठीक है
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <span>ऑफ़लाइन मोड — सेव किया गया डेटा दिख रहा है</span>
    </div>
  );
}
