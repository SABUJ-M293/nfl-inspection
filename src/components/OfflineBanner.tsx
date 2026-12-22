import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { Language } from '../types/inspection';

interface OfflineBannerProps {
  lang: Language;
}

export function OfflineBanner({ lang }: OfflineBannerProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print bg-amber-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {lang === 'bn'
          ? 'অফলাইন মোড চালু — আপনার ডেটা লোকালি সংরক্ষিত হচ্ছে, ইন্টারনেট ফিরলে সিঙ্ক হবে।'
          : 'Offline Mode — Entries are saved locally and will sync when connectivity returns.'}
      </span>
    </div>
  );
}
