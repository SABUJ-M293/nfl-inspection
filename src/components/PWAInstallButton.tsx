import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types/inspection';

interface PWAInstallButtonProps {
  lang: Language;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Automatically hide once already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop native install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{lang === 'bn' ? 'অ্যাপ ইনস্টল' : 'Install App'}</span>
      </button>
    );
  }

  // iOS Safari fallback guidance (Share -> Add to Home Screen)
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{lang === 'bn' ? 'হোম স্ক্রিনে যোগ' : 'Install App'}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          >
            <div className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-5 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="text-base font-bold text-slate-900"
                >
                  {lang === 'bn'
                    ? 'iPhone / iPad-এ NFL Inspection ইনস্টল করুন'
                    : 'Install NFL Inspection on iOS'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="space-y-2.5 text-sm text-slate-700 list-decimal list-inside">
                <li>
                  {lang === 'bn' ? (
                    <>
                      Safari-এর নিচের বার থেকে{' '}
                      <strong className="inline-flex items-center gap-1 text-slate-900">
                        Share <Share className="w-3.5 h-3.5 inline" aria-hidden="true" />
                      </strong>{' '}
                      বাটনে ট্যাপ করুন।
                    </>
                  ) : (
                    <>
                      Tap the{' '}
                      <strong className="inline-flex items-center gap-1 text-slate-900">
                        Share <Share className="w-3.5 h-3.5 inline" aria-hidden="true" />
                      </strong>{' '}
                      button in Safari&apos;s toolbar.
                    </>
                  )}
                </li>
                <li>
                  {lang === 'bn' ? (
                    <>
                      নিচে স্ক্রল করে{' '}
                      <strong className="text-slate-900">Add to Home Screen</strong>{' '}
                      সিলেক্ট করুন, তারপর <strong>Add</strong> ট্যাপ করুন।
                    </>
                  ) : (
                    <>
                      Scroll down and tap{' '}
                      <strong className="text-slate-900">Add to Home Screen</strong>,
                      then tap <strong>Add</strong>.
                    </>
                  )}
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
